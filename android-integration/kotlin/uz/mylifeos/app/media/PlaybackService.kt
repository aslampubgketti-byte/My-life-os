package uz.mylifeos.app.media

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Genuine AndroidX Media3 Foreground Media Playback Service for MY LIFE OS.
 *
 * Owns the single app-wide ExoPlayer + MediaSession lifecycle so Quran and Music
 * playback continue uninterrupted when:
 * - Switching modules inside MY LIFE OS
 * - Returning to the Android Home screen
 * - Opening other applications
 * - Moving MY LIFE OS to the background
 * - Locking the device screen
 *
 * Responsibilities:
 * - Foreground media notification (Android 13/14/15/16 mediaPlayback type)
 * - Automatic Audio Focus handling (phone calls, alarms, other media apps)
 * - Headphone / Bluetooth disconnect handling (ACTION_AUDIO_BECOMING_NOISY)
 * - Network wake lock (C.WAKE_MODE_NETWORK) for streaming Quran recitations
 * - Transient network retry preserving active queue & playback position
 * - Completely separate persisted Quran & Music queues
 */
@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {

    private lateinit var player: ExoPlayer
    private lateinit var stateStore: PlaybackStateStore
    private var mediaSession: MediaSession? = null

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var progressPersistJob: Job? = null
    private var retryJob: Job? = null
    private var retryAttempt = 0
    private var activeType: String? = null
    private var pauseOnDisconnect = true
    private var noisyReceiverRegistered = false

    private val becomingNoisyReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) {
                if (pauseOnDisconnect && player.isPlaying) {
                    player.pause()
                    sendBroadcast(
                        Intent(ACTION_HEADPHONE_DISCONNECT).setPackage(packageName)
                    )
                }
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        stateStore = PlaybackStateStore(this)
        activeType = stateStore.getActiveType()
        pauseOnDisconnect = stateStore.getPauseOnHeadphoneDisconnect()

        ensureNotificationChannel()
        setMediaNotificationProvider(
            DefaultMediaNotificationProvider.Builder(this)
                .setChannelId(CHANNEL_ID)
                .setNotificationId(NOTIFICATION_ID)
                .build()
        )

        val audioAttrs = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(
                if (activeType == PlaybackStateStore.TYPE_QURAN) {
                    C.AUDIO_CONTENT_TYPE_SPEECH
                } else {
                    C.AUDIO_CONTENT_TYPE_MUSIC
                }
            )
            .build()

        val loadControl = DefaultLoadControl.Builder()
            .setBufferDurationsMs(
                15_000, // minBufferMs
                60_000, // maxBufferMs
                1_500,  // bufferForPlaybackMs
                3_000,  // bufferForPlaybackAfterRebufferMs
            )
            .build()

        player = ExoPlayer.Builder(this)
            .setLoadControl(loadControl)
            .setAudioAttributes(audioAttrs, /* handleAudioFocus= */ true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()

        player.addListener(playerListener)

        val sessionActivityIntent = packageManager.getLaunchIntentForPackage(packageName)?.let { intent ->
            PendingIntent.getActivity(
                this,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        val builder = MediaSession.Builder(this, player)
            .setCallback(sessionCallback)
        if (sessionActivityIntent != null) {
            builder.setSessionActivity(sessionActivityIntent)
        }
        mediaSession = builder.build()

        registerNoisyReceiver()
        startProgressPersistenceLoop()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        return mediaSession
    }

    private val sessionCallback = object : MediaSession.Callback {
        override fun onConnect(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
        ): MediaSession.ConnectionResult {
            val sessionCommands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS
                .buildUpon()
                .add(SessionCommand(CMD_SET_ACTIVE_TYPE, Bundle.EMPTY))
                .add(SessionCommand(CMD_SET_PAUSE_ON_DISCONNECT, Bundle.EMPTY))
                .add(SessionCommand(CMD_STOP_AND_CLEAR, Bundle.EMPTY))
                .build()
            return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                .setAvailableSessionCommands(sessionCommands)
                .build()
        }

        override fun onCustomCommand(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
            customCommand: SessionCommand,
            args: Bundle,
        ): ListenableFuture<SessionResult> {
            when (customCommand.customAction) {
                CMD_SET_ACTIVE_TYPE -> {
                    val nextType = args.getString(EXTRA_TYPE)
                    if (nextType == PlaybackStateStore.TYPE_MUSIC || nextType == PlaybackStateStore.TYPE_QURAN) {
                        // Persist outgoing queue position without destroying the other queue
                        persistCurrentPosition()
                        activeType = nextType
                        stateStore.saveActiveType(nextType)
                        updateAudioAttributesForType(nextType)
                    }
                    return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
                }

                CMD_SET_PAUSE_ON_DISCONNECT -> {
                    pauseOnDisconnect = args.getBoolean(EXTRA_ENABLED, true)
                    stateStore.setPauseOnHeadphoneDisconnect(pauseOnDisconnect)
                    return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
                }

                CMD_STOP_AND_CLEAR -> {
                    retryJob?.cancel()
                    persistCurrentPosition()
                    player.stop()
                    player.clearMediaItems()
                    activeType = null
                    stateStore.saveActiveType(null)
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
                }
            }
            return super.onCustomCommand(session, controller, customCommand, args)
        }
    }

    private val playerListener = object : Player.Listener {
        override fun onPlaybackStateChanged(playbackState: Int) {
            if (playbackState == Player.STATE_READY) {
                retryAttempt = 0
                retryJob?.cancel()
            }
            if (playbackState == Player.STATE_ENDED || playbackState == Player.STATE_IDLE) {
                persistCurrentPosition()
            }
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (!isPlaying) {
                persistCurrentPosition()
            }
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            persistCurrentPosition()
        }

        override fun onPlayerError(error: PlaybackException) {
            val type = activeType
            val isNetworkError =
                error.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED ||
                    error.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT ||
                    error.errorCode == PlaybackException.ERROR_CODE_IO_UNSPECIFIED

            // Retry transient network errors for online Quran streams while preserving position & queue
            if (type == PlaybackStateStore.TYPE_QURAN && isNetworkError && retryAttempt < MAX_RETRIES) {
                retryAttempt += 1
                val resumePos = player.currentPosition.coerceAtLeast(0L)
                val resumeIndex = player.currentMediaItemIndex
                retryJob?.cancel()
                retryJob = serviceScope.launch {
                    delay(1_500L * retryAttempt)
                    player.seekTo(resumeIndex, resumePos)
                    player.prepare()
                    player.play()
                }
                return
            }

            persistCurrentPosition()
            sendBroadcast(
                Intent(ACTION_AUDIO_ERROR)
                    .setPackage(packageName)
                    .putExtra(EXTRA_ERROR_MESSAGE, error.localizedMessage ?: "Playback error")
            )
        }
    }

    private fun updateAudioAttributesForType(type: String) {
        val attrs = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(
                if (type == PlaybackStateStore.TYPE_QURAN) {
                    C.AUDIO_CONTENT_TYPE_SPEECH
                } else {
                    C.AUDIO_CONTENT_TYPE_MUSIC
                }
            )
            .build()
        player.setAudioAttributes(attrs, /* handleAudioFocus= */ true)
    }

    private fun startProgressPersistenceLoop() {
        progressPersistJob?.cancel()
        progressPersistJob = serviceScope.launch {
            while (isActive) {
                if (player.isPlaying) {
                    persistCurrentPosition()
                }
                delay(5_000L)
            }
        }
    }

    private fun persistCurrentPosition() {
        val type = activeType ?: return
        val index = player.currentMediaItemIndex.coerceAtLeast(0)
        val pos = player.currentPosition.coerceAtLeast(0L)
        stateStore.updatePosition(type, index, pos)
    }

    private fun registerNoisyReceiver() {
        if (noisyReceiverRegistered) return
        val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(becomingNoisyReceiver, filter, RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(becomingNoisyReceiver, filter)
        }
        noisyReceiverRegistered = true
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java) ?: return
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing != null) return
            val channel = NotificationChannel(
                CHANNEL_ID,
                "MY LIFE OS Media Playback",
                NotificationManager.IMPORTANCE_LOW,
            ).apply {
                description = "Background Quran & Music playback controls"
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
        }
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Keep playing in background if user actively has audio playing; otherwise clean up
        if (!player.playWhenReady || player.mediaItemCount == 0 || player.playbackState == Player.STATE_ENDED) {
            persistCurrentPosition()
            stopSelf()
        }
    }

    override fun onDestroy() {
        persistCurrentPosition()
        retryJob?.cancel()
        progressPersistJob?.cancel()
        serviceScope.cancel()
        if (noisyReceiverRegistered) {
            runCatching { unregisterReceiver(becomingNoisyReceiver) }
            noisyReceiverRegistered = false
        }
        mediaSession?.run {
            player.removeListener(playerListener)
            player.release()
            release()
            mediaSession = null
        }
        super.onDestroy()
    }

    companion object {
        const val CHANNEL_ID = "mylifeos_media_playback"
        const val NOTIFICATION_ID = 4102
        const val MAX_RETRIES = 3

        const val CMD_SET_ACTIVE_TYPE = "uz.mylifeos.app.CMD_SET_ACTIVE_TYPE"
        const val CMD_SET_PAUSE_ON_DISCONNECT = "uz.mylifeos.app.CMD_SET_PAUSE_ON_DISCONNECT"
        const val CMD_STOP_AND_CLEAR = "uz.mylifeos.app.CMD_STOP_AND_CLEAR"

        const val EXTRA_TYPE = "type"
        const val EXTRA_ENABLED = "enabled"
        const val EXTRA_ERROR_MESSAGE = "error_message"

        const val ACTION_HEADPHONE_DISCONNECT = "uz.mylifeos.app.ACTION_HEADPHONE_DISCONNECT"
        const val ACTION_AUDIO_ERROR = "uz.mylifeos.app.ACTION_AUDIO_ERROR"
    }
}

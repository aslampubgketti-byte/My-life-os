package uz.mylifeos.app.media

import android.Manifest
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionToken
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Capacitor Plugin bridging MY LIFE OS Web UI -> AndroidX Media3 PlaybackService.
 *
 * Matches src/lib/playback/nativeAudioBridge.ts 1:1.
 * All playback commands are forwarded via MediaController to the foreground
 * MediaSessionService so the service remains the sole owner of ExoPlayer.
 */
@CapacitorPlugin(
    name = "MediaPlayback",
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications",
        )
    ]
)
class MediaPlaybackPlugin : Plugin() {

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private lateinit var stateStore: PlaybackStateStore

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var stateTickerJob: Job? = null
    private var activeType: String? = null
    private var receiversRegistered = false

    private val eventReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                PlaybackService.ACTION_HEADPHONE_DISCONNECT -> {
                    notifyListeners("headphoneDisconnect", JSObject())
                }

                PlaybackService.ACTION_AUDIO_ERROR -> {
                    val msg = intent.getStringExtra(PlaybackService.EXTRA_ERROR_MESSAGE)
                        ?: "Audio playback error"
                    notifyListeners("audioError", JSObject().put("message", msg))
                }
            }
        }
    }

    override fun load() {
        super.load()
        stateStore = PlaybackStateStore(context)
        activeType = stateStore.getActiveType()
        bindToPlaybackService()
        registerEventReceivers()
    }

    private fun bindToPlaybackService() {
        val token = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        controllerFuture = MediaController.Builder(context, token).buildAsync()
        controllerFuture?.addListener(
            {
                runCatching {
                    controller = controllerFuture?.get()
                    controller?.addListener(controllerListener)
                    emitCurrentState()
                    startStateTicker()
                }
            },
            MoreExecutors.directExecutor(),
        )
    }

    private val controllerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) = emitCurrentState()
        override fun onPlaybackStateChanged(playbackState: Int) = emitCurrentState()
        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) = emitCurrentState()
    }

    private fun startStateTicker() {
        stateTickerJob?.cancel()
        stateTickerJob = pluginScope.launch {
            while (isActive) {
                if (controller?.isPlaying == true) {
                    emitCurrentState()
                }
                delay(500L)
            }
        }
    }

    private fun emitCurrentState() {
        val ctrl = controller ?: return
        val item = ctrl.currentMediaItem
        val event = JSObject().apply {
            put("activeType", activeType)
            put("isPlaying", ctrl.isPlaying)
            put("isBuffering", ctrl.playbackState == Player.STATE_BUFFERING)
            put("positionMs", ctrl.currentPosition.coerceAtLeast(0L))
            put("durationMs", ctrl.duration.takeIf { it > 0 } ?: 0L)
            put("playbackSpeed", ctrl.playbackParameters.speed.toDouble())
            put("title", item?.mediaMetadata?.title?.toString() ?: "")
            put("subtitle", item?.mediaMetadata?.artist?.toString() ?: "")
            put("mediaId", item?.mediaId ?: "")
        }
        notifyListeners("playbackState", event)
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", true))
    }

    @PluginMethod
    fun setActiveQueue(call: PluginCall) {
        val ctrl = controller
        if (ctrl == null) {
            call.reject("Playback service not yet connected")
            return
        }
        val type = call.getString("type") ?: PlaybackStateStore.TYPE_MUSIC
        val rawItems = call.getArray("items")
        val startIndex = call.getInt("startIndex", 0) ?: 0
        val startPositionMs = call.getLong("startPositionMs", 0L) ?: 0L
        val autoPlay = call.getBoolean("autoPlay", true) ?: true

        val storedList = mutableListOf<StoredQueueItem>()
        val mediaItems = mutableListOf<MediaItem>()

        if (rawItems != null) {
            for (i in 0 until rawItems.length()) {
                val obj = rawItems.optJSONObject(i) ?: continue
                val id = obj.optString("id")
                val uri = obj.optString("uri")
                val title = obj.optString("title")
                val artist = obj.optString("artist")
                val album = obj.optString("album")
                val artworkUri = obj.optString("artworkUri").takeIf { it.isNotBlank() }

                storedList.add(StoredQueueItem(id, uri, title, artist, album, artworkUri))

                val metaBuilder = MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle(album)
                if (artworkUri != null) {
                    metaBuilder.setArtworkUri(Uri.parse(artworkUri))
                }

                mediaItems.add(
                    MediaItem.Builder()
                        .setMediaId(id)
                        .setUri(uri)
                        .setMediaMetadata(metaBuilder.build())
                        .build()
                )
            }
        }

        // Persist queue independently for Music vs Quran
        stateStore.saveQueueState(
            type,
            StoredQueueState(
                items = storedList,
                currentIndex = startIndex.coerceIn(0, (storedList.size - 1).coerceAtLeast(0)),
                positionMs = startPositionMs.coerceAtLeast(0L),
            )
        )
        activeType = type
        stateStore.saveActiveType(type)

        val args = Bundle().apply { putString(PlaybackService.EXTRA_TYPE, type) }
        ctrl.sendCustomCommand(SessionCommand(PlaybackService.CMD_SET_ACTIVE_TYPE, Bundle.EMPTY), args)

        ctrl.setMediaItems(mediaItems, startIndex.coerceIn(0, (mediaItems.size - 1).coerceAtLeast(0)), startPositionMs)
        ctrl.prepare()
        ctrl.playWhenReady = autoPlay
        call.resolve()
    }

    @PluginMethod
    fun play(call: PluginCall) {
        controller?.play()
        call.resolve()
    }

    @PluginMethod
    fun pause(call: PluginCall) {
        controller?.pause()
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        controller?.sendCustomCommand(
            SessionCommand(PlaybackService.CMD_STOP_AND_CLEAR, Bundle.EMPTY),
            Bundle.EMPTY,
        )
        activeType = null
        emitCurrentState()
        call.resolve()
    }

    @PluginMethod
    fun seekTo(call: PluginCall) {
        val positionMs = call.getLong("positionMs", 0L) ?: 0L
        controller?.seekTo(positionMs.coerceAtLeast(0L))
        call.resolve()
    }

    @PluginMethod
    fun next(call: PluginCall) {
        controller?.seekToNextMediaItem()
        call.resolve()
    }

    @PluginMethod
    fun previous(call: PluginCall) {
        controller?.let {
            if (it.currentPosition > 4_000L) it.seekTo(0L) else it.seekToPreviousMediaItem()
        }
        call.resolve()
    }

    @PluginMethod
    fun setPlaybackSpeed(call: PluginCall) {
        val speed = (call.getDouble("speed", 1.0) ?: 1.0).toFloat().coerceIn(0.5f, 2.0f)
        controller?.setPlaybackSpeed(speed)
        call.resolve()
    }

    @PluginMethod
    fun setRepeatMode(call: PluginCall) {
        val mode = call.getString("mode", "off")
        val media3Mode = when (mode) {
            "one", "ayah" -> Player.REPEAT_MODE_ONE
            "all", "surah", "range" -> Player.REPEAT_MODE_ALL
            else -> Player.REPEAT_MODE_OFF
        }
        controller?.repeatMode = media3Mode
        call.resolve()
    }

    @PluginMethod
    fun setShuffleEnabled(call: PluginCall) {
        val enabled = call.getBoolean("enabled", false) ?: false
        controller?.shuffleModeEnabled = enabled
        call.resolve()
    }

    @PluginMethod
    fun setPauseOnDisconnect(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        val args = Bundle().apply { putBoolean(PlaybackService.EXTRA_ENABLED, enabled) }
        controller?.sendCustomCommand(
            SessionCommand(PlaybackService.CMD_SET_PAUSE_ON_DISCONNECT, Bundle.EMPTY),
            args,
        )
        call.resolve()
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(JSObject().put("granted", true))
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            call.resolve(JSObject().put("granted", true))
            return
        }
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback")
    }

    @PermissionCallback
    private fun notificationsPermsCallback(call: PluginCall) {
        val granted = getPermissionState("notifications") == PermissionState.GRANTED
        call.resolve(JSObject().put("granted", granted))
    }

    private fun registerEventReceivers() {
        if (receiversRegistered) return
        val filter = IntentFilter().apply {
            addAction(PlaybackService.ACTION_HEADPHONE_DISCONNECT)
            addAction(PlaybackService.ACTION_AUDIO_ERROR)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(eventReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            context.registerReceiver(eventReceiver, filter)
        }
        receiversRegistered = true
    }

    override fun handleOnDestroy() {
        stateTickerJob?.cancel()
        pluginScope.cancel()
        if (receiversRegistered) {
            runCatching { context.unregisterReceiver(eventReceiver) }
            receiversRegistered = false
        }
        controller?.removeListener(controllerListener)
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controller = null
        super.handleOnDestroy()
    }
}

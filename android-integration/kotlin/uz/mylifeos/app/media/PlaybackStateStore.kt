package uz.mylifeos.app.media

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * Persistent playback snapshot repository for MY LIFE OS.
 *
 * Keeps Quran and Music queues completely independent so switching between
 * Music and Quran preserves each queue, index, position, repeat mode, and speed.
 *
 * Cold boot policy: playback is restored in a PAUSED state and never
 * auto-resumes unexpectedly against user intent or Android OS policy.
 */
data class StoredQueueItem(
    val id: String,
    val uri: String,
    val title: String,
    val artist: String,
    val album: String,
    val artworkUri: String? = null,
)

data class StoredQueueState(
    val items: List<StoredQueueItem> = emptyList(),
    val currentIndex: Int = 0,
    val positionMs: Long = 0L,
    val repeatMode: String = "off",
    val shuffleEnabled: Boolean = false,
    val playbackSpeed: Float = 1.0f,
)

class PlaybackStateStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveActiveType(type: String?) {
        prefs.edit().putString(KEY_ACTIVE_TYPE, type).apply()
    }

    fun getActiveType(): String? = prefs.getString(KEY_ACTIVE_TYPE, null)

    fun setPauseOnHeadphoneDisconnect(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_PAUSE_ON_DISCONNECT, enabled).apply()
    }

    fun getPauseOnHeadphoneDisconnect(): Boolean =
        prefs.getBoolean(KEY_PAUSE_ON_DISCONNECT, true)

    fun saveQueueState(type: String, state: StoredQueueState) {
        val json = JSONObject().apply {
            put("currentIndex", state.currentIndex)
            put("positionMs", state.positionMs.coerceAtLeast(0L))
            put("repeatMode", state.repeatMode)
            put("shuffleEnabled", state.shuffleEnabled)
            put("playbackSpeed", state.playbackSpeed.toDouble())
            val arr = JSONArray()
            state.items.take(500).forEach { item ->
                arr.put(
                    JSONObject().apply {
                        put("id", item.id)
                        put("uri", item.uri)
                        put("title", item.title)
                        put("artist", item.artist)
                        put("album", item.album)
                        if (!item.artworkUri.isNullOrBlank()) {
                            put("artworkUri", item.artworkUri)
                        }
                    }
                )
            }
            put("items", arr)
        }
        prefs.edit().putString(queueKey(type), json.toString()).apply()
    }

    fun loadQueueState(type: String): StoredQueueState {
        val raw = prefs.getString(queueKey(type), null) ?: return StoredQueueState()
        return try {
            val obj = JSONObject(raw)
            val arr = obj.optJSONArray("items") ?: JSONArray()
            val list = mutableListOf<StoredQueueItem>()
            for (i in 0 until arr.length()) {
                val it = arr.optJSONObject(i) ?: continue
                val uri = it.optString("uri")
                if (uri.isBlank()) continue
                list.add(
                    StoredQueueItem(
                        id = it.optString("id"),
                        uri = uri,
                        title = it.optString("title"),
                        artist = it.optString("artist"),
                        album = it.optString("album"),
                        artworkUri = it.optString("artworkUri").takeIf { v -> v.isNotBlank() },
                    )
                )
            }
            StoredQueueState(
                items = list,
                currentIndex = obj.optInt("currentIndex", 0).coerceAtLeast(0),
                positionMs = obj.optLong("positionMs", 0L).coerceAtLeast(0L),
                repeatMode = obj.optString("repeatMode", "off"),
                shuffleEnabled = obj.optBoolean("shuffleEnabled", false),
                playbackSpeed = obj.optDouble("playbackSpeed", 1.0).toFloat().coerceIn(0.5f, 2.0f),
            )
        } catch (_: Exception) {
            StoredQueueState()
        }
    }

    fun updatePosition(type: String, index: Int, positionMs: Long) {
        val current = loadQueueState(type)
        saveQueueState(
            type,
            current.copy(
                currentIndex = index.coerceAtLeast(0),
                positionMs = positionMs.coerceAtLeast(0L),
            )
        )
    }

    private fun queueKey(type: String): String =
        if (type == TYPE_QURAN) KEY_QURAN_QUEUE else KEY_MUSIC_QUEUE

    companion object {
        const val TYPE_MUSIC = "music"
        const val TYPE_QURAN = "quran"
        private const val PREFS_NAME = "mylifeos_media_playback_state"
        private const val KEY_ACTIVE_TYPE = "active_type"
        private const val KEY_MUSIC_QUEUE = "music_queue_json"
        private const val KEY_QURAN_QUEUE = "quran_queue_json"
        private const val KEY_PAUSE_ON_DISCONNECT = "pause_on_disconnect"
    }
}

package app.floatphone.shell.debug

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import app.floatphone.shell.bridge.MusicBridge
import app.floatphone.shell.media.MediaState
import app.floatphone.shell.media.MediaStateStore
import java.text.DateFormat
import java.util.Date
import java.util.Locale

class MusicDiagnosticsActivity : AppCompatActivity() {
    private lateinit var musicBridge: MusicBridge
    private lateinit var statusView: TextView

    private val mainHandler = Handler(Looper.getMainLooper())
    private val stateListener = MediaStateStore.Listener { state ->
        runOnUiThread { render(state) }
    }
    private val progressTicker = object : Runnable {
        override fun run() {
            render(MediaStateStore.snapshot())
            mainHandler.postDelayed(this, REFRESH_INTERVAL_MS)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        musicBridge = MusicBridge(applicationContext)
        setContentView(createContentView())
        render(MediaStateStore.snapshot())
    }

    override fun onStart() {
        super.onStart()
        MediaStateStore.addListener(stateListener)
        mainHandler.removeCallbacks(progressTicker)
        progressTicker.run()
    }

    override fun onStop() {
        mainHandler.removeCallbacks(progressTicker)
        MediaStateStore.removeListener(stateListener)
        super.onStop()
    }

    private fun createContentView(): ScrollView {
        val padding = (resources.displayMetrics.density * 20).toInt()
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding, padding, padding)
        }

        content.addView(TextView(this).apply {
            text = "MUSIC-02 媒体诊断"
            textSize = 24f
        })

        content.addView(Button(this).apply {
            text = "打开通知使用权设置"
            setOnClickListener { musicBridge.openNotificationListenerSettings() }
        })

        content.addView(Button(this).apply {
            text = "刷新状态"
            setOnClickListener { render(MediaStateStore.snapshot()) }
        })

        statusView = TextView(this).apply {
            textSize = 16f
            setTextIsSelectable(true)
        }
        content.addView(
            statusView,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ),
        )

        return ScrollView(this).apply { addView(content) }
    }

    private fun render(state: MediaState) {
        val hasPermission = musicBridge.isNotificationListenerEnabled()
        val listenerConnected = hasPermission && state.availability !in DISCONNECTED_AVAILABILITY
        val permissionText = if (hasPermission) "已授权" else "未授权（请打开通知使用权设置）"
        val estimatedPositionMs = state.estimatedPositionAt(SystemClock.elapsedRealtime())
        val observedAt = if (state.observedAtEpochMs > 0L) {
            DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.MEDIUM)
                .format(Date(state.observedAtEpochMs))
        } else {
            "未知"
        }

        statusView.text = buildString {
            appendLine("通知使用权：$permissionText")
            appendLine("监听服务：${if (listenerConnected) "已连接" else "未连接"}")
            appendLine("网易云会话：${if (state.sessionActive) "active" else "idle"}")
            appendLine("播放状态：${state.playbackState}")
            appendLine("歌名：${state.title.ifBlank { "—" }}")
            appendLine("歌手：${state.artist.ifBlank { "—" }}")
            appendLine("专辑：${state.album.ifBlank { "—" }}")
            appendLine("总时长：${formatDuration(state.durationMs)}")
            appendLine("当前估算进度：${formatDuration(estimatedPositionMs)}")
            appendLine("speed：${state.speed}")
            appendLine("availableActions：${state.availableActions}")
            appendLine("revision：${state.revision}")
            append("最近更新时间：$observedAt")
        }
    }

    private fun formatDuration(durationMs: Long): String {
        if (durationMs <= 0L) return "未知"
        val totalSeconds = durationMs / 1_000L
        val hours = totalSeconds / 3_600L
        val minutes = (totalSeconds % 3_600L) / 60L
        val seconds = totalSeconds % 60L
        return if (hours > 0L) {
            String.format(Locale.ROOT, "%d:%02d:%02d", hours, minutes, seconds)
        } else {
            String.format(Locale.ROOT, "%d:%02d", minutes, seconds)
        }
    }

    private companion object {
        const val REFRESH_INTERVAL_MS = 1_000L
        val DISCONNECTED_AVAILABILITY = setOf(
            "listener_disconnected",
            "listener_unavailable",
            "permission_required",
            "unavailable",
        )
    }
}

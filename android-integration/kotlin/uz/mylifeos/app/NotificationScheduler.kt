package uz.mylifeos.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

/**
 * Configures notification channels for all 14 MY LIFE OS categories on Android 16 / HyperOS 3.
 * Pair with WorkManager or AlarmManager exact alarms for closed-app delivery.
 */
object NotificationScheduler {

    private val CHANNELS = listOf(
        "prayer" to "Prayer",
        "qaza" to "Qaza Prayers",
        "task" to "Tasks",
        "habit" to "Habits",
        "english" to "English",
        "arabic" to "Arabic",
        "workout" to "Workout",
        "reading" to "Reading",
        "focus" to "Deep Focus",
        "dailyPlan" to "Daily Plan",
        "weeklyReview" to "Weekly Review",
        "goals" to "Goals",
        "wellbeing" to "Digital Wellbeing",
        "safeMode" to "Safe Mode"
    )

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        for ((id, label) in CHANNELS) {
            val importance = if (id == "safeMode" || id == "prayer") {
                NotificationManager.IMPORTANCE_HIGH
            } else {
                NotificationManager.IMPORTANCE_DEFAULT
            }
            val channel = NotificationChannel("mylifeos_$id", label, importance)
            nm.createNotificationChannel(channel)
        }
    }

    fun showSafeModeAlert(context: Context, matchedRule: String) {
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notification = NotificationCompat.Builder(context, "mylifeos_safeMode")
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle("MY LIFE OS — Safe Mode")
            .setContentText("Rule triggered: $matchedRule")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        nm.notify((System.currentTimeMillis() % 100000).toInt(), notification)
    }
}

class ReminderBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            NotificationScheduler.ensureChannels(context)
            // Re-enqueue saved WorkManager / AlarmManager reminders from local storage
        }
    }
}

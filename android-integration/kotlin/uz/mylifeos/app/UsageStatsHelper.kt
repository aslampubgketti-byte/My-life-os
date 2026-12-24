package uz.mylifeos.app

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Process
import android.provider.Settings
import java.util.Calendar

/**
 * Helper for real Android screen-time stats via UsageStatsManager.
 * Requires the user to manually grant PACKAGE_USAGE_STATS in System Settings -> Usage Access.
 */
object UsageStatsHelper {

    data class AppUsageEntry(
        val packageName: String,
        val totalMinutes: Long,
        val lastTimeUsedMs: Long
    )

    fun hasUsagePermission(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun openUsageAccessSettings(context: Context) {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun getTodayUsage(context: Context): List<AppUsageEntry> {
        if (!hasUsagePermission(context)) return emptyList()

        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val startMs = cal.timeInMillis
        val endMs = System.currentTimeMillis()

        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMs, endMs)
            ?: return emptyList()

        return stats
            .filter { it.totalTimeInForeground >= 60_000L }
            .map {
                AppUsageEntry(
                    packageName = it.packageName,
                    totalMinutes = it.totalTimeInForeground / 60_000L,
                    lastTimeUsedMs = it.lastTimeUsed
                )
            }
            .sortedByDescending { it.totalMinutes }
    }
}

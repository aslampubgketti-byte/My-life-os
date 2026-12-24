package uz.mylifeos.app

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Local-only Safe Mode Accessibility Service for Android 16 / HyperOS 3.
 *
 * PRIVACY RULES:
 * 1. NEVER reads password fields (isPassword == true).
 * 2. NEVER stores or logs raw screen text or screenshots.
 * 3. NEVER uploads anything over the network (zero internet calls).
 * 4. Only checks user-configured keywords in memory and emits metadata (rule label + timestamp).
 */
class SafeModeAccessibilityService : AccessibilityService() {

    private var lastAlertTimeMs: Long = 0L
    private val cooldownMs: Long = 4_000L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return

        val prefs = getSharedPreferences("my_life_os_safe_mode", Context.MODE_PRIVATE)
        if (!prefs.getBoolean("enabled", false)) return

        val pkg = event.packageName?.toString() ?: return
        // Always ignore MY LIFE OS itself and system UI / keyboard
        if (pkg == packageName || pkg == "com.android.systemui") return

        val excludedApps = prefs.getStringSet("excluded_apps", emptySet()) ?: emptySet()
        if (excludedApps.contains(pkg)) return

        val now = System.currentTimeMillis()
        if (now - lastAlertTimeMs < cooldownMs) return

        val keywords = prefs.getStringSet("keywords", emptySet()) ?: emptySet()
        if (keywords.isEmpty()) return

        val root = rootInActiveWindow ?: return
        val matchedRule = scanNodeForRule(root, keywords, depth = 0)
        root.recycle()

        if (matchedRule != null) {
            lastAlertTimeMs = now
            // Record ONLY rule metadata locally (never private text)
            prefs.edit()
                .putString("last_matched_rule", matchedRule)
                .putLong("last_matched_ts", now)
                .apply()

            // Return user safely to Home screen and show local protection alert
            performGlobalAction(GLOBAL_ACTION_HOME)
            NotificationScheduler.showSafeModeAlert(this, matchedRule)
        }
    }

    private fun scanNodeForRule(
        node: AccessibilityNodeInfo?,
        keywords: Set<String>,
        depth: Int
    ): String? {
        if (node == null || depth > 12) return null
        // Strictly skip password fields
        if (node.isPassword) return null

        val visibleText = node.text?.toString()
        if (!visibleText.isNullOrBlank()) {
            val normalized = visibleText.lowercase()
            for (kw in keywords) {
                val term = kw.trim().lowercase()
                if (term.isNotEmpty() && Regex("(^|\\W)${Regex.escape(term)}(\\W|$)").containsMatchIn(normalized)) {
                    return term // return rule label only, discard visibleText
                }
            }
        }

        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            val hit = scanNodeForRule(child, keywords, depth + 1)
            child.recycle()
            if (hit != null) return hit
        }
        return null
    }

    override fun onInterrupt() {
        // No persistent background state to tear down
    }
}

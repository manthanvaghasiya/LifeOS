package com.lifeos.app

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.regex.Pattern

class PaymentNotificationListenerService : NotificationListenerService() {

    companion object {
        const val PREFS_NAME = "lifeos_upi_drafts"
        const val KEY_DRAFTS = "drafts_json"
        private const val MAX_DRAFTS = 40

        // Strict allowlist: Indian UPI apps, major banks, and SMS messengers only
        private val ALLOWED_PACKAGES = setOf(
            "com.google.android.apps.nbu.paisa.user", // Google Pay
            "com.phonepe.app",                        // PhonePe
            "net.one97.paytm",                        // Paytm
            "in.org.npci.upiapp",                     // BHIM
            "in.amazon.mShop.android.shopping",       // Amazon Pay
            "com.dreamplug.androidapp",               // CRED
            "com.csam.icici.bank.imobile",            // ICICI iMobile
            "com.icicibank.pockets",                  // ICICI Pockets
            "com.jio.jiopay.consumer",                // JioPay
            "com.jio.myjio",                          // MyJio
            "com.msf.kbank.mobile",                   // Kotak 811
            "com.kotak.mobile.banking",               // Kotak Mobile
            "com.snapwork.hdfc",                      // HDFC
            "com.sbi.lotusintouch",                   // SBI YONO
            "com.axis.mobile",                        // Axis
            "com.google.android.apps.messaging",      // Google Messages (Bank SMS)
            "com.samsung.android.messaging",          // Samsung Messages (Bank SMS)
            "com.android.mms",                        // Default SMS
            "com.microsoft.android.smsorganizer"      // SMS Organizer
        )

        private val AMOUNT_PATTERN = Pattern.compile(
            "(?:₹|rs\\.?|inr)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
            Pattern.CASE_INSENSITIVE
        )

        private val FINANCIAL_KEYWORD = Pattern.compile(
            "\\b(debited|credited|paid|sent|received|spent|withdrawn|deposited|upi|neft|imps|avl\\.?\\s*bal|a/c)\\b",
            Pattern.CASE_INSENSITIVE
        )

        private val CREDIT_PATTERN = Pattern.compile(
            "\\b(credited|received|deposited|refund|cashback|got)\\b",
            Pattern.CASE_INSENSITIVE
        )

        private val DEBIT_PATTERN = Pattern.compile(
            "\\b(debited|paid|sent|spent|withdrawn|purchase|deducted)\\b",
            Pattern.CASE_INSENSITIVE
        )

        private val IGNORE_PATTERN = Pattern.compile(
            "\\b(otp|one time password|verification code|promo|offer|win|cashback up to|limit is|statement generated|due on)\\b",
            Pattern.CASE_INSENSITIVE
        )

        private val MERCHANT_PATTERN = Pattern.compile(
            "(?:to|at|towards|for|from|info:?)\\s+([A-Za-z0-9&._\\- ]{2,34}?)(?:\\s+(?:on|via|ref|upi|avl|bal|using|from|a/c|account|\\.|,|$))",
            Pattern.CASE_INSENSITIVE
        )

        fun loadDrafts(context: Context): JSONArray {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_DRAFTS, "[]") ?: "[]"
            return try {
                JSONArray(raw)
            } catch (_: Exception) {
                JSONArray()
            }
        }

        fun saveDrafts(context: Context, arr: JSONArray) {
            val trimmed = JSONArray()
            val limit = minOf(arr.length(), MAX_DRAFTS)
            for (i in 0 until limit) {
                trimmed.put(arr.get(i))
            }
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_DRAFTS, trimmed.toString())
                .apply()
        }

        fun prependDraft(context: Context, draft: JSONObject) {
            val existing = loadDrafts(context)
            // Deduplicate identical amount + type within 2 minutes (e.g. Bank SMS + GPay alert)
            val newAmt = draft.optDouble("amount", 0.0)
            val newType = draft.optString("type", "expense")
            val newTs = draft.optLong("timestamp", System.currentTimeMillis())
            for (i in 0 until minOf(existing.length(), 10)) {
                val item = existing.optJSONObject(i) ?: continue
                val sameAmt = kotlin.math.abs(item.optDouble("amount", -1.0) - newAmt) < 0.01
                val sameType = item.optString("type") == newType
                val withinTwoMin = kotlin.math.abs(newTs - item.optLong("timestamp", 0L)) < 120_000L
                if (sameAmt && sameType && withinTwoMin) {
                    return
                }
            }
            val next = JSONArray()
            next.put(draft)
            for (i in 0 until existing.length()) {
                next.put(existing.get(i))
            }
            saveDrafts(context, next)
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val pkg = sbn?.packageName ?: return
        if (!ALLOWED_PACKAGES.contains(pkg)) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val combined = listOf(title, bigText.ifEmpty { text }).filter { it.isNotEmpty() }.joinToString(" · ")
        if (combined.length < 10) return

        // Ignore OTPs, promo blasts, and non-transaction alerts
        if (IGNORE_PATTERN.matcher(combined).find()) return
        if (!FINANCIAL_KEYWORD.matcher(combined).find()) return

        val isCredit = CREDIT_PATTERN.matcher(combined).find()
        val isDebit = DEBIT_PATTERN.matcher(combined).find()
        if (!isCredit && !isDebit) return

        val amountMatcher = AMOUNT_PATTERN.matcher(combined)
        if (!amountMatcher.find()) return
        val amountStr = amountMatcher.group(1)?.replace(",", "") ?: return
        val amount = amountStr.toDoubleOrNull() ?: return
        if (amount <= 0.0 || amount > 10_000_000.0) return

        val txType = if (isCredit && !isDebit) "income" else "expense"
        val bank = detectBank(combined, pkg)
        val merchant = extractMerchant(title, combined, txType, bank)

        val draft = JSONObject().apply {
            put("id", UUID.randomUUID().toString())
            put("title", merchant)
            put("amount", amount)
            put("type", txType)
            put("bankAccountName", bank)
            put("paymentMode", "Bank")
            put("sourceApp", pkg)
            put("rawText", combined.take(220))
            put("timestamp", System.currentTimeMillis())
        }

        prependDraft(applicationContext, draft)
    }

    private fun detectBank(text: String, pkg: String): String {
        val lower = text.lowercase()
        return when {
            lower.contains("icici") || pkg.contains("icici") -> "ICICI"
            lower.contains("jio") || pkg.contains("jio") -> "JIO"
            lower.contains("kotak") || pkg.contains("kotak") -> "Kotak"
            lower.contains("hdfc") || pkg.contains("hdfc") -> "HDFC"
            lower.contains("sbi") || pkg.contains("sbi") -> "SBI"
            lower.contains("axis") || pkg.contains("axis") -> "Axis"
            pkg.contains("paisa") -> "GPay"
            pkg.contains("phonepe") -> "PhonePe"
            pkg.contains("paytm") -> "Paytm"
            else -> ""
        }
    }

    private fun extractMerchant(title: String, full: String, txType: String, bank: String): String {
        val m = MERCHANT_PATTERN.matcher(full)
        if (m.find()) {
            val candidate = m.group(1)?.trim()?.replace(Regex("\\s+"), " ").orEmpty()
            if (candidate.length >= 2 && !candidate.lowercase().startsWith("rs")) {
                return candidate.take(60)
            }
        }
        val cleanTitle = title.replace(Regex("(?i)(gpay|phonepe|paytm|icici|hdfc|sbi|kotak|upi)"), "").trim()
        if (cleanTitle.length in 2..48) return cleanTitle
        return if (txType == "income") {
            if (bank.isNotEmpty()) "$bank Credit" else "UPI Received"
        } else {
            if (bank.isNotEmpty()) "$bank Debit" else "UPI Payment"
        }
    }
}

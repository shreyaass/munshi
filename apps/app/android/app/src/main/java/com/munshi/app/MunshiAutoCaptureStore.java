package com.munshi.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.UUID;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Thread-safe local store for opt-in notification detections (never uploads anything anywhere).
 */
public final class MunshiAutoCaptureStore {
    public static final String PREFS_NAME = "MunshiAutoCapturePrefs";
    private static final String KEY_ENABLED = "autocapture_enabled";
    private static final String KEY_MODE = "autocapture_mode";
    private static final String KEY_DIGEST_HOUR = "autocapture_digest_hour";
    private static final String KEY_DIGEST_MINUTE = "autocapture_digest_minute";
    private static final String KEY_PENDING = "pending_captures_json";

    public static final String MODE_LIVE_AND_DIGEST = "live_and_digest";
    public static final String MODE_DIGEST_ONLY = "digest_only";

    private static final long MERGE_WINDOW_MS = 5L * 60L * 1000L;

    private static final Pattern OTP_RE = Pattern.compile(
        "\\b(?:otp|one[\\s-]*time\\s*password|verification\\s*code|security\\s*code|auth(?:entication)?\\s*code|mpin|pin\\s+is|cvv|do\\s+not\\s+share)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern PROMO_RE = Pattern.compile(
        "\\b(?:win\\s+(?:upto|up\\s*to)?|won\\s+(?:a|an)?|scratch\\s*card|reward\\s+unlocked|cashback\\s+offer|pre-?approved|loan\\s+up\\s*to|apply\\s+now|claim\\s+now|flat\\s+\\d+%|up\\s*to\\s+\\d+%|limited\\s+period|congratulations|hurry|emi\\s+starting|credit\\s+card\\s+offer)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern BILL_REMINDER_RE = Pattern.compile(
        "\\b(?:bill\\s+(?:is\\s+)?generated|due\\s+(?:on|date|by)|minimum\\s+amount\\s+due|total\\s+amount\\s+due|auto-?debit\\s+reminder|mandate\\s+reminder|available\\s+bal(?:ance)?\\s+as\\s+on|mini\\s+statement)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern EXPLICIT_TXN_VERB_RE = Pattern.compile(
        "\\b(?:debited|credited|withdrawn|deposited|spent\\s+at)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern TXN_ACTION_RE = Pattern.compile(
        "\\b(?:debited|credited|paid(?:\\s+to|\\s+via)?|received(?:\\s+from)?|spent(?:\\s+at|\\s+on)?|withdrawn|deposited|sent\\s+to|trf\\s+to|upi\\s+txn|txn\\s+of|purchase\\s+of|deducted)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private MunshiAutoCaptureStore() {}

    public static synchronized boolean isEnabled(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getBoolean(KEY_ENABLED, false);
    }

    public static synchronized String getMode(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString(KEY_MODE, MODE_LIVE_AND_DIGEST);
    }

    public static synchronized int getDigestHour(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getInt(KEY_DIGEST_HOUR, 21);
    }

    public static synchronized int getDigestMinute(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getInt(KEY_DIGEST_MINUTE, 0);
    }

    public static synchronized void setPreferences(
        Context ctx,
        boolean enabled,
        String mode,
        int digestHour,
        int digestMinute
    ) {
        String safeMode = MODE_DIGEST_ONLY.equals(mode) ? MODE_DIGEST_ONLY : MODE_LIVE_AND_DIGEST;
        int safeHour = Math.max(0, Math.min(23, digestHour));
        int safeMin = Math.max(0, Math.min(59, digestMinute));
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, enabled)
            .putString(KEY_MODE, safeMode)
            .putInt(KEY_DIGEST_HOUR, safeHour)
            .putInt(KEY_DIGEST_MINUTE, safeMin)
            .apply();
    }

    public static synchronized JSONArray getPendingCaptures(Context ctx) {
        String raw = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString(KEY_PENDING, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static synchronized void savePendingCaptures(Context ctx, JSONArray arr) {
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PENDING, arr.toString())
            .apply();
    }

    public static boolean isNoiseNotification(String clean) {
        if (clean == null || clean.trim().isEmpty()) return true;
        boolean hasVerb = EXPLICIT_TXN_VERB_RE.matcher(clean).find();
        if (OTP_RE.matcher(clean).find() && !hasVerb) return true;
        if (PROMO_RE.matcher(clean).find() && !hasVerb) return true;
        if (BILL_REMINDER_RE.matcher(clean).find() && !hasVerb) return true;
        return false;
    }

    public static synchronized JSONObject tryRecordNotification(
        Context ctx,
        String packageName,
        String sourceLabel,
        String rawText,
        boolean isKnownUpiApp
    ) {
        if (!isEnabled(ctx)) return null;
        String clean = rawText == null ? "" : rawText.replaceAll("\\s+", " ").trim();
        if (isNoiseNotification(clean)) return null;
        if (!isKnownUpiApp && !TXN_ACTION_RE.matcher(clean).find()) return null;

        SharedPreferences widgetPrefs = ctx.getSharedPreferences(MunshiWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        JSONArray accounts = parseJsonArraySafe(widgetPrefs.getString("accounts_json", "[]"));
        JSONArray categories = parseJsonArraySafe(widgetPrefs.getString("categories_json", "[]"));

        NativeReceiptParser.Parsed parsed = NativeReceiptParser.parse(rawText, accounts);
        if (parsed.amountPaise <= 0) return null;

        String accountId = parsed.matchedAccountId;
        if ((accountId == null || accountId.isEmpty()) && accounts.length() > 0) {
            JSONObject firstAcc = accounts.optJSONObject(0);
            if (firstAcc != null) accountId = firstAcc.optString("id", "");
        }

        String direction = "income".equals(parsed.direction) ? "income" : "expense";
        String payee = (parsed.payee != null && !parsed.payee.isEmpty())
            ? parsed.payee
            : ("income".equals(direction) ? "Incoming credit" : "Payment");

        String categoryId = suggestCategoryId(categories, direction, payee + " " + clean);
        String accountLabel = resolveAccountName(accounts, accountId);
        String categoryLabel = resolveCategoryName(categories, categoryId);

        long now = System.currentTimeMillis();
        JSONArray queue = getPendingCaptures(ctx);

        // Deduplicate & merge dual GPay/PhonePe + Bank SMS alerts within 5 min or matching Ref/UTR
        int mergeIdx = -1;
        for (int i = 0; i < queue.length(); i++) {
            JSONObject existing = queue.optJSONObject(i);
            if (existing == null) continue;
            String exRef = existing.optString("referenceId", "");
            if (!exRef.isEmpty() && exRef.equals(parsed.referenceId)) {
                mergeIdx = i;
                break;
            }
            if (
                existing.optLong("amountPaise", 0) == parsed.amountPaise &&
                direction.equals(existing.optString("direction", "")) &&
                Math.abs(now - existing.optLong("detectedAtMs", 0)) <= MERGE_WINDOW_MS
            ) {
                mergeIdx = i;
                break;
            }
        }

        try {
            if (mergeIdx >= 0) {
                JSONObject prev = queue.getJSONObject(mergeIdx);
                if (prev.optString("accountId", "").isEmpty() && accountId != null && !accountId.isEmpty()) {
                    prev.put("accountId", accountId);
                    prev.put("accountName", accountLabel);
                }
                if (prev.optString("referenceId", "").isEmpty() && parsed.referenceId != null && !parsed.referenceId.isEmpty()) {
                    prev.put("referenceId", parsed.referenceId);
                }
                String prevPayee = prev.optString("payee", "");
                if (prevPayee.isEmpty() || "Payment".equals(prevPayee) || "Incoming credit".equals(prevPayee)) {
                    prev.put("payee", payee);
                }
                savePendingCaptures(ctx, queue);
                prev.put("_merged", true);
                return prev;
            }

            JSONObject item = new JSONObject();
            item.put("id", "cap_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
            item.put("sourceApp", packageName);
            item.put("sourceLabel", sourceLabel);
            item.put("direction", direction);
            item.put("amountPaise", parsed.amountPaise);
            item.put("date", parsed.date);
            item.put("payee", payee);
            item.put("notes", parsed.remark != null ? parsed.remark : "");
            item.put("categoryId", categoryId);
            item.put("categoryName", categoryLabel);
            item.put("accountId", accountId != null ? accountId : "");
            item.put("accountName", accountLabel);
            item.put("referenceId", parsed.referenceId != null ? parsed.referenceId : "");
            item.put("rawText", clean.length() > 320 ? clean.substring(0, 320) : clean);
            item.put("detectedAtMs", now);

            queue.put(item);
            savePendingCaptures(ctx, queue);
            item.put("_merged", false);
            return item;
        } catch (Exception e) {
            return null;
        }
    }

    public static synchronized boolean discardCaptureById(Context ctx, String id) {
        if (id == null || id.isEmpty()) return false;
        JSONArray queue = getPendingCaptures(ctx);
        JSONArray next = new JSONArray();
        boolean removed = false;
        for (int i = 0; i < queue.length(); i++) {
            JSONObject obj = queue.optJSONObject(i);
            if (obj == null) continue;
            if (id.equals(obj.optString("id"))) {
                removed = true;
            } else {
                next.put(obj);
            }
        }
        if (removed) {
            savePendingCaptures(ctx, next);
            AutoCapturePlugin.notifyChanged();
        }
        return removed;
    }

    public static synchronized boolean confirmCaptureById(Context ctx, String id) {
        if (id == null || id.isEmpty()) return false;
        JSONArray queue = getPendingCaptures(ctx);
        JSONArray next = new JSONArray();
        JSONObject found = null;
        for (int i = 0; i < queue.length(); i++) {
            JSONObject obj = queue.optJSONObject(i);
            if (obj == null) continue;
            if (id.equals(obj.optString("id"))) {
                found = obj;
            } else {
                next.put(obj);
            }
        }
        if (found == null) return false;
        savePendingCaptures(ctx, next);

        try {
            SharedPreferences widgetPrefs = ctx.getSharedPreferences(MunshiWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String rawPending = widgetPrefs.getString("pending_widget_entries", "[]");
            JSONArray pendingEntries = parseJsonArraySafe(rawPending);

            JSONObject entry = new JSONObject();
            entry.put("direction", found.optString("direction", "expense"));
            entry.put("amountPaise", found.optLong("amountPaise", 0));
            entry.put("categoryId", found.optString("categoryId", ""));
            entry.put("accountId", found.optString("accountId", ""));
            entry.put("date", found.optString("date", ""));
            entry.put("remark", found.optString("payee", ""));
            pendingEntries.put(entry);

            widgetPrefs.edit().putString("pending_widget_entries", pendingEntries.toString()).apply();
            MunshiWidgetPlugin.notifyEntrySaved();
            AutoCapturePlugin.notifyChanged();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static JSONArray parseJsonArraySafe(String raw) {
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static String resolveAccountName(JSONArray accounts, String id) {
        if (id == null || id.isEmpty()) return "Account";
        for (int i = 0; i < accounts.length(); i++) {
            JSONObject o = accounts.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) {
                return o.optString("name", "Account");
            }
        }
        return "Account";
    }

    private static String resolveCategoryName(JSONArray cats, String id) {
        if (id == null || id.isEmpty()) return "Uncategorized";
        for (int i = 0; i < cats.length(); i++) {
            JSONObject o = cats.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) {
                return o.optString("name", "Uncategorized");
            }
        }
        return "Uncategorized";
    }

    private static String suggestCategoryId(JSONArray cats, String direction, String hay) {
        String firstMatch = "";
        String[] patterns = new String[] {
            "(?i)\\b(?:swiggy|zomato|cafe|coffee|restaurant|blinkit|zepto|grocer|dmart)\\b",
            "(?i)\\b(?:uber|ola|rapido|metro|irctc|petrol|diesel|fuel|flight|bus)\\b",
            "(?i)\\b(?:amazon|flipkart|myntra|ajio|nykaa|mall)\\b",
            "(?i)\\b(?:airtel|jio|vi|electricity|broadband|wifi|rent|bill|netflix|spotify)\\b",
            "(?i)\\b(?:salary|payroll|refund|cashback|interest|dividend)\\b",
        };
        String[] catNamePatterns = new String[] {
            "(?i)\\b(?:food|dining|grocer|cafe)\\b",
            "(?i)\\b(?:transport|travel|commute|fuel)\\b",
            "(?i)\\b(?:shop|shopping|personal)\\b",
            "(?i)\\b(?:bill|utilit|rent|recharg|subscri)\\b",
            "(?i)\\b(?:salary|refund|interest|income|work)\\b",
        };

        for (int p = 0; p < patterns.length; p++) {
            if (Pattern.compile(patterns[p]).matcher(hay).find()) {
                for (int i = 0; i < cats.length(); i++) {
                    JSONObject c = cats.optJSONObject(i);
                    if (c == null) continue;
                    if (!direction.equals(c.optString("type", "expense"))) continue;
                    if (Pattern.compile(catNamePatterns[p]).matcher(c.optString("name", "")).find()) {
                        return c.optString("id", "");
                    }
                }
            }
        }

        for (int i = 0; i < cats.length(); i++) {
            JSONObject c = cats.optJSONObject(i);
            if (c != null && direction.equals(c.optString("type", "expense"))) {
                firstMatch = c.optString("id", "");
                break;
            }
        }
        return firstMatch;
    }
}

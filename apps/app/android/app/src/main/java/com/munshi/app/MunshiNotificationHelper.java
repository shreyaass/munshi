package com.munshi.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.text.NumberFormat;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public final class MunshiNotificationHelper {
    public static final String CHANNEL_LIVE = "munshi_autocapture_live";
    public static final String CHANNEL_DIGEST = "munshi_autocapture_digest";
    private static final int DIGEST_NOTIFICATION_ID = 90021;
    private static final int DIGEST_ALARM_REQ_CODE = 90022;

    private MunshiNotificationHelper() {}

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel live = new NotificationChannel(
            CHANNEL_LIVE,
            "Detected Payments",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        live.setDescription("Quiet 1-tap confirmation alerts when UPI or bank SMS payments are detected.");
        live.setShowBadge(true);
        nm.createNotificationChannel(live);

        NotificationChannel digest = new NotificationChannel(
            CHANNEL_DIGEST,
            "9 PM Catch-Up Digest",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        digest.setDescription("Daily summary reminder when detected transactions are still awaiting confirmation.");
        digest.setShowBadge(true);
        nm.createNotificationChannel(digest);
    }

    public static boolean canPostNotifications(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    private static String formatRupees(long amountPaise) {
        double rupees = amountPaise / 100.0;
        NumberFormat nf = NumberFormat.getNumberInstance(new Locale("en", "IN"));
        if (amountPaise % 100 == 0) {
            nf.setMaximumFractionDigits(0);
            nf.setMinimumFractionDigits(0);
        } else {
            nf.setMaximumFractionDigits(2);
            nf.setMinimumFractionDigits(2);
        }
        return "₹" + nf.format(rupees);
    }

    public static void showLiveCaptureNotification(Context ctx, JSONObject item) {
        if (item == null || !canPostNotifications(ctx)) return;
        ensureChannels(ctx);

        String id = item.optString("id", "");
        if (id.isEmpty()) return;

        String dir = item.optString("direction", "expense");
        long amountPaise = item.optLong("amountPaise", 0);
        String payee = item.optString("payee", "Payment");
        String accountName = item.optString("accountName", "Account");
        String categoryName = item.optString("categoryName", "Other");
        String rawText = item.optString("rawText", "");

        String amtStr = formatRupees(amountPaise);
        String title = "income".equals(dir)
            ? ("+" + amtStr + " received from " + payee + "?")
            : (amtStr + " paid to " + payee + "?");
        String sub = accountName + " · " + categoryName;

        int notifId = id.hashCode();
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

        // Content tap -> opens Munshi Catch-Up Deck
        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra(AutoCapturePlugin.EXTRA_OPEN_CATCHUP, true);
        openIntent.putExtra(AutoCapturePlugin.EXTRA_FOCUS_ID, id);
        PendingIntent contentPi = PendingIntent.getActivity(ctx, Math.abs(notifId) + 1, openIntent, flags);

        // Action 1 (far left): Ignore
        Intent ignoreIntent = new Intent(ctx, MunshiAutoCaptureReceiver.class);
        ignoreIntent.setAction(MunshiAutoCaptureReceiver.ACTION_IGNORE);
        ignoreIntent.putExtra(MunshiAutoCaptureReceiver.EXTRA_CAPTURE_ID, id);
        ignoreIntent.putExtra(MunshiAutoCaptureReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent ignorePi = PendingIntent.getBroadcast(ctx, Math.abs(notifId) + 2, ignoreIntent, flags);

        // Action 2 (middle): Edit -> opens Catch-Up Deck focused on this card
        Intent editIntent = new Intent(ctx, MainActivity.class);
        editIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        editIntent.putExtra(AutoCapturePlugin.EXTRA_OPEN_CATCHUP, true);
        editIntent.putExtra(AutoCapturePlugin.EXTRA_FOCUS_ID, id);
        PendingIntent editPi = PendingIntent.getActivity(ctx, Math.abs(notifId) + 3, editIntent, flags);

        // Action 3 (far right): Confirm ₹X
        Intent confirmIntent = new Intent(ctx, MunshiAutoCaptureReceiver.class);
        confirmIntent.setAction(MunshiAutoCaptureReceiver.ACTION_CONFIRM);
        confirmIntent.putExtra(MunshiAutoCaptureReceiver.EXTRA_CAPTURE_ID, id);
        confirmIntent.putExtra(MunshiAutoCaptureReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent confirmPi = PendingIntent.getBroadcast(ctx, Math.abs(notifId) + 4, confirmIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_LIVE)
            .setSmallIcon(R.drawable.ic_stat_munshi)
            .setContentTitle(title)
            .setContentText(sub)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(sub + (rawText.isEmpty() ? "" : "\n" + rawText)))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(contentPi)
            // Exact left-to-right order: Ignore | Edit | Confirm
            .addAction(0, "Ignore", ignorePi)
            .addAction(0, "Edit", editPi)
            .addAction(0, "Confirm " + amtStr, confirmPi);

        NotificationManagerCompat.from(ctx).notify(notifId, builder.build());
    }

    public static void cancelNotification(Context ctx, int notifId) {
        if (notifId != 0) {
            NotificationManagerCompat.from(ctx).cancel(notifId);
        }
    }

    public static void showDigestNotificationIfNeeded(Context ctx) {
        if (!MunshiAutoCaptureStore.isEnabled(ctx) || !canPostNotifications(ctx)) return;
        JSONArray queue = MunshiAutoCaptureStore.getPendingCaptures(ctx);
        int count = queue.length();
        if (count == 0) return;

        ensureChannels(ctx);
        StringBuilder summary = new StringBuilder();
        int previewLimit = Math.min(3, count);
        for (int i = 0; i < previewLimit; i++) {
            JSONObject obj = queue.optJSONObject(i);
            if (obj == null) continue;
            if (summary.length() > 0) summary.append(" · ");
            String prefix = "income".equals(obj.optString("direction")) ? "+" : "";
            summary.append(prefix)
                .append(formatRupees(obj.optLong("amountPaise", 0)))
                .append(" ")
                .append(obj.optString("payee", "Payment"));
        }
        if (count > 3) {
            summary.append(" & ").append(count - 3).append(" more");
        }

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra(AutoCapturePlugin.EXTRA_OPEN_CATCHUP, true);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            DIGEST_NOTIFICATION_ID,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = count + (count == 1 ? " transaction waiting for confirmation" : " transactions waiting for confirmation");
        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_DIGEST)
            .setSmallIcon(R.drawable.ic_stat_munshi)
            .setContentTitle(title)
            .setContentText(summary.toString())
            .setStyle(new NotificationCompat.BigTextStyle().bigText(summary.toString()))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pi);

        NotificationManagerCompat.from(ctx).notify(DIGEST_NOTIFICATION_ID, builder.build());
    }

    public static void scheduleDailyDigest(Context ctx) {
        if (!MunshiAutoCaptureStore.isEnabled(ctx)) {
            cancelDailyDigest(ctx);
            return;
        }
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        int hour = MunshiAutoCaptureStore.getDigestHour(ctx);
        int minute = MunshiAutoCaptureStore.getDigestMinute(ctx);

        Calendar target = Calendar.getInstance();
        target.set(Calendar.HOUR_OF_DAY, hour);
        target.set(Calendar.MINUTE, minute);
        target.set(Calendar.SECOND, 0);
        target.set(Calendar.MILLISECOND, 0);
        if (target.getTimeInMillis() <= System.currentTimeMillis() + 5_000L) {
            target.add(Calendar.DAY_OF_YEAR, 1);
        }

        Intent intent = new Intent(ctx, MunshiAutoCaptureReceiver.class);
        intent.setAction(MunshiAutoCaptureReceiver.ACTION_DAILY_DIGEST);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            DIGEST_ALARM_REQ_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, target.getTimeInMillis(), pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, target.getTimeInMillis(), pi);
        }
    }

    public static void cancelDailyDigest(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(ctx, MunshiAutoCaptureReceiver.class);
        intent.setAction(MunshiAutoCaptureReceiver.ACTION_DAILY_DIGEST);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            DIGEST_ALARM_REQ_CODE,
            intent,
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }
}

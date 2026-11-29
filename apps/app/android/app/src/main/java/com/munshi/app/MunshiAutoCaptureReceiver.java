package com.munshi.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class MunshiAutoCaptureReceiver extends BroadcastReceiver {
    public static final String ACTION_CONFIRM = "com.munshi.app.ACTION_CAPTURE_CONFIRM";
    public static final String ACTION_IGNORE = "com.munshi.app.ACTION_CAPTURE_IGNORE";
    public static final String ACTION_DAILY_DIGEST = "com.munshi.app.ACTION_CAPTURE_DIGEST";

    public static final String EXTRA_CAPTURE_ID = "capture_id";
    public static final String EXTRA_NOTIF_ID = "notif_id";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        if (ACTION_CONFIRM.equals(action)) {
            String captureId = intent.getStringExtra(EXTRA_CAPTURE_ID);
            int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, 0);
            MunshiAutoCaptureStore.confirmCaptureById(context, captureId);
            MunshiNotificationHelper.cancelNotification(context, notifId);
        } else if (ACTION_IGNORE.equals(action)) {
            String captureId = intent.getStringExtra(EXTRA_CAPTURE_ID);
            int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, 0);
            MunshiAutoCaptureStore.discardCaptureById(context, captureId);
            MunshiNotificationHelper.cancelNotification(context, notifId);
        } else if (ACTION_DAILY_DIGEST.equals(action)) {
            MunshiNotificationHelper.showDigestNotificationIfNeeded(context);
            MunshiNotificationHelper.scheduleDailyDigest(context);
        }
    }
}

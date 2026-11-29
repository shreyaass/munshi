package com.munshi.app;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

/**
 * Opt-in notification listener strictly scoped to payment apps and SMS/Messages.
 * Ignores personal chats, OTPs, and promo notifications. Runs 100% locally on-device.
 */
public class MunshiNotificationListener extends NotificationListenerService {
    private static final Set<String> UPI_PAYMENT_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // GPay
        "com.phonepe.app",
        "net.one97.paytm",
        "in.org.npci.upiapp", // BHIM
        "com.dreamplug.androidapp", // CRED
        "in.amazon.mShop.android.shopping", // Amazon Pay
        "com.freecharge.android",
        "com.mobikwik_new",
        "com.samsung.android.spay", // Samsung Wallet
        "com.csam.icici.bank.imobile",
        "com.snapwork.hdfc",
        "com.msf.kbank.mobile", // Kotak
        "com.axis.mobile",
        "com.sbi.lotusintouch", // YONO SBI
        "com.ippb.mobilebanking"
    ));

    private static final Set<String> SMS_MESSAGES_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.messaging",
        "com.android.mms",
        "com.samsung.android.messaging",
        "com.oneplus.mms",
        "com.miui.mms",
        "com.sonyericsson.conversations",
        "com.microsoft.android.smsorganizer"
    ));

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        if (!MunshiAutoCaptureStore.isEnabled(this)) return;

        String pkg = sbn.getPackageName();
        if (pkg == null || getPackageName().equals(pkg)) return;

        Notification notif = sbn.getNotification();
        if (notif == null) return;
        if ((notif.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        boolean isUpiApp = UPI_PAYMENT_PACKAGES.contains(pkg);
        boolean isSmsApp = SMS_MESSAGES_PACKAGES.contains(pkg) || pkg.contains("messaging") || pkg.contains(".sms") || pkg.contains("bank");
        if (!isUpiApp && !isSmsApp) return;

        Bundle extras = notif.extras;
        if (extras == null) return;

        String title = charSeqToString(extras.getCharSequence(Notification.EXTRA_TITLE));
        String text = charSeqToString(extras.getCharSequence(Notification.EXTRA_TEXT));
        String bigText = charSeqToString(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
        String subText = charSeqToString(extras.getCharSequence(Notification.EXTRA_SUB_TEXT));

        StringBuilder combined = new StringBuilder();
        if (!title.isEmpty()) combined.append(title).append("\n");
        if (!bigText.isEmpty()) combined.append(bigText);
        else if (!text.isEmpty()) combined.append(text);
        if (!subText.isEmpty()) combined.append("\n").append(subText);

        String sourceLabel = labelForPackage(pkg, title);
        JSONObject item = MunshiAutoCaptureStore.tryRecordNotification(
            this,
            pkg,
            sourceLabel,
            combined.toString(),
            isUpiApp
        );

        if (item == null) return;

        boolean merged = item.optBoolean("_merged", false);
        MunshiNotificationHelper.scheduleDailyDigest(this);

        if (!merged && MunshiAutoCaptureStore.MODE_LIVE_AND_DIGEST.equals(MunshiAutoCaptureStore.getMode(this))) {
            MunshiNotificationHelper.showLiveCaptureNotification(this, item);
        }
        AutoCapturePlugin.notifyChanged();
    }

    private static String charSeqToString(CharSequence cs) {
        return cs == null ? "" : cs.toString().trim();
    }

    private static String labelForPackage(String pkg, String title) {
        if ("com.google.android.apps.nbu.paisa.user".equals(pkg)) return "GPay · UPI";
        if ("com.phonepe.app".equals(pkg)) return "PhonePe · UPI";
        if ("net.one97.paytm".equals(pkg)) return "Paytm · UPI";
        if ("in.org.npci.upiapp".equals(pkg)) return "BHIM · UPI";
        if ("com.dreamplug.androidapp".equals(pkg)) return "CRED";
        if (SMS_MESSAGES_PACKAGES.contains(pkg)) {
            return (title != null && !title.isEmpty()) ? (title + " · SMS") : "Bank SMS";
        }
        return (title != null && !title.isEmpty()) ? title : "Payment Alert";
    }
}

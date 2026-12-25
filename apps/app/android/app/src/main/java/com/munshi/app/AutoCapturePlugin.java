package com.munshi.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "AutoCapture",
    permissions = {
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class AutoCapturePlugin extends Plugin {
    public static final String EXTRA_OPEN_CATCHUP = "munshi_open_catchup";
    public static final String EXTRA_FOCUS_ID = "munshi_focus_id";

    private static AutoCapturePlugin activeInstance;
    private static boolean pendingOpenCatchUp = false;
    private static String pendingFocusId = "";
    private static String pendingConnectUri = "";

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void notifyChanged() {
        if (activeInstance != null) {
            activeInstance.notifyListeners("pendingCapturesChanged", new JSObject(), true);
        }
    }

    public static void processIntent(Context ctx, Intent intent) {
        if (intent == null) return;
        if (intent.getBooleanExtra(EXTRA_OPEN_CATCHUP, false)) {
            pendingOpenCatchUp = true;
            String fid = intent.getStringExtra(EXTRA_FOCUS_ID);
            pendingFocusId = fid != null ? fid : "";
            intent.removeExtra(EXTRA_OPEN_CATCHUP);
            intent.removeExtra(EXTRA_FOCUS_ID);
            if (activeInstance != null) {
                JSObject payload = new JSObject();
                payload.put("openCatchUp", true);
                payload.put("focusId", pendingFocusId);
                activeInstance.notifyListeners("openCatchUpRequested", payload, true);
            }
        }

        // Play-Protect-safe 1-Tap Connect Deep Link: munshi://connect?d=...&t=...
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && data != null
            && "munshi".equals(data.getScheme()) && "connect".equals(data.getHost())) {
            pendingConnectUri = data.toString();
            if (activeInstance != null) {
                JSObject payload = new JSObject();
                payload.put("uri", pendingConnectUri);
                activeInstance.notifyListeners("connectRequested", payload, true);
            }
            return;
        }

        // Play-Protect-safe Automation Deep Link: munshi://log?queue=1&text=...&source=...
        if (ctx != null && Intent.ACTION_VIEW.equals(intent.getAction()) && data != null
            && "munshi".equals(data.getScheme()) && "log".equals(data.getHost())) {
            String queueFlag = data.getQueryParameter("queue");
            boolean shouldQueue = "1".equals(queueFlag) || "true".equalsIgnoreCase(queueFlag);
            if (!shouldQueue) return;

            String text = data.getQueryParameter("text");
            if (text == null || text.trim().isEmpty()) text = data.getQueryParameter("msg");
            if (text == null || text.trim().isEmpty()) text = data.getQueryParameter("sms");
            if (text == null || text.trim().isEmpty()) return;

            String source = data.getQueryParameter("source");
            String sourceLabel = (source != null && !source.trim().isEmpty()) ? source.trim() : "Routine / SMS";

            // Honor user's queue even if toggle wasn't manually flipped yet by auto-enabling automation
            if (!MunshiAutoCaptureStore.isEnabled(ctx)) {
                MunshiAutoCaptureStore.setPreferences(
                    ctx,
                    true,
                    MunshiAutoCaptureStore.getMode(ctx),
                    MunshiAutoCaptureStore.getDigestHour(ctx),
                    MunshiAutoCaptureStore.getDigestMinute(ctx)
                );
            }

            JSONObject item = MunshiAutoCaptureStore.tryRecordNotification(
                ctx,
                "com.munshi.automation",
                sourceLabel,
                text.trim(),
                false
            );
            if (item != null) {
                boolean merged = item.optBoolean("_merged", false);
                MunshiNotificationHelper.scheduleDailyDigest(ctx);
                if (!merged && MunshiAutoCaptureStore.MODE_LIVE_AND_DIGEST.equals(MunshiAutoCaptureStore.getMode(ctx))) {
                    MunshiNotificationHelper.showLiveCaptureNotification(ctx, item);
                }
                notifyChanged();
            }
        }
    }

    public static boolean isNotificationListenerEnabled(Context ctx) {
        return false;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        JSONArray queue = MunshiAutoCaptureStore.getPendingCaptures(ctx);
        JSObject out = new JSObject();
        out.put("supported", true);
        out.put("automationReady", true);
        out.put("listenerEnabled", false);
        out.put("notificationsGranted", MunshiNotificationHelper.canPostNotifications(ctx));
        out.put("enabled", MunshiAutoCaptureStore.isEnabled(ctx));
        out.put("mode", MunshiAutoCaptureStore.getMode(ctx));
        out.put("digestHour", MunshiAutoCaptureStore.getDigestHour(ctx));
        out.put("digestMinute", MunshiAutoCaptureStore.getDigestMinute(ctx));
        out.put("pendingCount", queue.length());
        call.resolve(out);
    }

    @PluginMethod
    public void getPendingCaptures(PluginCall call) {
        JSObject out = new JSObject();
        out.put("items", MunshiAutoCaptureStore.getPendingCaptures(getContext()));
        call.resolve(out);
    }

    @PluginMethod
    public void resolvePendingCapture(PluginCall call) {
        String id = call.getString("id", "");
        String action = call.getString("action", "discard");
        if (id != null && !id.isEmpty()) {
            MunshiAutoCaptureStore.discardCaptureById(getContext(), id);
            MunshiNotificationHelper.cancelNotification(getContext(), id.hashCode());
        }
        JSObject out = new JSObject();
        out.put("resolvedAction", action);
        call.resolve(out);
    }

    @PluginMethod
    public void clearPendingCaptures(PluginCall call) {
        JSONArray current = MunshiAutoCaptureStore.getPendingCaptures(getContext());
        for (int i = 0; i < current.length(); i++) {
            String id = current.optJSONObject(i) != null ? current.optJSONObject(i).optString("id", "") : "";
            if (!id.isEmpty()) MunshiNotificationHelper.cancelNotification(getContext(), id.hashCode());
        }
        MunshiAutoCaptureStore.savePendingCaptures(getContext(), new JSONArray());
        notifyChanged();
        call.resolve();
    }

    @PluginMethod
    public void consumeLaunchTarget(PluginCall call) {
        JSObject out = new JSObject();
        out.put("openCatchUp", pendingOpenCatchUp);
        out.put("focusId", pendingFocusId);
        pendingOpenCatchUp = false;
        pendingFocusId = "";
        call.resolve(out);
    }

    @PluginMethod
    public void consumeConnectTarget(PluginCall call) {
        JSObject out = new JSObject();
        out.put("uri", pendingConnectUri);
        pendingConnectUri = "";
        call.resolve(out);
    }

    @PluginMethod
    public void setPreferences(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        String mode = call.getString("mode", MunshiAutoCaptureStore.MODE_LIVE_AND_DIGEST);
        int hour = call.getInt("digestHour", 21);
        int minute = call.getInt("digestMinute", 0);

        MunshiAutoCaptureStore.setPreferences(getContext(), enabled, mode, hour, minute);
        if (enabled) {
            MunshiNotificationHelper.ensureChannels(getContext());
            MunshiNotificationHelper.scheduleDailyDigest(getContext());
        } else {
            MunshiNotificationHelper.cancelDailyDigest(getContext());
        }
        getStatus(call);
    }

    @PluginMethod
    public void openInChrome(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            call.reject("URL is required");
            return;
        }
        String cleanUrl = url.trim();
        Context ctx = getContext();
        try {
            Intent chromeIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl));
            chromeIntent.setPackage("com.android.chrome");
            chromeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(chromeIntent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve();
            } catch (Exception err) {
                call.reject("Could not open browser");
            }
        }
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open Notification Access settings.");
        }
    }

    @PluginMethod
    public void openAppInfoSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open App Info settings.");
        }
    }

    @PluginMethod
    public void requestPostNotificationsPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject out = new JSObject();
            out.put("granted", MunshiNotificationHelper.canPostNotifications(getContext()));
            call.resolve(out);
            return;
        }
        requestPermissionForAlias("notifications", call, "onNotificationPermResult");
    }

    @PermissionCallback
    private void onNotificationPermResult(PluginCall call) {
        JSObject out = new JSObject();
        out.put("granted", MunshiNotificationHelper.canPostNotifications(getContext()));
        call.resolve(out);
    }
}

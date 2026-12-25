package com.munshi.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {
    private static ShareReceiverPlugin activeInstance;
    private static JSObject pendingShare = null;

    @Override
    public void load() {
        activeInstance = this;
    }

    @PluginMethod
    public void getPendingShare(PluginCall call) {
        if (pendingShare != null) {
            call.resolve(pendingShare);
        } else {
            call.resolve(new JSObject());
        }
    }

    @PluginMethod
    public void clearPendingShare(PluginCall call) {
        pendingShare = null;
        call.resolve();
    }

    @PluginMethod
    public void pickAndScanImage(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.setType("image/*");
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(call, intent, "onImagePicked");
    }

    @ActivityCallback
    private void onImagePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        Uri imageUri = result.getData().getData();
        if (imageUri == null) {
            call.reject("Could not read selected image.");
            return;
        }
        try {
            InputImage image = InputImage.fromFilePath(getContext(), imageUri);
            TextRecognizer recognizer =
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            recognizer.process(image)
                .addOnSuccessListener(visionText -> {
                    JSObject payload = new JSObject();
                    payload.put("text", visionText.getText() != null ? visionText.getText() : "");
                    call.resolve(payload);
                })
                .addOnFailureListener(e -> call.reject("Failed to recognize text from screenshot."));
        } catch (Exception e) {
            call.reject("Failed to open screenshot image.");
        }
    }

    @SuppressWarnings("deprecation")
    private static Uri extractImageUri(Intent intent) {
        Uri uri;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
        } else {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (uri == null) {
            ClipData clip = intent.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                uri = clip.getItemAt(0).getUri();
            }
        }
        return uri;
    }

    private static void dispatchResult(JSObject payload) {
        pendingShare = payload;
        if (activeInstance != null) {
            activeInstance.notifyListeners("receiptShared", payload, true);
        }
    }

    public static void processIntent(Context context, Intent intent) {
        if (intent == null) {
            return;
        }

        // Play-Protect-safe Automation Deep Link: munshi://log?text=... (direct Add pre-fill when queue != 1)
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && data != null
            && "munshi".equals(data.getScheme()) && "log".equals(data.getHost())) {
            String queueFlag = data.getQueryParameter("queue");
            boolean shouldQueue = "1".equals(queueFlag) || "true".equalsIgnoreCase(queueFlag);
            if (!shouldQueue) {
                String text = data.getQueryParameter("text");
                if (text == null || text.trim().isEmpty()) text = data.getQueryParameter("msg");
                if (text == null || text.trim().isEmpty()) text = data.getQueryParameter("sms");
                if (text != null && !text.trim().isEmpty()) {
                    JSObject payload = new JSObject();
                    payload.put("text", text.trim());
                    payload.put("source", "text");
                    dispatchResult(payload);
                }
            }
            return;
        }

        if (!Intent.ACTION_SEND.equals(intent.getAction())) {
            return;
        }

        String mimeType = intent.getType();
        if (mimeType == null) {
            return;
        }

        if ("text/plain".equals(mimeType)) {
            String text = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (text != null && !text.trim().isEmpty()) {
                JSObject payload = new JSObject();
                payload.put("text", text);
                payload.put("source", "text");
                dispatchResult(payload);
            }
            return;
        }

        if (mimeType.startsWith("image/")) {
            Uri imageUri = extractImageUri(intent);
            if (imageUri == null) {
                JSObject err = new JSObject();
                err.put("error", "Could not access shared receipt image.");
                err.put("source", "image");
                dispatchResult(err);
                return;
            }

            try {
                InputImage image = InputImage.fromFilePath(context, imageUri);
                TextRecognizer recognizer =
                    TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                recognizer.process(image)
                    .addOnSuccessListener(visionText -> {
                        String text = visionText.getText();
                        JSObject payload = new JSObject();
                        payload.put("text", text != null ? text : "");
                        payload.put("source", "image");
                        dispatchResult(payload);
                    })
                    .addOnFailureListener(e -> {
                        JSObject err = new JSObject();
                        err.put("error", "Could not read text from screenshot.");
                        err.put("source", "image");
                        dispatchResult(err);
                    });
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("error", "Failed to open shared image.");
                err.put("source", "image");
                dispatchResult(err);
            }
        }
    }
}

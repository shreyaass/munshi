package com.munshi.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import org.json.JSONArray;

@CapacitorPlugin(name = "MunshiWidget")
public class MunshiWidgetPlugin extends Plugin {
    private static MunshiWidgetPlugin activeInstance;

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void notifyEntrySaved() {
        if (activeInstance != null) {
            activeInstance.notifyListeners("widgetEntrySaved", new JSObject(), true);
        }
    }

    @PluginMethod
    public void recognizeSpeech(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(
            RecognizerIntent.EXTRA_LANGUAGE_MODEL,
            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
        );
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN");
        intent.putExtra(
            RecognizerIntent.EXTRA_PROMPT,
            "Say e.g. 'Spent 120 on chai from Kotak'"
        );
        try {
            startActivityForResult(call, intent, "onSpeechRecognized");
        } catch (Exception e) {
            call.reject("Speech recognition is not available on this device.");
        }
    }

    @ActivityCallback
    private void onSpeechRecognized(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        ArrayList<String> matches =
            result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        JSObject out = new JSObject();
        out.put("transcript", (matches != null && !matches.isEmpty()) ? matches.get(0) : "");
        call.resolve(out);
    }

    @PluginMethod
    public void updateWidgetState(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            MunshiWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );

        SharedPreferences.Editor ed = prefs.edit();
        ed.putString("theme", call.getString("theme", "dark"));
        ed.putLong("limit_left_paise", Math.round(call.getDouble("limitLeftPaise", 0.0)));
        ed.putLong("limit_total_paise", Math.round(call.getDouble("limitTotalPaise", 0.0)));
        ed.putLong("safe_daily_paise", Math.round(call.getDouble("safeDailyPaise", 0.0)));
        ed.putLong("spent_today_paise", Math.round(call.getDouble("spentTodayPaise", 0.0)));
        ed.putInt("days_left", call.getInt("daysLeft", 1));
        ed.putInt("percent_used", call.getInt("percentUsed", 0));
        ed.putBoolean("has_limit", Boolean.TRUE.equals(call.getBoolean("hasLimit", false)));

        String categoriesJson = call.getString("categoriesJson");
        if (categoriesJson != null) ed.putString("categories_json", categoriesJson);

        String accountsJson = call.getString("accountsJson");
        if (accountsJson != null) ed.putString("accounts_json", accountsJson);

        String goalsJson = call.getString("goalsJson");
        if (goalsJson != null) ed.putString("goals_json", goalsJson);

        ed.apply();
        MunshiWidgetProvider.updateAllWidgets(getContext());
        call.resolve();
    }

    @PluginMethod
    public void consumePendingEntries(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            MunshiWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String raw = prefs.getString("pending_widget_entries", "[]");
        prefs.edit().putString("pending_widget_entries", "[]").apply();

        JSObject out = new JSObject();
        try {
            out.put("entries", new JSONArray(raw));
        } catch (Exception e) {
            out.put("entries", new JSONArray());
        }
        call.resolve(out);
    }
}

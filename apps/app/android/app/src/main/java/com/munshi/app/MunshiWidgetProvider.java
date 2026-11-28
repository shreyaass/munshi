package com.munshi.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.NumberFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class MunshiWidgetProvider extends AppWidgetProvider {
    public static final String PREFS_NAME = "munshi_widget_prefs";
    public static final String ACTION_GOAL_NEXT = "com.munshi.app.ACTION_GOAL_NEXT";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_GOAL_NEXT.equals(intent.getAction())) {
            int widgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            if (widgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.munshi_widget);
                rv.showNext(R.id.widget_goals_stack);
                AppWidgetManager.getInstance(context).partiallyUpdateAppWidget(widgetId, rv);
            }
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidget(context, appWidgetManager, appWidgetId);
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, MunshiWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_goals_stack);
            for (int id : ids) {
                updateWidget(context, manager, id);
            }
        }
    }

    private static String formatINR(long paise) {
        long rupees = Math.round(paise / 100.0);
        NumberFormat nf = NumberFormat.getNumberInstance(new Locale("en", "IN"));
        return "₹" + nf.format(Math.abs(rupees));
    }

    private static String formatCompactINR(long paise) {
        double rupees = Math.abs(paise) / 100.0;
        if (rupees >= 100000.0) {
            return String.format(Locale.US, "₹%.1fL", rupees / 100000.0).replace(".0L", "L");
        }
        if (rupees >= 1000.0) {
            return String.format(Locale.US, "₹%.1fk", rupees / 1000.0).replace(".0k", "k");
        }
        return "₹" + Math.round(rupees);
    }

    private static PendingIntent makeQuickAddPendingIntent(
        Context context,
        int requestCode,
        String direction,
        boolean openScan,
        boolean openVoice
    ) {
        Intent intent = new Intent(context, QuickAddActivity.class);
        intent.setAction("com.munshi.app.QUICK_ADD_" + requestCode);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(QuickAddActivity.EXTRA_DIRECTION, direction);
        intent.putExtra(QuickAddActivity.EXTRA_OPEN_SCAN, openScan);
        intent.putExtra(QuickAddActivity.EXTRA_OPEN_VOICE, openVoice);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent makeOpenAppPendingIntent(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            900,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void updateWidget(Context context, AppWidgetManager manager, int widgetId) {
        Bundle options = manager.getAppWidgetOptions(widgetId);
        int minWidth = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 260) : 260;
        int minHeight = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 180) : 180;

        boolean isCompactGrid = minWidth > 0 && minWidth < 215;
        boolean showGoalsStack = !isCompactGrid && (minHeight == 0 || minHeight >= 168);

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean isDark = !"light".equals(prefs.getString("theme", "dark"));

        long limitLeftPaise = prefs.getLong("limit_left_paise", 0);
        long limitTotalPaise = prefs.getLong("limit_total_paise", 0);
        long safeDailyPaise = prefs.getLong("safe_daily_paise", 0);
        long spentTodayPaise = prefs.getLong("spent_today_paise", 0);
        int daysLeft = prefs.getInt("days_left", 1);
        int percentUsed = prefs.getInt("percent_used", 0);
        boolean hasLimit = prefs.getBoolean("has_limit", false) && limitTotalPaise > 0;
        boolean isOver = hasLimit && (limitLeftPaise < 0 || percentUsed >= 100);

        int textColor = Color.parseColor(isDark ? "#E9E6DF" : "#14171B");
        int mutedColor = Color.parseColor(isDark ? "#9AA1AB" : "#5F6670");
        int accentColor = Color.parseColor(isDark ? "#C8A45C" : "#A95F32");
        int onAccentColor = Color.parseColor(isDark ? "#0D0F12" : "#FFFFFF");
        int incomeColor = Color.parseColor(isDark ? "#6FB38F" : "#2F7A57");
        int thresholdColor = MunshiWidgetBitmapHelper.getThresholdColor(percentUsed, isOver, isDark);

        int bgRes = isDark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int pillRes = isDark ? R.drawable.widget_pill_dark : R.drawable.widget_pill_light;
        int btnRes = isDark ? R.drawable.widget_btn_dark : R.drawable.widget_btn_light;

        if (isCompactGrid) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.munshi_widget_compact);
            views.setInt(R.id.compact_root, "setBackgroundResource", bgRes);
            views.setImageViewBitmap(
                R.id.compact_ring_img,
                MunshiWidgetBitmapHelper.renderCompactRing(hasLimit ? percentUsed : 0, isOver, isDark)
            );

            if (hasLimit) {
                views.setTextViewText(R.id.compact_left_val, formatCompactINR(limitLeftPaise));
                views.setTextColor(R.id.compact_left_val, percentUsed >= 75 || isOver ? thresholdColor : textColor);
                views.setTextViewText(R.id.compact_left_lbl, isOver ? "over" : "left");
                views.setTextColor(R.id.compact_left_lbl, isOver ? thresholdColor : mutedColor);
                views.setTextViewText(
                    R.id.compact_safe_text,
                    (isOver ? "Limit " : formatCompactINR(safeDailyPaise) + "/d · ") + percentUsed + "%"
                );
                views.setTextColor(R.id.compact_safe_text, thresholdColor);
            } else {
                views.setTextViewText(R.id.compact_left_val, "Munshi");
                views.setTextColor(R.id.compact_left_val, textColor);
                views.setTextViewText(R.id.compact_left_lbl, "ready");
                views.setTextColor(R.id.compact_left_lbl, mutedColor);
                views.setTextViewText(R.id.compact_safe_text, "Today " + formatCompactINR(spentTodayPaise));
                views.setTextColor(R.id.compact_safe_text, accentColor);
            }

            views.setInt(R.id.compact_btn_expense, "setBackgroundResource", btnRes);
            views.setInt(R.id.compact_icon_expense, "setColorFilter", onAccentColor);
            views.setInt(R.id.compact_btn_income, "setBackgroundResource", pillRes);
            views.setInt(R.id.compact_icon_income, "setColorFilter", incomeColor);
            views.setInt(R.id.compact_btn_voice, "setBackgroundResource", pillRes);
            views.setInt(R.id.compact_icon_voice, "setColorFilter", accentColor);
            views.setInt(R.id.compact_btn_scan, "setBackgroundResource", pillRes);
            views.setInt(R.id.compact_icon_scan, "setColorFilter", accentColor);

            views.setOnClickPendingIntent(R.id.compact_ring_panel, makeOpenAppPendingIntent(context));
            views.setOnClickPendingIntent(R.id.compact_btn_expense, makeQuickAddPendingIntent(context, 301, "expense", false, false));
            views.setOnClickPendingIntent(R.id.compact_btn_income, makeQuickAddPendingIntent(context, 302, "income", false, false));
            views.setOnClickPendingIntent(R.id.compact_btn_voice, makeQuickAddPendingIntent(context, 303, "expense", false, true));
            views.setOnClickPendingIntent(R.id.compact_btn_scan, makeQuickAddPendingIntent(context, 304, "expense", true, false));

            manager.updateAppWidget(widgetId, views);
            return;
        }

        // Wide 4x2 / 4x3 layout
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.munshi_widget);
        views.setInt(R.id.widget_root, "setBackgroundResource", bgRes);
        views.setInt(R.id.widget_logo_badge, "setBackgroundResource", btnRes);
        views.setTextColor(R.id.widget_logo_badge, onAccentColor);

        views.setTextColor(R.id.widget_limit_left, hasLimit && (percentUsed >= 75 || isOver) ? thresholdColor : textColor);
        views.setTextColor(R.id.widget_safe_daily, mutedColor);
        views.setInt(R.id.widget_today_badge, "setBackgroundResource", pillRes);
        views.setTextColor(R.id.widget_today_badge, textColor);
        views.setTextColor(R.id.widget_threshold_tag, hasLimit ? thresholdColor : accentColor);

        views.setInt(R.id.widget_btn_expense, "setBackgroundResource", btnRes);
        views.setTextColor(R.id.widget_btn_expense, onAccentColor);
        views.setInt(R.id.widget_btn_income, "setBackgroundResource", pillRes);
        views.setTextColor(R.id.widget_btn_income, incomeColor);
        views.setInt(R.id.widget_btn_scan, "setBackgroundResource", pillRes);
        views.setInt(R.id.widget_icon_scan, "setColorFilter", accentColor);
        views.setTextColor(R.id.widget_label_scan, accentColor);
        views.setInt(R.id.widget_btn_voice, "setBackgroundResource", pillRes);
        views.setInt(R.id.widget_icon_voice, "setColorFilter", accentColor);

        views.setTextColor(R.id.widget_bank_footer, mutedColor);
        views.setTextColor(R.id.widget_open_app, accentColor);
        views.setTextColor(R.id.widget_goals_header, mutedColor);
        views.setTextColor(R.id.widget_goal_next, accentColor);

        views.setImageViewBitmap(
            R.id.widget_equalizer_bar,
            MunshiWidgetBitmapHelper.renderEqualizerBar(hasLimit ? percentUsed : 0, isOver, isDark)
        );

        if (hasLimit) {
            if (isOver) {
                views.setTextViewText(R.id.widget_limit_left, "Over " + formatINR(limitLeftPaise));
                views.setTextViewText(R.id.widget_threshold_tag, "Over limit · " + percentUsed + "%");
            } else {
                views.setTextViewText(R.id.widget_limit_left, formatINR(limitLeftPaise) + " left");
                String label = percentUsed >= 90 ? "Critical" : percentUsed >= 75 ? "Near limit" : "On track";
                views.setTextViewText(R.id.widget_threshold_tag, label + " · " + percentUsed + "%");
            }
            views.setTextViewText(
                R.id.widget_safe_daily,
                (isOver ? "₹0/d safe" : formatINR(safeDailyPaise) + "/d safe") + " · " + Math.max(1, daysLeft) + "d left"
            );
        } else {
            views.setTextViewText(R.id.widget_limit_left, "Munshi Quick Log");
            views.setTextViewText(R.id.widget_safe_daily, "Tap any button to log in seconds");
            views.setTextViewText(R.id.widget_threshold_tag, "No limit set");
        }
        views.setTextViewText(R.id.widget_today_badge, "Today " + formatINR(spentTodayPaise));

        // 4x3 Goals Stack Visibility + RemoteViewsService Adapter
        int goalCount = 0;
        try {
            goalCount = new JSONArray(prefs.getString("goals_json", "[]")).length();
        } catch (Exception ignored) {}

        if (showGoalsStack) {
            views.setViewVisibility(R.id.widget_goals_section, View.VISIBLE);
            if (goalCount > 0) {
                views.setViewVisibility(R.id.widget_goals_stack, View.VISIBLE);
                views.setViewVisibility(R.id.widget_goals_empty, View.GONE);
                Intent svcIntent = new Intent(context, MunshiGoalsService.class);
                svcIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
                svcIntent.setData(Uri.parse(svcIntent.toUri(Intent.URI_INTENT_SCHEME)));
                views.setRemoteAdapter(R.id.widget_goals_stack, svcIntent);

                Intent openGoalsTemplate = new Intent(context, MainActivity.class);
                openGoalsTemplate.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent templatePi = PendingIntent.getActivity(
                    context,
                    910,
                    openGoalsTemplate,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                views.setPendingIntentTemplate(R.id.widget_goals_stack, templatePi);

                Intent nextIntent = new Intent(context, MunshiWidgetProvider.class);
                nextIntent.setAction(ACTION_GOAL_NEXT);
                nextIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
                PendingIntent nextPi = PendingIntent.getBroadcast(
                    context,
                    700 + widgetId,
                    nextIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                views.setOnClickPendingIntent(R.id.widget_goal_next, nextPi);
                views.setViewVisibility(R.id.widget_goal_next, goalCount > 1 ? View.VISIBLE : View.GONE);
            } else {
                views.setViewVisibility(R.id.widget_goals_stack, View.GONE);
                views.setViewVisibility(R.id.widget_goals_empty, View.VISIBLE);
                views.setInt(R.id.widget_goals_empty, "setBackgroundResource", pillRes);
                views.setTextColor(R.id.widget_goals_empty, mutedColor);
                views.setOnClickPendingIntent(R.id.widget_goals_empty, makeOpenAppPendingIntent(context));
                views.setViewVisibility(R.id.widget_goal_next, View.GONE);
            }
        } else {
            views.setViewVisibility(R.id.widget_goals_section, View.GONE);
        }

        // Account footer
        String defaultBankName = "Tap to select bank";
        try {
            JSONArray accs = new JSONArray(prefs.getString("accounts_json", "[]"));
            if (accs.length() > 0) {
                JSONObject first = accs.optJSONObject(0);
                if (first != null) {
                    defaultBankName = first.optString("name", "Account");
                }
            }
        } catch (Exception ignored) {}
        views.setTextViewText(R.id.widget_bank_footer, "Bank: " + defaultBankName);

        // Primary action click intents
        views.setOnClickPendingIntent(R.id.widget_btn_expense, makeQuickAddPendingIntent(context, 101, "expense", false, false));
        views.setOnClickPendingIntent(R.id.widget_btn_income, makeQuickAddPendingIntent(context, 102, "income", false, false));
        views.setOnClickPendingIntent(R.id.widget_btn_scan, makeQuickAddPendingIntent(context, 103, "expense", true, false));
        views.setOnClickPendingIntent(R.id.widget_btn_voice, makeQuickAddPendingIntent(context, 104, "expense", false, true));
        views.setOnClickPendingIntent(R.id.widget_open_app, makeOpenAppPendingIntent(context));
        views.setOnClickPendingIntent(R.id.widget_logo_badge, makeOpenAppPendingIntent(context));

        manager.updateAppWidget(widgetId, views);
    }
}

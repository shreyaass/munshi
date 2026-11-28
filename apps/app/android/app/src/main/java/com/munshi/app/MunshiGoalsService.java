package com.munshi.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Feeds the 4x3 widget's scrollable StackView with Munshi Goals cards, complete with
 * theme-matched monochrome vector icons and dual-layer undulating FluidWaterLayer waves.
 */
public class MunshiGoalsService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new GoalsRemoteViewsFactory(getApplicationContext());
    }

    private static final class GoalsRemoteViewsFactory implements RemoteViewsFactory {
        private final Context context;
        private final List<JSONObject> items = new ArrayList<>();
        private boolean isDark = true;

        GoalsRemoteViewsFactory(Context context) {
            this.context = context;
        }

        @Override
        public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            SharedPreferences prefs = context.getSharedPreferences(
                MunshiWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            isDark = !"light".equals(prefs.getString("theme", "dark"));
            items.clear();
            try {
                JSONArray arr = new JSONArray(prefs.getString("goals_json", "[]"));
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null) items.add(obj);
                }
            } catch (Exception ignored) {}
        }

        @Override
        public void onDestroy() {
            items.clear();
        }

        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.munshi_widget_goal_item);
            if (position < 0 || position >= items.size()) return rv;

            JSONObject g = items.get(position);
            String name = g.optString("name", "Savings Goal");
            String iconName = g.optString("iconName", "flag");
            long savedPaise = g.optLong("savedPaise", 0L);
            long targetPaise = g.optLong("targetPaise", 0L);
            int percent = g.optInt("percent", 0);
            int priority = g.optInt("priority", position + 1);

            int textColor = Color.parseColor(isDark ? "#E9E6DF" : "#14171B");
            int mutedColor = Color.parseColor(isDark ? "#9AA1AB" : "#5F6670");
            int accentColor = Color.parseColor(isDark ? "#C8A45C" : "#A95F32");
            int cardBg = isDark ? R.drawable.widget_goal_card_dark : R.drawable.widget_goal_card_light;
            int iconFrameBg = isDark ? R.drawable.widget_pill_dark : R.drawable.widget_pill_light;

            rv.setInt(R.id.goal_card_root, "setBackgroundResource", cardBg);
            rv.setInt(R.id.goal_icon_frame, "setBackgroundResource", iconFrameBg);
            rv.setImageViewBitmap(
                R.id.goal_wave_img,
                MunshiWidgetBitmapHelper.renderGoalWaveBitmap(percent, isDark)
            );

            rv.setImageViewResource(R.id.goal_icon_img, mapGoalDrawable(iconName));
            rv.setInt(R.id.goal_icon_img, "setColorFilter", accentColor);

            rv.setTextViewText(R.id.goal_title, name);
            rv.setTextColor(R.id.goal_title, textColor);

            rv.setTextViewText(
                R.id.goal_subtitle,
                formatINR(savedPaise) + " / " + formatINR(targetPaise)
            );
            rv.setTextColor(R.id.goal_subtitle, mutedColor);

            rv.setTextViewText(R.id.goal_priority, "#" + priority);
            rv.setTextColor(R.id.goal_priority, mutedColor);

            rv.setTextViewText(R.id.goal_percent, percent + "%");
            rv.setTextColor(R.id.goal_percent, textColor);

            Intent fillIntent = new Intent();
            fillIntent.putExtra("goal_id", g.optString("id", ""));
            rv.setOnClickFillInIntent(R.id.goal_card_root, fillIntent);
            return rv;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return false;
        }

        private static int mapGoalDrawable(String iconName) {
            if (iconName == null) return R.drawable.ic_goal_flag;
            switch (iconName) {
                case "shield":
                    return R.drawable.ic_goal_shield;
                case "flight":
                case "beach_access":
                    return R.drawable.ic_goal_flight;
                case "laptop":
                    return R.drawable.ic_goal_laptop;
                case "home":
                    return R.drawable.ic_goal_home;
                case "smartphone":
                case "watch":
                    return R.drawable.ic_goal_smartphone;
                case "directions_car":
                    return R.drawable.ic_goal_car;
                case "two_wheeler":
                    return R.drawable.ic_goal_bike;
                case "savings":
                case "diamond":
                    return R.drawable.ic_goal_savings;
                default:
                    return R.drawable.ic_goal_flag;
            }
        }

        private static String formatINR(long paise) {
            long rupees = Math.round(paise / 100.0);
            NumberFormat nf = NumberFormat.getNumberInstance(new Locale("en", "IN"));
            return "₹" + nf.format(Math.abs(rupees));
        }
    }
}

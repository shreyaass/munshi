package com.munshi.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;

/**
 * Generates crisp anti-aliased Canvas Bitmaps for Android AppWidget RemoteViews:
 * - 24-segment threshold-colored equalizer limit bar
 * - 2x2 Option A circular arc gauge
 * - Dual-layer undulating FluidWaterLayer goal background
 */
public final class MunshiWidgetBitmapHelper {
    private MunshiWidgetBitmapHelper() {}

    public static int getThresholdColor(int percentUsed, boolean isOver, boolean isDark) {
        if (isOver || percentUsed >= 90) {
            return Color.parseColor(isDark ? "#EF4444" : "#DC2626");
        }
        if (percentUsed >= 75) {
            return Color.parseColor(isDark ? "#F59E0B" : "#D97706");
        }
        return Color.parseColor(isDark ? "#10B981" : "#059669");
    }

    private static int getSegmentColor(int index, int total, int percentUsed, boolean isOver) {
        if (isOver) return Color.parseColor("#DC2626");
        float ratio = index / Math.max(1f, total - 1f);
        if (percentUsed <= 50) return Color.parseColor("#10B981");
        if (percentUsed <= 75) {
            if (ratio <= 0.45f) return Color.parseColor("#10B981");
            if (ratio <= 0.60f) return Color.parseColor("#84CC16");
            return Color.parseColor("#EAB308");
        }
        if (percentUsed <= 90) {
            if (ratio <= 0.40f) return Color.parseColor("#10B981");
            if (ratio <= 0.60f) return Color.parseColor("#EAB308");
            if (ratio <= 0.78f) return Color.parseColor("#F59E0B");
            return Color.parseColor("#F97316");
        }
        if (ratio <= 0.35f) return Color.parseColor("#10B981");
        if (ratio <= 0.55f) return Color.parseColor("#EAB308");
        if (ratio <= 0.72f) return Color.parseColor("#F97316");
        if (ratio <= 0.88f) return Color.parseColor("#EF4444");
        return Color.parseColor("#DC2626");
    }

    public static Bitmap renderEqualizerBar(int percentUsed, boolean isOver, boolean isDark) {
        int width = 720;
        int height = 34;
        Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);

        int segments = 24;
        int safePct = Math.max(0, percentUsed);
        int filled = isOver
            ? segments
            : Math.min(segments, Math.max(safePct > 0 ? 1 : 0, Math.round((safePct / 100f) * segments)));

        int emptyColor = Color.parseColor(isDark ? "#2C323B" : "#DDD9CF");
        float gap = 8f;
        float barW = (width - (segments - 1) * gap) / segments;

        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < segments; i++) {
            float x = i * (barW + gap);
            p.setColor(i < filled ? getSegmentColor(i, segments, safePct, isOver) : emptyColor);
            c.drawRoundRect(new RectF(x, 2f, x + barW, height - 2f), 4f, 4f, p);
        }
        return bmp;
    }

    public static Bitmap renderCompactRing(int percentUsed, boolean isOver, boolean isDark) {
        int size = 200;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);

        float stroke = 16f;
        float inset = stroke / 2f + 6f;
        RectF oval = new RectF(inset, inset, size - inset, size - inset);

        Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        trackPaint.setStyle(Paint.Style.STROKE);
        trackPaint.setStrokeWidth(stroke);
        trackPaint.setColor(Color.parseColor(isDark ? "#2C323B" : "#DDD9CF"));
        c.drawArc(oval, 0f, 360f, false, trackPaint);

        int clamped = isOver ? 100 : Math.max(0, Math.min(100, percentUsed));
        float sweep = (clamped / 100f) * 360f;
        if (sweep > 0f) {
            Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeWidth(stroke);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setColor(getThresholdColor(percentUsed, isOver, isDark));
            c.drawArc(oval, -90f, sweep, false, arcPaint);
        }
        return bmp;
    }

    /**
     * Renders GoalCard's dual-layer sine wave liquid fill with visible luminous crest lines.
     */
    public static Bitmap renderGoalWaveBitmap(int percent, boolean isDark) {
        int width = 640;
        int height = 180;
        Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);

        // Clip to rounded 14dp card corners so wave body sits inside cleanly
        Path clip = new Path();
        clip.addRoundRect(new RectF(0f, 0f, width, height), 28f, 28f, Path.Direction.CW);
        c.clipPath(clip);

        int clampedPct = Math.max(26, Math.min(94, percent));
        float baseY = height * (1f - (clampedPct / 100f));

        int crestColor = Color.parseColor(isDark ? "#ECC8A45C" : "#DDA95F32");
        int backWaveColor = Color.parseColor(isDark ? "#45C8A45C" : "#35A95F32");
        int frontTopColor = Color.parseColor(isDark ? "#78C8A45C" : "#5AA95F32");
        int frontBottomColor = Color.parseColor(isDark ? "#2CC8A45C" : "#1FA95F32");

        // Back wave crest (offset phase)
        Path backPath = new Path();
        backPath.moveTo(0f, baseY + 4f);
        for (int x = 0; x <= width; x += 16) {
            float y = baseY + 3f + (float) Math.sin((x / 110.0) + 1.4) * 11f;
            backPath.lineTo(x, y);
        }
        backPath.lineTo(width, height);
        backPath.lineTo(0f, height);
        backPath.close();

        Paint backPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        backPaint.setStyle(Paint.Style.FILL);
        backPaint.setColor(backWaveColor);
        c.drawPath(backPath, backPaint);

        // Front wave body with vertical brass/copper gradient
        Path frontPath = new Path();
        Path frontStrokePath = new Path();
        for (int x = 0; x <= width; x += 16) {
            float y = baseY + (float) Math.sin(x / 95.0) * 12f;
            if (x == 0) {
                frontPath.moveTo(x, y);
                frontStrokePath.moveTo(x, y);
            } else {
                frontPath.lineTo(x, y);
                frontStrokePath.lineTo(x, y);
            }
        }
        frontPath.lineTo(width, height);
        frontPath.lineTo(0f, height);
        frontPath.close();

        Paint frontPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        frontPaint.setStyle(Paint.Style.FILL);
        frontPaint.setShader(new LinearGradient(
            0f, baseY, 0f, height, frontTopColor, frontBottomColor, Shader.TileMode.CLAMP
        ));
        c.drawPath(frontPath, frontPaint);

        // Glowing top wave crest stroke
        Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeWidth(4f);
        strokePaint.setColor(crestColor);
        c.drawPath(frontStrokePath, strokePaint);

        return bmp;
    }
}

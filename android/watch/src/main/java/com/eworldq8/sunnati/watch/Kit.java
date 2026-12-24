package com.eworldq8.sunnati.watch;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The colours, the faces, and the few pieces every screen is made of. */
final class Kit {
    static final int GOLD = 0xFFFFE0B3;
    static final int DEEP = 0xFF8E2424;
    static final int QUIET = 0x9EFFFFFF;
    static final int TRACK = 0x24FFFFFF;
    static final int ROW = 0x17FFFFFF;
    static final int WHITE = 0xFFFFFFFF;

    private Kit() { }

    static int dp(Context c, float dp) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.getResources().getDisplayMetrics()));
    }

    static float sp(Context c, float sp) {
        return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, c.getResources().getDisplayMetrics());
    }

    /** The app's own faces, as on the phone. */
    static Typeface face(Context c, boolean arabic, boolean strong) {
        return c.getResources().getFont(arabic
            ? strong ? R.font.plex_arabic_semibold : R.font.plex_arabic_regular
            : strong ? R.font.plex_sans_semibold : R.font.plex_sans_regular);
    }

    static TextView text(Context c, Handed d, String said, float sp, boolean strong, int ink) {
        TextView t = new TextView(c);
        t.setText(said);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTypeface(face(c, d == null || d.rtl, strong));
        t.setTextColor(ink);
        t.setIncludeFontPadding(false);
        t.setGravity(Gravity.CENTER);
        t.setTextDirection(d != null && !d.rtl ? View.TEXT_DIRECTION_LTR : View.TEXT_DIRECTION_RTL);
        return t;
    }

    static Drawable plate(Context c, int ground, float round) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(ground);
        shape.setCornerRadius(dp(c, round));
        return shape;
    }

    /** The same, with the light a touch leaves on it. */
    static Drawable touched(Context c, int ground, float round) {
        return new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), plate(c, ground, round), plate(c, WHITE, round));
    }

    /** A wide button with a sign and a name, as a watch's lists are made of. */
    static View chip(Context c, Handed d, int sign, String name, String more, View.OnClickListener act) {
        LinearLayout row = new LinearLayout(c);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setMinimumHeight(dp(c, 52));
        row.setPadding(dp(c, 16), dp(c, 8), dp(c, 16), dp(c, 8));
        row.setBackground(touched(c, ROW, 26));
        row.setOnClickListener(act);
        if (sign != 0) {
            ImageView icon = new ImageView(c);
            icon.setImageResource(sign);
            icon.setColorFilter(GOLD);
            LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(dp(c, 22), dp(c, 22));
            at.setMarginEnd(dp(c, 10));
            row.addView(icon, at);
        }
        TextView label = text(c, d, name, 15, false, WHITE);
        label.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        label.setMaxLines(2);
        row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        if (more != null) row.addView(text(c, d, more, 13, false, QUIET));
        row.setContentDescription(more == null ? name : name + " " + more);
        return row;
    }

    /** One thing under another, with a space before it. */
    static LinearLayout.LayoutParams under(Context c, float space) {
        LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        at.topMargin = dp(c, space);
        return at;
    }

    /* A tasbih is counted without a look, so each one is felt, and the end of a
       round is felt otherwise. */
    static void feel(Context c, boolean end) {
        Vibrator hand = c.getSystemService(Vibrator.class);
        if (hand == null || !hand.hasVibrator()) return;
        hand.vibrate(VibrationEffect.createPredefined(end ? VibrationEffect.EFFECT_DOUBLE_CLICK : VibrationEffect.EFFECT_CLICK));
    }
}

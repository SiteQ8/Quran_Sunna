package com.eworldq8.sunnati;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The small card a long press on the bead opens beside it: the next dhikr, the
 *  app, and the way to put it away. A touch anywhere else closes it. */
@SuppressLint("ViewConstructor") // made by hand, and never from a layout
final class BeadCard extends FrameLayout {
    private final float dp;
    private final boolean rtl;
    private final int text, accent;
    private final LinearLayout rows;
    private Runnable outside;

    BeadCard(Context c, boolean rtl, int paper, int text, int accent) {
        super(c);
        this.rtl = rtl;
        this.text = text;
        this.accent = accent;
        dp = c.getResources().getDisplayMetrics().density;
        /* the room its shadow falls on */
        int pad = px(12);
        setPadding(pad, pad, pad, pad);
        setClipToPadding(false);
        rows = new LinearLayout(c);
        rows.setOrientation(LinearLayout.VERTICAL);
        rows.setLayoutDirection(rtl ? LAYOUT_DIRECTION_RTL : LAYOUT_DIRECTION_LTR);
        rows.setPadding(0, px(6), 0, px(6));
        GradientDrawable sheet = new GradientDrawable();
        sheet.setColor(paper);
        sheet.setCornerRadius(dp * 16);
        rows.setBackground(sheet);
        rows.setClipToOutline(true);
        rows.setElevation(dp * 6);
        addView(rows, new LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    private int px(float d) { return Math.round(d * dp); }

    void row(int icon, String label, Runnable act) {
        TextView t = new TextView(getContext());
        t.setText(label);
        t.setTextSize(15);
        t.setTextColor(text);
        t.setTypeface(WidgetText.face(getContext(), WidgetText.SEMIBOLD, WidgetText.arabicLetters(label)));
        t.setIncludeFontPadding(false);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setTextDirection(rtl ? TEXT_DIRECTION_RTL : TEXT_DIRECTION_LTR);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setMinWidth(px(150));
        t.setMaxWidth(px(250));
        t.setMinHeight(px(48));
        t.setPaddingRelative(px(16), 0, px(20), 0);
        Drawable mark = getContext().getDrawable(icon);
        if (mark != null) {
            mark = mark.mutate();
            mark.setTint(accent);
            mark.setBounds(0, 0, px(20), px(20));
            t.setCompoundDrawablesRelative(mark, null, null, null);
            t.setCompoundDrawablePadding(px(12));
        }
        t.setBackground(new RippleDrawable(ColorStateList.valueOf((text & 0xFFFFFF) | 0x1F000000), null, new android.graphics.drawable.ColorDrawable(0xFFFFFFFF)));
        t.setOnClickListener(v -> act.run());
        rows.addView(t, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    void outside(Runnable act) { outside = act; }

    /** Opens out of the bead it belongs to. */
    void come(float fromX, float fromY) {
        View v = rows;
        v.setAlpha(0f);
        v.setScaleX(.9f);
        v.setScaleY(.9f);
        v.setPivotX(fromX);
        v.setPivotY(fromY);
        v.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(140).setInterpolator(new DecelerateInterpolator(2f)).start();
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        /* the room round the card is no part of it */
        boolean past = e.getActionMasked() == MotionEvent.ACTION_OUTSIDE
            || e.getActionMasked() == MotionEvent.ACTION_DOWN
                && (e.getX() < rows.getLeft() || e.getX() > rows.getRight() || e.getY() < rows.getTop() || e.getY() > rows.getBottom());
        if (!past) return super.dispatchTouchEvent(e);
        if (outside != null) outside.run();
        return true;
    }
}

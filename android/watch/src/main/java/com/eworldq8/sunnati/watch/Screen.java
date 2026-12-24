package com.eworldq8.sunnati.watch;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;

/**
 * What every screen has: what the phone handed over, its way of reading, and a
 * column that scrolls under a finger and with the crown. Nothing but the
 * platform's own views, as in the phone's package.
 */
abstract class Screen extends Activity implements SharedPreferences.OnSharedPreferenceChangeListener {
    protected Handed d;
    private final Handler clock = new Handler(Looper.getMainLooper());
    private final Runnable beat = new Runnable() {
        @Override public void run() {
            tick();
            clock.postDelayed(this, 1000 - System.currentTimeMillis() % 1000);
        }
    };

    /** Draws the screen from what there is; again when something new has come. */
    protected abstract void build();

    /** Once a second while the screen is looked at. */
    protected void tick() { }

    @Override
    protected void onCreate(Bundle kept) {
        super.onCreate(kept);
        look();
    }

    private void look() {
        d = Handed.read(this);
        getWindow().getDecorView().setLayoutDirection(d != null && !d.rtl ? View.LAYOUT_DIRECTION_LTR : View.LAYOUT_DIRECTION_RTL);
        /* only the first screen has something to say without it */
        if (d == null && !(this instanceof HomeActivity)) { finish(); return; }
        build();
    }

    @Override
    protected void onResume() {
        super.onResume();
        Handed.store(this).registerOnSharedPreferenceChangeListener(this);
        beat.run();
    }

    @Override
    protected void onPause() {
        clock.removeCallbacks(beat);
        Handed.store(this).unregisterOnSharedPreferenceChangeListener(this);
        super.onPause();
    }

    @Override
    public void onSharedPreferenceChanged(SharedPreferences store, String key) { look(); }

    /** A column as wide as the round glass lets a line be, that ends in its middle. */
    protected LinearLayout column(int top) {
        int tall = getResources().getDisplayMetrics().heightPixels;
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER_HORIZONTAL);
        int side = Math.round(tall * 0.055f);
        column.setPadding(side, top, side, Math.round(tall * 0.3f));
        column.setClipToPadding(false);
        ScrollView scroll = new ScrollView(this);
        scroll.setFocusable(true);
        scroll.setFocusableInTouchMode(true);
        scroll.setDefaultFocusHighlightEnabled(false);
        /* beside the crown, whichever way the page reads */
        scroll.setVerticalScrollbarPosition(View.SCROLLBAR_POSITION_RIGHT);
        scroll.addView(column, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(scroll, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        /* the crown turns whatever has the focus */
        scroll.requestFocus();
        return column;
    }

    /** Where the first line of a list stands, under the curve of the glass. */
    protected int brow() { return Math.round(getResources().getDisplayMetrics().heightPixels * 0.17f); }
}

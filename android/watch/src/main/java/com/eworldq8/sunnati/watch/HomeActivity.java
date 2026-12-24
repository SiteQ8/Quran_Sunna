package com.eworldq8.sunnati.watch;

import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * سنتي on the wrist. The first look is the prayer that is coming and what is
 * left to it; a turn of the crown brings the day's times, and under them the
 * tasbih, the adhkar and the qibla.
 */
public final class HomeActivity extends Screen {
    private Dial next;
    private LinearLayout times;
    /* the moment the rows were drawn for, and drawn anew when it has gone */
    private long until;

    @Override
    protected void onCreate(Bundle kept) {
        /* what the pictures of the watch are taken with, where no phone is
           paired (tools/android/try-watch.mjs); a build for the store does not
           listen to it */
        String given = getIntent().getStringExtra("data");
        if (given != null && (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            Handed.keep(this, new String(Base64.decode(given, Base64.DEFAULT), StandardCharsets.UTF_8));
        }
        super.onCreate(kept);
        HandedService.ask(this);
    }

    @Override
    protected void build() {
        next = null;
        until = 0;
        int tall = getResources().getDisplayMetrics().heightPixels;
        if (d == null) {
            LinearLayout column = column(Math.round(tall * 0.24f));
            TextView say = Kit.text(this, null, getString(R.string.empty), 15, false, Kit.WHITE);
            say.setTextDirection(View.TEXT_DIRECTION_LOCALE);
            say.setLineSpacing(0, 1.25f);
            say.setPadding(Kit.dp(this, 14), 0, Kit.dp(this, 14), 0);
            column.addView(say);
            return;
        }
        LinearLayout column = column(0);
        next = new Dial(this, d.rtl);
        next.more();
        LinearLayout.LayoutParams whole = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, tall);
        whole.setMarginStart(-column.getPaddingStart());
        whole.setMarginEnd(-column.getPaddingEnd());
        column.addView(next, whole);
        times = new LinearLayout(this);
        times.setOrientation(LinearLayout.VERTICAL);
        column.addView(times, Kit.under(this, 4));

        column.addView(Kit.chip(this, d, R.drawable.ic_beads, d.word("tasbih"), null, v -> open(TasbihActivity.class)), Kit.under(this, 14));
        column.addView(Kit.chip(this, d, R.drawable.ic_hands, d.word("adhkar"), null, v -> open(AdhkarActivity.class)), Kit.under(this, 6));
        SensorManager needles = getSystemService(SensorManager.class);
        if (!Double.isNaN(d.qibla) && needles.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) != null) {
            column.addView(Kit.chip(this, d, R.drawable.ic_kaaba, d.word("qibla"), null, v -> open(QiblaActivity.class)), Kit.under(this, 6));
        }
        tick();
    }

    private void open(Class<?> screen) { startActivity(new Intent(this, screen)); }

    @Override
    protected void tick() {
        if (next == null) return;
        long now = System.currentTimeMillis();
        Handed.Moment m = d.moment(now);
        if (m == null) return;
        next.show(m.part(now),
            new Dial.Line(m.head, 13, false, Kit.QUIET, 1),
            new Dial.Line(m.name, 25, true, Kit.GOLD, 1),
            new Dial.Line(d.left(m.to - now), 27, false, Kit.WHITE, 1),
            new Dial.Line(m.clock, 14, false, Kit.QUIET, 1));
        next.setContentDescription(m.head + " " + m.name + " " + m.clock);
        if (now >= until) rows(now, m.to);
    }

    /** The five of the day; once the isha has gone, those of the day after. */
    private void rows(long now, long turn) {
        until = turn;
        List<Handed.Prayer> five = d.prayers(d.day(now));
        long at = now;
        boolean gone = five.isEmpty() || five.get(five.size() - 1).at <= now;
        if (gone) {
            at = now + 24 * 3600000L;
            five = d.prayers(d.day(at));
        }
        times.removeAllViews();
        Handed.Day day = d.day(at);
        if (day == null) return;
        times.addView(Kit.text(this, d, (gone ? d.word("tomorrow") + " " : "") + day.weekday, 15, true, Kit.GOLD), Kit.under(this, 0));
        times.addView(Kit.text(this, d, day.hijri, 12, false, Kit.QUIET), Kit.under(this, 0));
        boolean first = true;
        for (Handed.Prayer p : five) {
            boolean coming = first && p.at > now;
            if (coming) first = false;
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(Kit.dp(this, 16), Kit.dp(this, 7), Kit.dp(this, 16), Kit.dp(this, 7));
            row.setBackground(Kit.plate(this, coming ? Kit.DEEP : Kit.ROW, 18));
            TextView name = Kit.text(this, d, p.name, 15, coming, Kit.WHITE);
            name.setGravity(Gravity.START);
            row.addView(name, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            TextView hour = Kit.text(this, d, d.clock(p.at, false), 15, coming, Kit.WHITE);
            hour.setSingleLine();
            row.addView(hour);
            row.setContentDescription(p.name + " " + d.clock(p.at, false));
            times.addView(row, Kit.under(this, times.getChildCount() == 2 ? 8 : 4));
        }
    }
}

package com.eworldq8.sunnati.watch;

import android.content.Intent;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageButton;

/**
 * A tasbih that counts wherever the glass is touched, and with the watch's own
 * button where it has one to give, so it needs no look.
 */
public final class TasbihActivity extends Screen {
    private Tasbih tasbih;
    private Dial dial;

    @Override
    protected void build() {
        tasbih = new Tasbih(this);
        FrameLayout whole = new FrameLayout(this);
        dial = new Dial(this, d.rtl);
        int tall = getResources().getDisplayMetrics().heightPixels;
        dial.foot(Math.round(tall * 0.3f));
        dial.setOnClickListener(v -> add());
        whole.addView(dial, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        /* side by side at the foot: a round glass has no corners for them */
        whole.addView(small(R.drawable.ic_again, d.word("again"), v -> { tasbih.clear(); show(); }), foot(-1));
        whole.addView(small(R.drawable.ic_list, d.word("tasbih"), v -> startActivity(new Intent(this, PhrasesActivity.class))), foot(1));
        setContentView(whole);
        show();
    }

    private FrameLayout.LayoutParams foot(int side) {
        int size = Kit.dp(this, 48);
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(size, size, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        at.bottomMargin = Math.round(getResources().getDisplayMetrics().heightPixels * 0.065f);
        /* a margin on one side moves it half as far to the other */
        if (side < 0) at.rightMargin = size; else at.leftMargin = size;
        return at;
    }

    /* the circle that is seen is smaller than what a finger may touch */
    private ImageButton small(int sign, String name, View.OnClickListener act) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(sign);
        b.setColorFilter(Kit.WHITE);
        b.setBackground(new android.graphics.drawable.InsetDrawable(Kit.touched(this, Kit.TRACK, 20), Kit.dp(this, 5)));
        int in = Kit.dp(this, 15);
        b.setPadding(in, in, in, in);
        b.setScaleType(ImageButton.ScaleType.FIT_CENTER);
        b.setContentDescription(name);
        b.setOnClickListener(act);
        return b;
    }

    private void show() {
        Handed.Phrase phrase = tasbih.phrase(d);
        int count = tasbih.count(), round = count % phrase.target;
        dial.show(count > 0 && round == 0 ? 1 : round / (float) phrase.target,
            new Dial.Line(phrase.text, 14, true, Kit.GOLD, 2),
            new Dial.Line(d.figures(count), 38, false, Kit.WHITE, 1),
            new Dial.Line(d.word("target") + " " + d.figures(phrase.target), 12, false, Kit.QUIET, 1));
        dial.setContentDescription(phrase.text + " " + d.figures(count));
    }

    private void add() {
        int now = tasbih.add();
        Kit.feel(this, now % tasbih.phrase(d).target == 0);
        show();
    }

    @Override
    public boolean onKeyDown(int key, KeyEvent event) {
        if (key == KeyEvent.KEYCODE_STEM_1 || key == KeyEvent.KEYCODE_STEM_2 || key == KeyEvent.KEYCODE_STEM_3) {
            if (event.getRepeatCount() == 0) add();
            return true;
        }
        return super.onKeyDown(key, event);
    }

    /* another phrase may have been chosen, or a day begun */
    @Override
    protected void onResume() {
        super.onResume();
        if (dial != null) show();
    }

    /* In one lot when the reader stops: a word for each tasbiha would wake the
       phone a hundred times. */
    @Override
    protected void onPause() {
        super.onPause();
        int owed = tasbih == null ? 0 : tasbih.takeOwed();
        if (owed > 0) HandedService.tell(this, "n", owed);
    }
}

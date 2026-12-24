package com.eworldq8.sunnati.watch;

import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * One dhikr at a time. Each touch is one said; when its number is done the next
 * one opens from its top, and at the end of the list the phone is told.
 */
public final class DhikrActivity extends Screen {
    private Adhkar list;
    private int at, left;
    private TextView number;

    @Override
    protected void onCreate(Bundle kept) {
        list = Adhkar.named(this, getIntent().getStringExtra("list"));
        if (kept != null) {
            at = kept.getInt("at");
            left = kept.getInt("left");
        }
        super.onCreate(kept);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putInt("at", at);
        out.putInt("left", left);
    }

    @Override
    protected void build() {
        if (list == null) { finish(); return; }
        int tall = getResources().getDisplayMetrics().heightPixels;
        if (at >= list.items.size()) { done(tall); return; }
        Adhkar.Dhikr one = list.items.get(at);
        LinearLayout column = column(Math.round(tall * 0.11f));
        /* a short one stands in the middle of the glass, a long one scrolls */
        column.setPadding(column.getPaddingLeft(), column.getPaddingTop(), column.getPaddingRight(), Math.round(tall * 0.13f));
        column.setGravity(Gravity.CENTER);
        column.setMinimumHeight(tall);
        column.addView(Kit.text(this, d, d.figures(at + 1) + " " + d.word("of") + " " + d.figures(list.items.size()), 12, false, Kit.QUIET));
        TextView words = Kit.text(this, null, one.text, 17, false, Kit.WHITE);
        words.setLineSpacing(0, 1.28f);
        words.setPadding(Kit.dp(this, 8), 0, Kit.dp(this, 8), 0);
        column.addView(words, Kit.under(this, 6));
        number = Kit.text(this, d, d.figures(left > 0 ? left : one.count), 20, true, Kit.GOLD);
        number.setBackground(Kit.plate(this, Kit.DEEP, 26));
        LinearLayout.LayoutParams ball = new LinearLayout.LayoutParams(Kit.dp(this, 52), Kit.dp(this, 52));
        ball.topMargin = Kit.dp(this, 10);
        column.addView(number, ball);
        column.setOnClickListener(v -> said(one));
        column.setContentDescription(one.text + " " + number.getText());
    }

    private void said(Adhkar.Dhikr one) {
        int now = (left > 0 ? left : one.count) - 1;
        if (now > 0) {
            left = now;
            number.setText(d.figures(now));
            Kit.feel(this, false);
            return;
        }
        left = 0;
        at++;
        Kit.feel(this, true);
        if (at >= list.items.size()) HandedService.tell(this, "k", list.key);
        build();
    }

    private void done(int tall) {
        LinearLayout column = column(Math.round(tall * 0.3f));
        column.setMinimumHeight(tall);
        ImageView check = new ImageView(this);
        check.setImageResource(R.drawable.ic_check);
        check.setColorFilter(Kit.GOLD);
        column.addView(check, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Kit.dp(this, 36)));
        column.addView(Kit.text(this, d, d.word("done"), 18, true, Kit.WHITE), Kit.under(this, 6));
        column.setOnClickListener((View v) -> finish());
    }
}

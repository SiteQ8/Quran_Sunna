package com.eworldq8.sunnati.watch;

import android.content.Intent;
import android.widget.LinearLayout;

/** The lists of adhkar the watch carries. */
public final class AdhkarActivity extends Screen {
    @Override
    protected void build() {
        LinearLayout column = column(brow());
        column.addView(Kit.text(this, d, d.word("adhkar"), 15, true, Kit.GOLD));
        int i = 0;
        for (Adhkar one : Adhkar.all(this)) {
            column.addView(Kit.chip(this, d, 0, d.title(one.key, one.title), null, v ->
                startActivity(new Intent(this, DhikrActivity.class).putExtra("list", one.key))), Kit.under(this, i++ == 0 ? 8 : 5));
        }
    }
}

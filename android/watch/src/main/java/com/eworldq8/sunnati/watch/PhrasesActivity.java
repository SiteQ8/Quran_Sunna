package com.eworldq8.sunnati.watch;

import android.widget.LinearLayout;

/** The phrases of the reader's own tasbih, each with its number. */
public final class PhrasesActivity extends Screen {
    @Override
    protected void build() {
        LinearLayout column = column(brow());
        column.addView(Kit.text(this, d, d.word("tasbih"), 15, true, Kit.GOLD));
        for (int i = 0; i < d.phrases.size(); i++) {
            final int at = i;
            Handed.Phrase one = d.phrases.get(i);
            column.addView(Kit.chip(this, d, 0, one.text, d.figures(one.target), v -> {
                new Tasbih(this).choose(at);
                finish();
            }), Kit.under(this, i == 0 ? 8 : 5));
        }
    }
}

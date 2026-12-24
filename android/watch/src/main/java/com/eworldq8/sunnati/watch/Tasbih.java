package com.eworldq8.sunnati.watch;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.Calendar;

/**
 * The tasbih of the wrist, kept through the day as the phone keeps its own, and
 * begun afresh the day after. What the phone has not been told of yet is kept
 * beside it.
 */
final class Tasbih {
    private final SharedPreferences kept;

    Tasbih(Context c) { kept = c.getApplicationContext().getSharedPreferences("tasbih", Context.MODE_PRIVATE); }

    private static int today() {
        Calendar c = Calendar.getInstance();
        return c.get(Calendar.YEAR) * 1000 + c.get(Calendar.DAY_OF_YEAR);
    }

    int count() { return kept.getInt("day", 0) == today() ? kept.getInt("count", 0) : 0; }

    Handed.Phrase phrase(Handed d) {
        int i = kept.getInt("phrase", 0);
        if (i < d.phrases.size()) return d.phrases.get(i);
        return d.phrases.isEmpty() ? new Handed.Phrase("سبحان الله", 33) : d.phrases.get(0);
    }

    int add() {
        int now = count() + 1;
        kept.edit().putInt("day", today()).putInt("count", now).putInt("owed", kept.getInt("owed", 0) + 1).apply();
        return now;
    }

    void clear() { kept.edit().putInt("count", 0).apply(); }

    void choose(int i) { kept.edit().putInt("phrase", i).putInt("count", 0).apply(); }

    int takeOwed() {
        int owed = kept.getInt("owed", 0);
        if (owed > 0) kept.edit().putInt("owed", 0).apply();
        return owed;
    }
}

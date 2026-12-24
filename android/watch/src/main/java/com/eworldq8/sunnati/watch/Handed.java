package com.eworldq8.sunnati.watch;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * What the phone hands the watch (docs/js/watch.js): a month of days with the
 * times of the five prayers, and the words and figures of the reader's own
 * language. The watch works nothing out for itself but which of them is next,
 * so it never says what the phone would not. The Apple Watch reads the same
 * lines (ios/WatchShared/Handed.swift).
 */
final class Handed {
    static final String STORE = "handed";
    private static final String KEY = "watch";
    private static final long HOUR = 3600000L;

    static final class Day {
        final String date, weekday, hijri;
        /* the five in milliseconds, nought where a prayer has no time that day */
        final long[] at = new long[5];
        /* the minutes from each adhan to its iqama */
        final int[] wait = new int[5];

        Day(JSONObject o) throws JSONException {
            date = o.getString("d");
            weekday = o.optString("w");
            hijri = o.optString("h");
            JSONArray times = o.getJSONArray("at"), waits = o.optJSONArray("iq");
            for (int i = 0; i < 5; i++) {
                at[i] = times.optLong(i);
                wait[i] = waits == null ? 0 : waits.optInt(i);
            }
        }
    }

    static final class Phrase {
        final String text;
        final int target;

        Phrase(String text, int target) {
            this.text = text;
            this.target = Math.max(1, target);
        }
    }

    static final class Prayer {
        final String name;
        final long at, iqama;

        Prayer(String name, long at, long iqama) {
            this.name = name;
            this.at = at;
            this.iqama = iqama;
        }
    }

    /* what a moment is called: the prayer that is coming, or the iqama of the
       one whose adhan has gone, and how far along it is */
    static final class Moment {
        final String head, name, clock;
        final long from, to;

        Moment(String head, String name, String clock, long from, long to) {
            this.head = head;
            this.name = name;
            this.clock = clock;
            this.from = from;
            this.to = to;
        }

        float part(long now) {
            return Math.min(1f, Math.max(0f, (now - from) / (float) Math.max(1, to - from)));
        }
    }

    final boolean rtl, h24;
    /* which way the qibla lies from true north, and where the reader is, by
       which the watch knows how far its needle is from it */
    final double qibla, lat, lng;
    final List<Phrase> phrases = new ArrayList<>();
    private final String digits, am, pm, friday;
    private final String[] names = new String[5];
    private final List<Day> days = new ArrayList<>();
    private final JSONObject titles, words;

    private Handed(String json) throws JSONException {
        JSONObject o = new JSONObject(json);
        rtl = o.optBoolean("rtl", true);
        h24 = o.optBoolean("h24");
        digits = o.optString("digits", "0123456789");
        am = o.optString("am");
        pm = o.optString("pm");
        friday = o.optString("friday");
        qibla = o.isNull("qibla") ? Double.NaN : o.optDouble("qibla");
        JSONArray at = o.optJSONArray("at");
        lat = at == null ? Double.NaN : at.optDouble(0);
        lng = at == null ? Double.NaN : at.optDouble(1);
        JSONArray five = o.getJSONArray("names");
        for (int i = 0; i < 5; i++) names[i] = five.optString(i);
        JSONArray all = o.getJSONArray("days");
        for (int i = 0; i < all.length(); i++) days.add(new Day(all.getJSONObject(i)));
        JSONArray say = o.optJSONArray("phrases");
        for (int i = 0; say != null && i < say.length(); i++) {
            JSONObject one = say.getJSONObject(i);
            phrases.add(new Phrase(one.optString("t"), one.optInt("n", 33)));
        }
        titles = o.optJSONObject("titles") == null ? new JSONObject() : o.getJSONObject("titles");
        words = o.optJSONObject("words") == null ? new JSONObject() : o.getJSONObject("words");
    }

    static SharedPreferences store(Context c) {
        return c.getApplicationContext().getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }

    /** What was last handed over, or null: nothing has come, or all of it has gone by. */
    static Handed read(Context c) {
        String json = store(c).getString(KEY, null);
        if (json == null) return null;
        try {
            Handed d = new Handed(json);
            return d.moment(System.currentTimeMillis()) == null ? null : d;
        } catch (JSONException e) {
            return null;
        }
    }

    /** Keeps it if it can be read, and says whether it was new. */
    static boolean keep(Context c, String json) {
        try {
            new Handed(json);
        } catch (JSONException e) {
            return false;
        }
        if (json.equals(store(c).getString(KEY, null))) return false;
        store(c).edit().putString(KEY, json).apply();
        return true;
    }

    String word(String key) { return words.optString(key); }

    String title(String key, String own) {
        String said = titles.optString(key);
        return said.isEmpty() ? own : said;
    }

    /** A number in the figures of the reader's language. */
    String figures(String text) {
        if (digits.length() != 10 || digits.startsWith("0")) return text;
        StringBuilder out = new StringBuilder(text);
        for (int i = 0; i < out.length(); i++) {
            char c = out.charAt(i);
            if (c >= '0' && c <= '9') out.setCharAt(i, digits.charAt(c - '0'));
        }
        return out.toString();
    }

    String figures(int n) { return figures(Integer.toString(n)); }

    String clock(long at, boolean bare) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        int h = c.get(Calendar.HOUR_OF_DAY), m = c.get(Calendar.MINUTE);
        if (h24) return figures(String.format(Locale.ROOT, "%02d:%02d", h, m));
        String text = figures(String.format(Locale.ROOT, "%d:%02d", h % 12 == 0 ? 12 : h % 12, m));
        return bare ? text : text + " " + (h < 12 ? am : pm);
    }

    /** What is left of it, as a clock running down says it. */
    String left(long ms) {
        long s = Math.max(0, (ms + 999) / 1000);
        return figures(s >= 3600
            ? String.format(Locale.ROOT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
            : String.format(Locale.ROOT, "%d:%02d", s / 60, s % 60));
    }

    Day day(long at) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        String name = String.format(Locale.ROOT, "%04d-%02d-%02d",
            c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
        for (Day day : days) if (day.date.equals(name)) return day;
        return null;
    }

    List<Prayer> prayers(Day day) {
        List<Prayer> out = new ArrayList<>();
        for (int i = 0; day != null && i < 5; i++) {
            if (day.at[i] <= 0) continue;
            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(day.at[i]);
            boolean jumuah = i == 1 && !friday.isEmpty() && c.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY;
            out.add(new Prayer(jumuah ? friday : names[i], day.at[i],
                day.wait[i] > 0 ? day.at[i] + day.wait[i] * 60000L : 0));
        }
        return out;
    }

    private List<Prayer> all() {
        List<Prayer> out = new ArrayList<>();
        for (Day day : days) out.addAll(prayers(day));
        return out;
    }

    Moment moment(long now) {
        Prayer before = null;
        for (Prayer p : all()) {
            if (p.at > now) {
                if (before != null && before.iqama > now) {
                    return new Moment(word("iqama"), before.name, clock(before.iqama, false), before.at, before.iqama);
                }
                long from = before == null ? p.at - 6 * HOUR : before.at;
                return new Moment(word("next"), p.name, clock(p.at, false), Math.min(from, now), p.at);
            }
            before = p;
        }
        return null;
    }

    /** Every moment, from now on, at which what is shown changes. */
    List<Long> turns(long now, long until) {
        List<Long> out = new ArrayList<>();
        for (Prayer p : all()) {
            if (p.at > now && p.at <= until) out.add(p.at);
            if (p.iqama > now && p.iqama <= until) out.add(p.iqama);
        }
        return out;
    }
}

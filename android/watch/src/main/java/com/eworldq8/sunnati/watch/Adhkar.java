package com.eworldq8.sunnati.watch;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * The adhkar the watch carries: the very words of the app, from the one file
 * both watches are given (tools/ios/watch-adhkar.mjs), so they are read with
 * the phone away.
 */
final class Adhkar {
    static final class Dhikr {
        final String text;
        final int count;

        Dhikr(String text, int count) {
            this.text = text;
            this.count = count;
        }
    }

    final String key, title;
    final List<Dhikr> items = new ArrayList<>();
    private static List<Adhkar> all;

    private Adhkar(JSONObject o) throws JSONException {
        key = o.getString("key");
        title = o.getString("title");
        JSONArray rows = o.getJSONArray("items");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject one = rows.getJSONObject(i);
            items.add(new Dhikr(one.getString("t"), Math.max(1, one.getInt("c"))));
        }
    }

    static synchronized List<Adhkar> all(Context c) {
        if (all != null) return all;
        List<Adhkar> read = new ArrayList<>();
        try (InputStream in = c.getAssets().open("adhkar.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] some = new byte[16384];
            for (int n; (n = in.read(some)) > 0; ) out.write(some, 0, n);
            JSONArray lists = new JSONArray(out.toString("UTF-8"));
            for (int i = 0; i < lists.length(); i++) read.add(new Adhkar(lists.getJSONObject(i)));
        } catch (IOException | JSONException e) {
            throw new IllegalStateException("the adhkar of the package cannot be read", e);
        }
        all = read;
        return all;
    }

    static Adhkar named(Context c, String key) {
        for (Adhkar one : all(c)) if (one.key.equals(key)) return one;
        return null;
    }
}

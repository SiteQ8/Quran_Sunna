package com.eworldq8.sunnati;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.android.gms.wearable.CapabilityClient;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.Wearable;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;

/**
 * The phone's end of the line to a watch. The page works out what the watch
 * shows (docs/js/watch.js) once this says that there is one with سنتي on it, and
 * what was counted on the wrist waits here until the page has taken it.
 */
public final class WatchLink {
    /** Told on the main thread: a watch has the app, or something came from it. */
    public interface Ears {
        void found();
        void counted();
    }

    static final String DATA = "/watch";
    static final String COUNTED = "/counted";
    private static final String WATCH = "sunnati_watch";
    private static final String STORE = "watch";
    private static final String OWED = "owed";

    private static Ears ears;

    private WatchLink() { }

    /** Asks whether a watch has the app, near or far, and goes on listening. */
    public static void start(Context c, Ears listening) {
        ears = listening;
        try {
            Wearable.getCapabilityClient(c.getApplicationContext())
                .getCapability(WATCH, CapabilityClient.FILTER_ALL)
                .addOnSuccessListener(all -> { if (!all.getNodes().isEmpty()) tell(true); })
                /* a phone without Google's services has no watch of theirs */
                .addOnFailureListener(e -> Log.i("sunnati", "no watch: " + e.getMessage()));
        } catch (RuntimeException e) {
            Log.i("sunnati", "no watch: " + e.getMessage());
        }
    }

    public static void send(Context c, String json) {
        if (json == null || json.length() > 60000) return;
        try {
            PutDataRequest put = PutDataRequest.create(DATA);
            put.setData(json.getBytes(StandardCharsets.UTF_8));
            put.setUrgent();
            Wearable.getDataClient(c.getApplicationContext()).putDataItem(put);
        } catch (RuntimeException e) {
            Log.w("sunnati", "the watch was not told", e);
        }
    }

    /** What came from the wrist and waits for the page, as it reads it. */
    public static synchronized String waiting(Context c) {
        String kept = store(c).getString(OWED, "[]");
        return "[]".equals(kept) ? "" : kept;
    }

    /** The page has these; what came in the meantime stays. */
    public static synchronized void taken(Context c, String rows) {
        try {
            JSONArray all = new JSONArray(store(c).getString(OWED, "[]")), left = new JSONArray();
            for (int i = new JSONArray(rows).length(); i < all.length(); i++) left.put(all.get(i));
            store(c).edit().putString(OWED, left.toString()).apply();
        } catch (JSONException e) {
            Log.w("sunnati", "what the watch counted could not be read", e);
        }
    }

    static synchronized void keep(Context c, String row) {
        try {
            JSONObject said = new JSONObject(row), kept = new JSONObject();
            /* only what the page knows, and only numbers and names of its lists */
            if (said.optInt("n") > 0) kept.put("n", said.optInt("n"));
            String list = said.optString("k").replaceAll("[^a-z]", "");
            if (list.length() > 0) kept.put("k", list.substring(0, Math.min(20, list.length())));
            if (kept.length() == 0) return;
            kept.put("at", said.optLong("at", System.currentTimeMillis()));
            JSONArray all = new JSONArray(store(c).getString(OWED, "[]"));
            all.put(kept);
            store(c).edit().putString(OWED, all.toString()).apply();
        } catch (JSONException e) {
            Log.w("sunnati", "what the watch counted could not be read", e);
        }
    }

    static void tell(final boolean watch) {
        new Handler(Looper.getMainLooper()).post(() -> {
            if (ears == null) return;
            if (watch) ears.found(); else ears.counted();
        });
    }

    private static SharedPreferences store(Context c) {
        return c.getApplicationContext().getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }
}

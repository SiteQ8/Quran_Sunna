package com.eworldq8.sunnati.watch;

import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.util.Log;

import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester;

import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;

import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;

/**
 * The watch's end of the line to the phone (android/watchlink). What the phone
 * hands over is kept for the app and for the face of the watch; what is done on
 * the wrist goes back to it, and waits on the line if the phone is away.
 */
public final class HandedService extends WearableListenerService {
    private static final String DATA = "/watch";
    private static final String COUNTED = "/counted/";

    @Override
    public void onDataChanged(DataEventBuffer events) {
        for (DataEvent event : events) {
            if (event.getType() == DataEvent.TYPE_CHANGED && DATA.equals(event.getDataItem().getUri().getPath())) {
                take(this, event.getDataItem());
            }
        }
    }

    private static void take(Context c, DataItem item) {
        byte[] said = item.getData();
        if (said != null && Handed.keep(c, new String(said, StandardCharsets.UTF_8))) face(c);
    }

    /** The face of the watch is drawn again from what there is now. */
    static void face(Context c) {
        ComplicationDataSourceUpdateRequester.create(c, new ComponentName(c, NextFace.class)).requestUpdateAll();
    }

    /** What the phone handed over before the app was put on the watch waits on the line. */
    static void ask(Context c) {
        Context app = c.getApplicationContext();
        try {
            Wearable.getDataClient(app).getDataItems(Uri.parse("wear://*" + DATA))
                .addOnSuccessListener(items -> {
                    for (DataItem item : items) take(app, item);
                    items.release();
                })
                .addOnFailureListener(e -> Log.i("sunnati", "nothing on the line: " + e.getMessage()));
        } catch (RuntimeException e) {
            Log.i("sunnati", "no line: " + e.getMessage());
        }
    }

    /** One thing done on the wrist: a lot of tasbihat, or a list read to its end. */
    static void tell(Context c, String what, Object how) {
        long at = System.currentTimeMillis();
        try {
            PutDataRequest put = PutDataRequest.create(COUNTED + at);
            put.setData(new JSONObject().put(what, how).put("at", at).toString().getBytes(StandardCharsets.UTF_8));
            put.setUrgent();
            Wearable.getDataClient(c.getApplicationContext()).putDataItem(put);
        } catch (JSONException | RuntimeException e) {
            Log.w("sunnati", "the phone was not told", e);
        }
    }
}

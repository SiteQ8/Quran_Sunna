package com.eworldq8.sunnati.watch;

import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.RemoteException;

import androidx.wear.watchface.complications.data.ComplicationData;
import androidx.wear.watchface.complications.data.ComplicationType;
import androidx.wear.watchface.complications.data.LongTextComplicationData;
import androidx.wear.watchface.complications.data.MonochromaticImage;
import androidx.wear.watchface.complications.data.NoDataComplicationData;
import androidx.wear.watchface.complications.data.PlainComplicationText;
import androidx.wear.watchface.complications.data.ShortTextComplicationData;
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceService;
import androidx.wear.watchface.complications.datasource.ComplicationDataTimeline;
import androidx.wear.watchface.complications.datasource.ComplicationRequest;
import androidx.wear.watchface.complications.datasource.TimeInterval;
import androidx.wear.watchface.complications.datasource.TimelineEntry;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * The prayer that is coming, on the face of the watch. The face is handed the
 * turns of a day and a half at once and moves from one to the next by itself;
 * it asks again twice a day (the manifest), and is told when the phone sends
 * something new.
 */
public final class NextFace extends ComplicationDataSourceService {
    private static final long AHEAD = 36 * 3600000L;

    @Override
    public void onComplicationRequest(ComplicationRequest request, ComplicationRequestListener listener) {
        ComplicationType type = request.getComplicationType();
        Handed d = Handed.read(this);
        long now = System.currentTimeMillis();
        try {
            if (d == null) { listener.onComplicationData(new NoDataComplicationData()); return; }
            List<TimelineEntry> later = new ArrayList<>();
            List<Long> turns = d.turns(now, now + AHEAD);
            for (int i = 0; i < turns.size(); i++) {
                long from = turns.get(i), to = i + 1 < turns.size() ? turns.get(i + 1) : now + AHEAD + 1;
                ComplicationData then = shown(type, d, d.moment(from + 1000));
                if (then != null && to > from) {
                    later.add(new TimelineEntry(new TimeInterval(Instant.ofEpochMilli(from), Instant.ofEpochMilli(to)), then));
                }
            }
            ComplicationData first = shown(type, d, d.moment(now));
            if (first == null) listener.onComplicationData(new NoDataComplicationData());
            else listener.onComplicationDataTimeline(new ComplicationDataTimeline(first, later));
            Turn.wait(this, turns.isEmpty() ? 0 : turns.get(0));
        } catch (RemoteException e) {
            /* the face has gone, and will ask when it is back */
        }
    }

    @Override
    public ComplicationData getPreviewData(ComplicationType type) {
        return say(type, getString(R.string.next), getString(R.string.sample), "4:57", "4:57", false);
    }

    private ComplicationData shown(ComplicationType type, Handed d, Handed.Moment m) {
        return m == null ? null : say(type, m.head, m.name, m.clock, d.clock(m.to, true), true);
    }

    private ComplicationData say(ComplicationType type, String head, String name, String clock, String bare, boolean open) {
        PlainComplicationText all = text(head + " " + name + " " + clock);
        PendingIntent app = !open ? null : PendingIntent.getActivity(this, 0,
            new Intent(this, HomeActivity.class), PendingIntent.FLAG_IMMUTABLE);
        if (type == ComplicationType.SHORT_TEXT) {
            return new ShortTextComplicationData.Builder(text(bare), all).setTitle(text(name)).setTapAction(app).build();
        }
        if (type == ComplicationType.LONG_TEXT) {
            return new LongTextComplicationData.Builder(text(name + " " + clock), all).setTitle(text(head))
                .setMonochromaticImage(new MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_notification)).build())
                .setTapAction(app).build();
        }
        return null;
    }

    private static PlainComplicationText text(String said) { return new PlainComplicationText.Builder(said).build(); }
}

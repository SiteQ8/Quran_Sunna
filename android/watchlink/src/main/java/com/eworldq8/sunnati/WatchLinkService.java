package com.eworldq8.sunnati;

import android.net.Uri;

import com.google.android.gms.wearable.CapabilityInfo;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;

import java.nio.charset.StandardCharsets;

/** Woken by the phone for what a watch sends, whether the app is open or not. */
public final class WatchLinkService extends WearableListenerService {
    @Override
    public void onDataChanged(DataEventBuffer events) {
        boolean any = false;
        for (DataEvent event : events) {
            Uri at = event.getDataItem().getUri();
            byte[] said = event.getDataItem().getData();
            if (event.getType() != DataEvent.TYPE_CHANGED || said == null
                    || at.getPath() == null || !at.getPath().startsWith(WatchLink.COUNTED)) continue;
            WatchLink.keep(this, new String(said, StandardCharsets.UTF_8));
            /* each lot has a place of its own, and is taken away once read */
            Wearable.getDataClient(this).deleteDataItems(at);
            any = true;
        }
        if (any) WatchLink.tell(false);
    }

    @Override
    public void onCapabilityChanged(CapabilityInfo info) {
        if (!info.getNodes().isEmpty()) WatchLink.tell(true);
    }
}

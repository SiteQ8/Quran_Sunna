package com.eworldq8.sunnati;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * The buttons of the player in the shade and of the small window. They used to
 * open the app to press a button of the page's; now they are handed to the page
 * where it is, with the app left alone.
 */
public final class PlayerButtons extends BroadcastReceiver {

    /** A button that sends the page this key (App.helpers.mediaKey). */
    static PendingIntent press(Context c, String key) {
        /* the key is the intent's action, which is what tells one button's
           intent from another's. Someone is waiting with a finger on it, so it
           does not queue behind the phone's own business in the background. */
        return PendingIntent.getBroadcast(c, 0, new Intent(c, PlayerButtons.class).setAction(key)
                .addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Hands a key to the page. With no page left to hear it nothing can be
     *  sounding, so the notice goes. */
    static void tell(Context c, String key) {
        if (!MainActivity.press(key)) AudioService.end(c);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if (intent != null && intent.getAction() != null) tell(c, intent.getAction());
    }
}

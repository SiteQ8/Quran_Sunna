package com.eworldq8.sunnati.watch;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * The face of a watch before Wear OS 4 is not handed the turns of a day at once,
 * so it is told of each as it comes.
 */
public final class Turn extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent said) { HandedService.face(c); }

    static void wait(Context c, long at) {
        if (at <= 0 || Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) return;
        PendingIntent turn = PendingIntent.getBroadcast(c, 0, new Intent(c, Turn.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC, at + 1000, turn);
    }
}

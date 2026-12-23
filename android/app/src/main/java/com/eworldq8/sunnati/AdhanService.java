package com.eworldq8.sunnati;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

/**
 * Sounds the muadhin's recording at the prayer, from the foreground.
 *
 * The recording used to be started by the alarm's receiver and left to play
 * with nothing holding the app. A receiver's process is no one's once it
 * returns: with the app away the system freezes it within seconds, and the
 * newer androids silence a sound that an app out of sight starts with no
 * service in the foreground. The notification, for its part, was posted on a
 * silent channel so as not to ring over the recording. So the reader heard
 * the adhan only when the app happened to be awake, in his hand of an
 * evening, and at every other prayer nothing at all.
 *
 * Here the sound belongs to a service in the foreground, which the system
 * leaves alone until the adhan ends, and whose notice is the adhan's own,
 * with a way to stop it. An exact alarm is allowed to start one with the app
 * away. Where the system refuses all the same, the caller rings the phone's
 * tone, so no prayer comes in silence.
 */
public final class AdhanService extends Service {

    static final String ACTION_PLAY = "com.eworldq8.sunnati.ADHAN_PLAY";
    static final String ACTION_STOP = "com.eworldq8.sunnati.ADHAN_STOP";
    static final String EXTRA_FAJR = "fajr";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_BODY = "body";
    static final int ID = 4153;

    private MediaPlayer player;
    private String title;
    private String body;

    /** True when the adhan is on its way to being sounded; false when there
     *  is no recording or the system would not have the service, and the
     *  caller must ring the tone instead. */
    static boolean start(Context context, boolean fajr, String title, String body) {
        if (!AdhanSound.have(context, fajr)) return false;
        Intent play = new Intent(context, AdhanService.class).setAction(ACTION_PLAY)
            .putExtra(EXTRA_FAJR, fajr).putExtra(EXTRA_TITLE, title).putExtra(EXTRA_BODY, body);
        try {
            context.startForegroundService(play);
            return true;
        } catch (Exception e) {
            Log.w("sunnati", "adhan service not started", e);
            return false;
        }
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (!ACTION_PLAY.equals(action)) {
            /* the reader pressed stop, or the system brought the service back
               with nothing to say */
            finish(false);
            return START_NOT_STICKY;
        }
        title = intent.getStringExtra(EXTRA_TITLE);
        body = intent.getStringExtra(EXTRA_BODY);
        boolean fajr = intent.getBooleanExtra(EXTRA_FAJR, false);
        try {
            Notification notice = notice(true);
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(ID, notice);
        } catch (Exception e) {
            /* refused after all: the prayer is still announced, by the tone */
            Log.w("sunnati", "adhan not in the foreground", e);
            ring();
            stopSelf();
            return START_NOT_STICKY;
        }
        release();
        try {
            MediaPlayer p = new MediaPlayer();
            p.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            p.setDataSource(AdhanSound.file(this, fajr).getAbsolutePath());
            p.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                @Override public void onCompletion(MediaPlayer mp) { finish(true); }
            });
            p.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                @Override public boolean onError(MediaPlayer mp, int what, int extra) { finish(true); return true; }
            });
            p.prepare();
            p.start();
            player = p;
        } catch (Exception e) {
            /* a recording that will not play: the tone, rather than silence */
            Log.w("sunnati", "adhan not sounded", e);
            try { stopForeground(STOP_FOREGROUND_REMOVE); } catch (Exception ignored) { }
            ring();
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }

    private void release() {
        if (player == null) return;
        try { player.stop(); } catch (Exception ignored) { /* already done */ }
        try { player.release(); } catch (Exception ignored) { /* already done */ }
        player = null;
    }

    /* The adhan has ended or was stopped. Its notice stays in the shade as an
       ordinary one the reader can clear, reworded in place so it does not
       come down over the screen a second time. */
    private void finish(boolean keep) {
        release();
        try { stopForeground(keep && title != null ? STOP_FOREGROUND_DETACH : STOP_FOREGROUND_REMOVE); } catch (Exception ignored) { }
        if (keep && title != null) {
            try {
                NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (manager != null) manager.notify(ID, notice(false));
            } catch (Exception ignored) { /* the notice is a courtesy */ }
        }
        stopSelf();
    }

    private void ring() {
        try {
            AdhanReceiver.post(this, title == null || title.isEmpty() ? "حان وقت الصلاة" : title,
                body == null || body.isEmpty() ? "الله أكبر، حيّ على الصلاة" : body, "adhan", AdhanReceiver.CHANNEL);
        } catch (Exception e) {
            Log.w("sunnati", "adhan not shown", e);
        }
    }

    private Notification notice(boolean sounding) {
        AdhanReceiver.ensureChannels(this);
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra("kind", "adhan");
        PendingIntent tap = PendingIntent.getActivity(this, "adhan".hashCode(), open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String words = body == null || body.isEmpty() ? "الله أكبر، حيّ على الصلاة" : body;
        Notification.Builder b = new Notification.Builder(this, AdhanReceiver.CHANNEL_SILENT)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title == null || title.isEmpty() ? "حان وقت الصلاة" : title)
            .setContentText(words)
            .setStyle(new Notification.BigTextStyle().bigText(words))
            .setContentIntent(tap)
            .setOngoing(sounding)
            .setAutoCancel(!sounding)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC);
        if (sounding) {
            PendingIntent stop = PendingIntent.getService(this, 1,
                new Intent(this, AdhanService.class).setAction(ACTION_STOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(new Notification.Action.Builder(
                Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel),
                getString(R.string.playerStop), stop).build());
            if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return b.build();
    }
}

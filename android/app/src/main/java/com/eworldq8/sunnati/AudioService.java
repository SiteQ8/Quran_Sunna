package com.eworldq8.sunnati;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;

/**
 * Holds the app alive while something is sounding, and is the phone's own
 * player for it. The page plays the sound, but the shade, the lock screen, a
 * headset's button, a car and a watch all speak to a media session, and a page
 * in a web view has none to give them. So the page says what is sounding, the
 * session here carries it, and what is pressed there goes back to the page
 * without the app being opened (PlayerButtons).
 */
public final class AudioService extends Service {

    static final int ID = 4152;
    static final String PLAY = "play";
    static final String PAUSE = "pause";
    static final String NEXT = "next";
    static final String PREV = "prev";
    static final String STOP = "stop";

    /** What the page last said is sounding. */
    static final class Sound {
        /** What stands on the notice: the surah, whichever verse is being read. */
        final String head;
        /** What a car's screen shows, which follows the verse. */
        final String title;
        final String sub;
        final boolean on;
        /** Whether there is a next and a previous to go to. */
        final boolean step;
        /** Where it has reached and how long it is, in milliseconds, or nought. */
        final long at;
        final long of;

        Sound(String head, String title, String sub, boolean on, boolean step, long at, long of) {
            this.head = head == null || head.isEmpty() ? "سُنّتي" : head;
            this.title = title == null || title.isEmpty() ? this.head : title;
            this.sub = sub == null ? "" : sub;
            this.on = on;
            this.step = step;
            this.at = Math.max(0, at);
            this.of = Math.max(0, of);
        }

        static Sound read(String json) {
            try {
                JSONObject o = new JSONObject(json);
                return new Sound(o.optString("head"), o.optString("title"), o.optString("sub"),
                    o.optBoolean("on", true), o.optBoolean("step"), o.optLong("at"), o.optLong("of"));
            } catch (Exception e) {
                return null;
            }
        }

        /** Whether the notice would read the same: another verse of the same
         *  surah moves the session along and leaves the notice where it is,
         *  since a notice raised again for every verse flashed on each one. */
        boolean reads(Sound other) {
            return other != null && on == other.on && step == other.step && of == other.of
                && head.equals(other.head) && sub.equals(other.sub);
        }
    }

    /* All of it is read and written on the main thread. */
    private static Sound sound = new Sound("", "", "", false, false, 0, 0);
    private static MediaSession session;
    /* The notice is up, so the system is owed nothing more: it may be reworded
       from anywhere, even with the app away. */
    private static boolean running;
    /* When a start was asked for that has not arrived, or nought: until it does,
       what it promised the system is not kept. And whether listening ended in
       the meantime. */
    private static long asked;
    private static boolean ending;
    private static Bitmap art;

    private static boolean starting() {
        return asked != 0 && SystemClock.elapsedRealtime() - asked < 10000;
    }

    /** The page's word on what is sounding. */
    static void say(Context host, Sound next, boolean inFront) {
        if (next == null) return;
        Sound before = sound;
        sound = next;
        ending = false;
        if (running) {
            dress(host);
            if (!next.reads(before)) {
                NotificationManager shade = host.getSystemService(NotificationManager.class);
                if (shade != null) shade.notify(ID, shade(host));
            }
            return;
        }
        /* Raising the notice is a promise of a foreground within seconds, and a
           promise made from the background is one the system refuses: it kills
           the app rather than let it pass. The recitation sounds either way,
           and the notice waits until the reader comes back. */
        if (starting() || !inFront) return;
        try {
            asked = SystemClock.elapsedRealtime();
            host.startForegroundService(new Intent(host, AudioService.class));
        } catch (Exception e) {
            asked = 0;
        }
    }

    /** The end of listening. A start still on its way is left to arrive and to
     *  take itself down, since a service stopped before it has raised the notice
     *  it promised is killed, and the app with it. */
    static void end(Context host) {
        sound = new Sound("", "", "", false, false, 0, 0);
        if (starting()) {
            ending = true;
            return;
        }
        /* at once, and not when the service says so: a sound that begins right
           after this one raises a notice of its own */
        running = false;
        try {
            host.stopService(new Intent(host, AudioService.class));
        } catch (Exception ignored) { /* nothing was holding it */ }
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        session = new MediaSession(this, "sunnati");
        session.setCallback(new Buttons(this), new Handler(Looper.getMainLooper()));
        session.setSessionActivity(open(this));
        session.setActive(true);
    }

    @Override
    public void onDestroy() {
        running = false;
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        super.onDestroy();
    }

    /* The app swiped away takes the page with it, and the sound with the page. */
    @Override
    public void onTaskRemoved(Intent root) {
        stopSelf();
        super.onTaskRemoved(root);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        asked = 0;
        dress(this);
        try {
            startForeground(ID, shade(this));
            running = true;
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        /* stopped while the start was on its way: the notice is raised, as was
           promised, and taken down again */
        if (ending) {
            ending = false;
            running = false;
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    /** The session, in the words and the state of what is sounding. */
    private static void dress(Context c) {
        if (session == null) return;
        Sound s = sound;
        MediaMetadata.Builder about = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE, s.head)
            .putString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, s.sub)
            .putString(MediaMetadata.METADATA_KEY_TITLE, s.title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, s.sub)
            .putLong(MediaMetadata.METADATA_KEY_DURATION, s.of > 0 ? s.of : -1);
        Bitmap picture = art(c);
        if (picture != null) about.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, picture);
        session.setMetadata(about.build());

        long can = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP;
        if (s.step) can |= PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        if (s.of > 0) can |= PlaybackState.ACTION_SEEK_TO;
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(can)
            .setState(s.on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                s.of > 0 ? s.at : PlaybackState.PLAYBACK_POSITION_UNKNOWN, s.on ? 1f : 0f)
            /* from android 13 the player in the shade draws its buttons from
               here and not from the notice, and a stop is not among its own */
            .addCustomAction(new PlaybackState.CustomAction.Builder(
                STOP, c.getString(R.string.playerStop), R.drawable.player_stop).build())
            .build());
    }

    private static Notification shade(Context host) {
        /* The notice of what is playing rang the reminders' tone each time it
           was raised or reworded, on every play, pause and surah, over the very
           recitation it described. It has a quiet channel of its own now, and
           it alerts once at most. */
        AdhanReceiver.ensureChannels(host);
        Sound s = sound;
        Notification.Builder b = new Notification.Builder(host, AdhanReceiver.CHANNEL_PLAYING)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(s.head)
            .setContentText(s.sub)
            .setContentIntent(open(host))
            /* swiped away once it is paused, it is done with */
            .setDeleteIntent(PlayerButtons.press(host, STOP))
            .setOngoing(s.on)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setVisibility(Notification.VISIBILITY_PUBLIC);
        Bitmap picture = art(host);
        if (picture != null) b.setLargeIcon(picture);
        if (s.step) b.addAction(button(host, PREV, R.drawable.player_prev, R.string.playerPrev));
        b.addAction(s.on ? button(host, PAUSE, R.drawable.player_pause, R.string.playerPause)
            : button(host, PLAY, R.drawable.player_play, R.string.playerPlay));
        if (s.step) b.addAction(button(host, NEXT, R.drawable.player_next, R.string.playerNext));
        b.addAction(button(host, STOP, R.drawable.player_stop, R.string.playerStop));

        Notification.MediaStyle player = new Notification.MediaStyle();
        if (session != null) player.setMediaSession(session.getSessionToken());
        if (s.step) player.setShowActionsInCompactView(0, 1, 2);
        else player.setShowActionsInCompactView(0, 1);
        b.setStyle(player);
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    private static Notification.Action button(Context host, String key, int icon, int name) {
        return new Notification.Action.Builder(Icon.createWithResource(host, icon), host.getString(name),
            PlayerButtons.press(host, key)).build();
    }

    private static PendingIntent open(Context host) {
        return PendingIntent.getActivity(host, 0,
            new Intent(host, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* The app's own icon as a square, for the lock screen and the car. Its two
       layers are drawn half as large again as what is seen of them, which is
       how the launcher holds them under whatever shape it cuts. */
    private static Bitmap art(Context c) {
        if (art != null) return art;
        try {
            int size = 320, out = size / 4;
            Drawable icon = c.getDrawable(R.mipmap.ic_launcher);
            if (!(icon instanceof AdaptiveIconDrawable)) return null;
            Bitmap drawn = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas on = new Canvas(drawn);
            AdaptiveIconDrawable layers = (AdaptiveIconDrawable) icon;
            for (Drawable layer : new Drawable[] { layers.getBackground(), layers.getForeground() }) {
                if (layer == null) continue;
                layer.setBounds(-out, -out, size + out, size + out);
                layer.draw(on);
            }
            art = drawn;
        } catch (Exception e) {
            return null;
        }
        return art;
    }

    /** What a headset, a car, a watch or the lock screen asks of the session. */
    private static final class Buttons extends MediaSession.Callback {
        private final Context host;

        Buttons(Context host) { this.host = host; }

        @Override public void onPlay() { PlayerButtons.tell(host, PLAY); }
        @Override public void onPause() { PlayerButtons.tell(host, PAUSE); }
        @Override public void onStop() { PlayerButtons.tell(host, STOP); }
        @Override public void onSkipToNext() { PlayerButtons.tell(host, NEXT); }
        @Override public void onSkipToPrevious() { PlayerButtons.tell(host, PREV); }
        @Override public void onSeekTo(long at) { MainActivity.seek(at); }
        @Override public void onCustomAction(String action, Bundle extras) { PlayerButtons.tell(host, action); }
    }
}

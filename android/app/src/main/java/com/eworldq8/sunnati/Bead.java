package com.eworldq8.sunnati;

import android.animation.ValueAnimator;
import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.view.animation.DecelerateInterpolator;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The tasbih over whatever app is opened next, for a reader who leaves in the
 * middle of one. The page says ahead of time what it would hold
 * (docs/js/bead.js), and from then on it counts by itself: the page may be
 * asleep, or gone, and what was counted waits here until it takes it.
 *
 * It needs the phone's leave to show over other apps, which the reader gives in
 * the phone's own settings, and nothing more. It is no service and puts up no
 * notice, since android keeps an app in place for as long as such a window of
 * its own is in sight, and says so itself in a quiet line of its shade. It
 * draws, hears its own presses, and learns nothing of what is under it.
 */
final class Bead implements BeadView.Hands {

    private static final String STORE = "bead";
    private static final String INDEX = "i", COUNT = "c", LOTS = "lots", RIGHT = "right", HIGH = "high";

    /* what the page last said it is counting, where the count stands, and whether
       it is in hand: put away by the reader, it is not until he counts again */
    private static volatile String face = "";
    private static volatile int faceIndex, faceCount;
    private static volatile boolean inHand;

    /* the one that is out, or none: its views are the application's own, and go
       with it when it is put away */
    @SuppressLint("StaticFieldLeak")
    private static Bead out;

    /* ---- what the page and the activity ask ---- */

    /** Whether this phone lets an app show over the others at all: android 10
     *  and after refuse it to all apps on a phone of little memory. */
    static boolean able(Context c) {
        ActivityManager phone = c.getSystemService(ActivityManager.class);
        return Build.VERSION.SDK_INT < 29 || phone == null || !phone.isLowRamDevice();
    }

    /** Whether the reader has given his leave for it. */
    static boolean allowed(Context c) { return Settings.canDrawOverlays(c); }

    static void hold(String json) {
        face = json;
        inHand = json.length() > 0;
    }

    static void at(int index, int count) {
        faceIndex = index;
        faceCount = count;
        inHand = face.length() > 0;
    }

    /** Whether there is a tasbih in hand to go on with outside. */
    static boolean holds() { return inHand && face.length() > 0; }

    static void show(Context c) {
        if (out != null || !holds() || !able(c) || !allowed(c)) return;
        try {
            Bead made = new Bead(over(c), new JSONObject(face), faceIndex, faceCount);
            out = made;
            made.open();
        } catch (JSONException | RuntimeException e) {
            Log.w("sunnati", "the tasbih was not shown over the others", e);
            out = null;
        }
    }

    /** The reader is back in the app, where the tasbih has its own page. */
    static void hide() {
        Bead was = out;
        out = null;
        if (was == null) return;
        faceIndex = was.index;
        faceCount = was.count;
        /* still being counted on, whatever the page thought in its sleep, unless
           he put it away himself */
        if (!was.leaving) inHand = true;
        was.gone();
    }

    /** What was counted outside and waits for the page, as it reads it
     *  (fromBead), or nothing. */
    static String waiting(Context c) {
        SharedPreferences kept = store(c);
        String lots = kept.getString(LOTS, "[]");
        if ("[]".equals(lots)) return "";
        return "{\"i\":" + kept.getInt(INDEX, 0) + ",\"c\":" + kept.getInt(COUNT, 0) + ",\"on\":" + inHand + ",\"lots\":" + lots + "}";
    }

    /** The page has these. */
    static void taken(Context c, String rows) {
        if (rows.length() > 0) store(c).edit().remove(LOTS).apply();
    }

    private static SharedPreferences store(Context c) {
        return c.getApplicationContext().getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }

    /* Such a window belongs to no activity. From android 11 it has a context of
       its own, which knows the screen it stands on and hears when that turns.
       One serves every bead: android 11 allows an app five that have no window,
       each bead put away would leave one behind, and the sixth time the reader
       left the app nothing would come out. */
    @SuppressLint("StaticFieldLeak")
    private static Context screen;

    private static Context over(Context c) {
        Context app = c.getApplicationContext();
        if (Build.VERSION.SDK_INT < 30) return app;
        if (screen == null) {
            Display main = app.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
            screen = app.createDisplayContext(main).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null);
        }
        return screen;
    }

    /* ---- the one that is out ---- */

    private final Context c;
    private final WindowManager windows;
    private final JSONObject said;
    private final JSONArray phrases;
    private final BeadView view;
    private final WindowManager.LayoutParams at;
    private final float dp;
    private final int span;

    private int index, count;
    private JSONArray lots = new JSONArray();
    /* counted since the widget was last told */
    private int fresh;

    private Rect room;
    private int startX, startY;
    private ValueAnimator gliding;
    private Mark mark;
    private boolean nearMark, leaving;
    private BeadCard card;
    private long cardShut;
    private boolean swallow;

    private final Runnable widget = this::tellWidget;
    private final Runnable named = () -> name(false);

    private Bead(Context c, JSONObject said, int index, int count) throws JSONException {
        this.c = c;
        this.said = said;
        windows = c.getSystemService(WindowManager.class);
        phrases = said.getJSONArray("phrases");
        this.index = Math.max(0, Math.min(index, phrases.length() - 1));
        this.count = Math.max(0, count);
        dp = c.getResources().getDisplayMetrics().density;
        span = BeadView.span(c);
        view = new BeadView(c, this, colour("paper", 0xFFFFFDF8), colour("ink", 0xFF26689C),
            colour("soft", 0xFF55655C), colour("line", 0xFFEAE6DC), colour("accent", 0xFF26689C));
        at = window("Sunnati tasbih", span, span, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
        try { lots = new JSONArray(store(c).getString(LOTS, "[]")); } catch (JSONException e) { /* none waits */ }
    }

    @SuppressLint("RtlHardcoded") // a place on the screen, whichever way the words read
    private static WindowManager.LayoutParams window(String name, int w, int h, int flags) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(w, h,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            flags | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.LEFT;
        p.setTitle(name);
        return p;
    }

    private void open() {
        room = room();
        stand();
        name(false);
        view.count(figures(), part(), false, false);
        describe();
        view.setAlpha(0f);
        view.setScaleX(.6f);
        view.setScaleY(.6f);
        windows.addView(view, at);
        view.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(220).setInterpolator(new DecelerateInterpolator(2f)).start();
        keep();
    }

    private void gone() {
        leaving = true;
        view.removeCallbacks(named);
        view.removeCallbacks(widget);
        if (gliding != null) gliding.cancel();
        shutCard();
        if (mark != null) drop(mark);
        mark = null;
        tellWidget();
        if (view.getAlpha() == 0f) drop(view);
        else view.animate().alpha(0f).setDuration(130).withEndAction(() -> drop(view)).start();
    }

    /* the leave may be taken back while it is out, and is asked at each window */
    private boolean put(View v, WindowManager.LayoutParams p) {
        try {
            windows.addView(v, p);
            return true;
        } catch (RuntimeException e) {
            Log.w("sunnati", "not shown over the others", e);
            return false;
        }
    }

    private void drop(View v) {
        try { windows.removeView(v); } catch (IllegalArgumentException e) { /* the phone took it first */ }
    }

    /* put away by the reader: it draws in to nothing where it stands */
    private void close() {
        if (leaving) return;
        leaving = true;
        inHand = false;
        shutCard();
        if (mark != null) mark.go();
        view.animate().alpha(0f).scaleX(.3f).scaleY(.3f).setDuration(170).withEndAction(() -> {
            if (out == this) hide(); else gone();
        }).start();
    }

    /* ---- the count ---- */

    @Override
    public void pressed() {
        /* a press on the bead while its card is open puts the card away, and is
           not a tasbiha: the card may have heard of it first */
        swallow = card != null || SystemClock.uptimeMillis() - cardShut < 260;
        shutCard();
    }

    @Override
    public void counted() {
        if (swallow || leaving) { swallow = false; return; }
        count++;
        fresh++;
        boolean whole = count % target() == 0;
        feel(whole);
        view.count(figures(), part(), true, whole);
        name(whole);
        view.removeCallbacks(named);
        if (whole) view.postDelayed(named, 2200);
        owe();
        keep();
        describe();
        view.removeCallbacks(widget);
        view.postDelayed(widget, 1500);
    }

    /* Each tasbiha belongs to its own day, which may turn while it is out. */
    private void owe() {
        long now = System.currentTimeMillis();
        try {
            JSONObject last = lots.optJSONObject(lots.length() - 1);
            if (last != null && WidgetStore.key(last.getLong("at")).equals(WidgetStore.key(now))) last.put("n", last.getInt("n") + 1);
            else lots.put(new JSONObject().put("at", now).put("n", 1));
        } catch (JSONException e) {
            Log.w("sunnati", "a tasbiha was not kept", e);
        }
    }

    private void keep() {
        SharedPreferences.Editor e = store(c).edit().putInt(INDEX, index).putInt(COUNT, count);
        if (lots.length() > 0) e.putString(LOTS, lots.toString());
        e.apply();
    }

    private void next() {
        index = (index + 1) % phrases.length();
        count = 0;
        view.removeCallbacks(named);
        name(false);
        view.count(figures(), part(), false, false);
        /* the page is told of the change even if nothing is counted after it */
        if (lots.length() == 0) {
            try { lots.put(new JSONObject().put("at", System.currentTimeMillis()).put("n", 0)); } catch (JSONException e) { /* it stays as it was */ }
        }
        keep();
        describe();
        tellWidget();
        feel(false);
    }

    private String phrase(int i) { return phrases.optJSONObject(i).optString("t"); }

    private int target() { return Math.max(1, phrases.optJSONObject(index).optInt("n", 33)); }

    private float part() {
        int n = target();
        return count > 0 && count % n == 0 ? 1f : (count % n) / (float) n;
    }

    private String figures() { return WidgetStore.figures(said, String.valueOf(count)); }

    private String word(String k) {
        JSONObject words = said.optJSONObject("words");
        return words == null ? "" : words.optString(k);
    }

    private void name(boolean reached) {
        String done = word("reached");
        view.name(reached && done.length() > 0 ? done : phrase(index), reached);
    }

    private void describe() {
        view.setContentDescription(phrase(index) + " " + figures() + " / " + WidgetStore.figures(said, String.valueOf(target())));
    }

    /* the widget of the tasbih may stand on the very screen under it */
    private void tellWidget() {
        TasbihWidget.counted(c, phrase(index), count, target(), fresh);
        fresh = 0;
    }

    private int colour(String k, int otherwise) {
        try { return Color.parseColor(said.optString(k)); } catch (IllegalArgumentException e) { return otherwise; }
    }

    private void feel(boolean whole) {
        if (!said.optBoolean("buzz", true)) return;
        Vibrator v = c.getSystemService(Vibrator.class);
        if (v == null || !v.hasVibrator()) return;
        try {
            v.vibrate(whole ? VibrationEffect.createWaveform(new long[] { 0, 45, 70, 60 }, -1)
                : Build.VERSION.SDK_INT >= 29 ? VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK)
                : VibrationEffect.createOneShot(20, VibrationEffect.DEFAULT_AMPLITUDE));
        } catch (RuntimeException e) {
            Log.w("sunnati", "not felt", e);
        }
    }

    /* ---- where it stands ---- */

    /* What the bars of the phone leave of the screen: the place of a window like
       this is counted from their edge. */
    @SuppressWarnings("deprecation")
    private Rect room() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowMetrics m = windows.getCurrentWindowMetrics();
            Insets bars = m.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Rect all = m.getBounds();
            return new Rect(0, 0, all.width() - bars.left - bars.right, all.height() - bars.top - bars.bottom);
        }
        Point size = new Point();
        windows.getDefaultDisplay().getSize(size);
        return new Rect(0, 0, size.x, size.y - Math.round(24 * dp));
    }

    /* at the side and the height it was last left at, and first by the right
       thumb, a little above the middle of the screen */
    private void stand() {
        SharedPreferences kept = store(c);
        at.x = kept.getBoolean(RIGHT, true) ? room.width() - span : 0;
        at.y = Math.round(kept.getFloat(HIGH, .56f) * (room.height() - span));
    }

    private void place(float x, float y) {
        at.x = Math.round(x);
        at.y = Math.round(y);
        try { windows.updateViewLayout(view, at); } catch (IllegalArgumentException e) { /* already put away */ }
    }

    @Override
    public void turned() {
        if (leaving) return;
        shutCard();
        if (gliding != null) gliding.cancel();
        room = room();
        stand();
        place(at.x, at.y);
    }

    @Override
    public void lifted() {
        if (gliding != null) gliding.cancel();
        startX = at.x;
        startY = at.y;
        nearMark = false;
        swallow = false;
        if (mark != null) drop(mark);
        mark = new Mark(c);
        /* the finger is the bead's for as long as this is seen; said to be past
           touching, android 12 and after would show it faded */
        WindowManager.LayoutParams p = window("Sunnati tasbih, put away", mark.wide, mark.wide, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
        p.x = (room.width() - mark.wide) / 2;
        p.y = room.height() - mark.wide - Math.round(18 * dp);
        put(mark, p);
        mark.x = p.x + mark.wide / 2f;
        mark.y = p.y + mark.wide / 2f;
        mark.come();
    }

    @Override
    public void moved(float x, float y) {
        if (leaving || mark == null) return;
        float half = span / 2f;
        float toX = startX + x, toY = startY + y;
        boolean near = Math.hypot(toX + half - mark.x, toY + half - mark.y) < dp * 74;
        if (near != nearMark) {
            nearMark = near;
            mark.near(near);
            if (near) feel(false);
        }
        if (near) place(mark.x - half, mark.y - half);
        else place(Math.max(0, Math.min(toX, room.width() - span)), Math.max(0, Math.min(toY, room.height() - span)));
    }

    /* It goes to the nearer side, or to the one it was thrown at. */
    @Override
    public void dropped(boolean let, float vx, float vy) {
        if (leaving) return;
        if (let && nearMark) { close(); return; }
        if (mark != null) mark.go();
        final int fromX = at.x, fromY = at.y, low = Math.max(1, room.height() - span);
        final boolean right = fromX + span / 2f + vx * .14f > room.width() / 2f;
        final int toX = right ? room.width() - span : 0, toY = Math.round(Math.max(0, Math.min(fromY + vy * .08f, low)));
        store(c).edit().putBoolean(RIGHT, right).putFloat(HIGH, toY / (float) low).apply();
        gliding = ValueAnimator.ofFloat(0f, 1f);
        gliding.setDuration(260);
        gliding.setInterpolator(new DecelerateInterpolator(2.2f));
        gliding.addUpdateListener(v -> {
            float t = (Float) v.getAnimatedValue();
            place(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t);
        });
        gliding.start();
    }

    /* ---- what a long press opens ---- */

    @Override
    public void held() {
        if (leaving || card != null) return;
        feel(false);
        final BeadCard made = new BeadCard(c, "rtl".equals(said.optString("dir")),
            colour("paper", 0xFFFFFDF8), colour("text", 0xFF16241C), colour("accent", 0xFF26689C));
        if (phrases.length() > 1) {
            made.row(R.drawable.bead_next, word("next") + " " + phrase((index + 1) % phrases.length()), () -> { shutCard(); next(); });
        }
        made.row(R.drawable.bead_open, word("open"), () -> { shutCard(); openApp(); });
        made.row(R.drawable.bead_close, word("close"), this::close);
        made.outside(this::shutCard);

        boolean right = at.x + span / 2 > room.width() / 2;
        int most = room.width() - span + Math.round(dp * BeadView.ROOM);
        made.measure(View.MeasureSpec.makeMeasureSpec(most, View.MeasureSpec.AT_MOST),
            View.MeasureSpec.makeMeasureSpec(room.height(), View.MeasureSpec.AT_MOST));
        int w = made.getMeasuredWidth(), h = made.getMeasuredHeight(), lap = Math.round(dp * BeadView.ROOM);
        WindowManager.LayoutParams p = window("Sunnati tasbih, card", w, h,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH);
        p.x = right ? at.x + lap - w : at.x + span - lap;
        p.y = Math.max(0, Math.min(at.y + (span - h) / 2, room.height() - h));
        if (!put(made, p)) return;
        card = made;
        made.come(right ? w : 0, at.y + span / 2f - p.y);
        view.postDelayed(() -> { if (card == made) shutCard(); }, 8000);
    }

    /** The card had come up over what was a press after all: it goes, and stands
     *  in the way of no press after this one. */
    @Override
    public void notHeld() {
        shutCard();
        cardShut = 0;
    }

    private void shutCard() {
        if (card == null) return;
        drop(card);
        card = null;
        cardShut = SystemClock.uptimeMillis();
    }

    private void openApp() {
        c.startActivity(new Intent(c, MainActivity.class).putExtra("kind", "widgetTasbih")
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
    }

    /* ---- the mark it is dropped on to be put away ---- */

    private final class Mark extends View {
        final int wide = Math.round(dp * 84);
        float x, y;
        private final Paint disc = new Paint(Paint.ANTI_ALIAS_FLAG), lines = new Paint(Paint.ANTI_ALIAS_FLAG);

        Mark(Context c) {
            super(c);
            disc.setColor(0xE0161C20);
            lines.setColor(0xFFFFFFFF);
            lines.setStrokeWidth(dp * 2.4f);
            lines.setStrokeCap(Paint.Cap.ROUND);
        }

        @Override
        protected void onDraw(Canvas g) {
            float m = getWidth() / 2f, a = dp * 8;
            g.drawCircle(m, m, dp * 29, disc);
            g.drawLine(m - a, m - a, m + a, m + a, lines);
            g.drawLine(m + a, m - a, m - a, m + a, lines);
        }

        void come() {
            setAlpha(0f);
            setScaleX(.7f);
            setScaleY(.7f);
            animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(160).start();
        }

        void near(boolean yes) { animate().scaleX(yes ? 1.36f : 1f).scaleY(yes ? 1.36f : 1f).setDuration(140).start(); }

        void go() {
            final Mark me = this;
            animate().alpha(0f).scaleX(.7f).scaleY(.7f).setDuration(150).withEndAction(() -> {
                if (mark != me) return;
                mark = null;
                drop(me);
            }).start();
        }
    }
}

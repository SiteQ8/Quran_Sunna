package com.eworldq8.sunnati;

import android.animation.TimeInterpolator;
import android.animation.ValueAnimator;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;

import java.util.Collections;
import java.util.function.Consumer;

/**
 * The bead of the tasbih that stands over other apps (Bead): the count, the
 * dhikr under it, and a ring round the two that fills to the target. A press
 * anywhere on it counts, and is answered at once: it sinks under the finger,
 * the figure rolls, the ring moves on and a wave goes out from the count.
 */
@SuppressLint("ViewConstructor") // made by hand, and never from a layout
final class BeadView extends View {

    /** What a finger does with it. */
    interface Hands {
        void pressed();
        void counted();
        void held();
        void notHeld();
        void lifted();
        void moved(float x, float y);
        void dropped(boolean let, float vx, float vy);
        void turned();
    }

    /* in dp: the bead, the room round it that its shadow falls on, how far below
       it the shadow lies, and the ring */
    static final float SIZE = 88f, ROOM = 10f;
    private static final float LOW = 2.5f, RING = 39f, BAND = 5f;

    /* how far a thumb may slip in the middle of a press before it is a drag: a
       tasbih is counted while walking too, and a count must not turn into a move */
    private static final float SLIP = 14f;
    private static final long HOLD_MS = 520;

    private static final TimeInterpolator OUT = new DecelerateInterpolator(1.8f);

    private final float dp;
    private final Hands hands;
    private final int ink, soft;
    private final Paint shade = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint paper = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint rail = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint arc = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint wave = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint figures = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final TextPaint letters = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final RectF round = new RectF();

    private String count = "", before = "", name = "";
    private String[] lines = new String[0];
    private boolean strong;
    private float part, full = 1f, roll = 1f, spread = 1f;
    private boolean loud;
    private ValueAnimator filling, rolling, spreading;

    private float fromX, fromY;
    private boolean dragging, holding;
    private VelocityTracker speed;
    private final Runnable hold = this::holdOn;

    BeadView(Context c, Hands hands, int paperColour, int ink, int soft, int line, int accent) {
        super(c);
        this.hands = hands;
        this.ink = ink;
        this.soft = soft;
        dp = c.getResources().getDisplayMetrics().density;
        shade.setShader(new RadialGradient(0, dp * LOW, dp * (SIZE / 2 + ROOM - LOW),
            new int[] { 0x5C000000, 0x5C000000, 0x29000000, 0 }, new float[] { 0, .76f, .89f, 1 }, Shader.TileMode.CLAMP));
        paper.setColor(paperColour);
        for (Paint p : new Paint[] { rail, arc, wave }) {
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(dp * BAND);
            p.setStrokeCap(Paint.Cap.ROUND);
        }
        rail.setColor(line);
        arc.setColor(accent);
        wave.setColor(accent);
        round.set(-dp * RING, -dp * RING, dp * RING, dp * RING);
        figures.setTextAlign(Paint.Align.CENTER);
        figures.setFontFeatureSettings("'tnum'");
        letters.setTextAlign(Paint.Align.CENTER);
        setClickable(true);
        setLongClickable(true);
        /* a reader who hears the screen is told each count as it changes */
        setAccessibilityLiveRegion(ACCESSIBILITY_LIVE_REGION_POLITE);
    }

    /** The room it takes on the screen, shadow and all, in pixels. */
    static int span(Context c) {
        return Math.round(c.getResources().getDisplayMetrics().density * (SIZE + 2 * ROOM));
    }

    /* ---- what it says ---- */

    /** The dhikr under the count, or that the target is reached. */
    void name(String text, boolean strong) {
        if (text.equals(name) && strong == this.strong) return;
        name = text;
        this.strong = strong;
        letters.setTypeface(WidgetText.face(getContext(), WidgetText.SEMIBOLD, WidgetText.arabicLetters(text)));
        fit();
        invalidate();
    }

    /** The count and how much of the target it is. With moves, it is one more
     *  than what stood there; loud is the one that reached the target. */
    void count(String text, float to, boolean moves, boolean loud) {
        before = count;
        count = text;
        figures.setTypeface(WidgetText.face(getContext(), WidgetText.SEMIBOLD, WidgetText.arabicLetters(text)));
        if (filling != null) filling.cancel();
        /* another round begins the ring again, as the thumb does on the beads */
        final float from = moves && to > part ? full : 0f;
        part = to;
        if (!moves) {
            full = to;
            invalidate();
            return;
        }
        filling = run(filling, 210, t -> full = from + (to - from) * t);
        rolling = run(rolling, 170, t -> roll = t);
        this.loud = loud;
        spreading = run(spreading, loud ? 700 : 430, t -> spread = t);
    }

    private ValueAnimator run(ValueAnimator last, long ms, Consumer<Float> step) {
        if (last != null) last.cancel();
        ValueAnimator a = ValueAnimator.ofFloat(0f, 1f);
        a.setDuration(ms);
        a.setInterpolator(OUT);
        a.addUpdateListener(v -> {
            step.accept((Float) v.getAnimatedValue());
            invalidate();
        });
        step.accept(0f);
        a.start();
        return a;
    }

    /* The words stand in one line if they can, or in two with the shorter below,
       where the circle narrows, each at the largest size that leaves no word
       broken. What is longer than that, a dhikr of the reader's own, ends in dots. */
    private void fit() {
        float one = 0;
        for (float size = 11.5f; size >= 7.5f && one == 0; size -= .5f) {
            letters.setTextSize(dp * size);
            if (letters.measureText(name) <= dp * 60) one = size;
        }
        for (float size = 10.5f; size >= 8f && size > one; size -= .5f) {
            letters.setTextSize(dp * size);
            int cut = cut();
            if (cut > 0 && letters.measureText(name, cut + 1, name.length()) <= dp * 53) {
                lines = new String[] { name.substring(0, cut), name.substring(cut + 1) };
                return;
            }
        }
        letters.setTextSize(dp * (one > 0 ? one : 8.5f));
        if (one > 0) { lines = new String[] { name }; return; }
        int cut = cut();
        lines = cut > 0
            ? new String[] { name.substring(0, cut), dots(name.substring(cut + 1), 53) }
            : new String[] { dots(name, 58) };
    }

    /* the last space the first line can end at */
    private int cut() {
        int cut = -1;
        for (int i = name.indexOf(' '); i > 0; i = name.indexOf(' ', i + 1)) {
            if (letters.measureText(name, 0, i) > dp * 60) break;
            cut = i;
        }
        return cut;
    }

    private String dots(String text, float wide) {
        return TextUtils.ellipsize(text, letters, dp * wide, TextUtils.TruncateAt.END).toString();
    }

    /* ---- how it is drawn ---- */

    @Override
    protected void onMeasure(int w, int h) {
        int span = span(getContext());
        setMeasuredDimension(span, span);
    }

    @Override
    protected void onDraw(Canvas g) {
        g.save();
        g.translate(getWidth() / 2f, getHeight() / 2f);
        g.drawCircle(0, dp * LOW, dp * (SIZE / 2 + ROOM - LOW), shade);
        g.drawCircle(0, 0, dp * SIZE / 2, paper);
        g.drawCircle(0, 0, dp * RING, rail);
        if (full > 0) g.drawArc(round, -90, 360 * Math.min(1f, full), false, arc);

        boolean two = lines.length > 1;
        float middle = dp * (two ? -12.5f : -7.5f);
        if (spread < 1) {
            wave.setAlpha(Math.round(255 * (loud ? .75f : .42f) * (1 - spread)));
            wave.setStrokeWidth(dp * (1 + (loud ? 6 : 3.5f) * (1 - spread)));
            g.drawCircle(0, middle * (1 - spread), dp * (12 + 25 * spread), wave);
        }

        float size = (count.length() > 3 ? 20 : count.length() > 2 ? 26 : 31) * (two ? .87f : 1f);
        float base = middle + dp * size * .35f;
        figures.setTextSize(dp * size);
        figures.setColor(ink);
        if (roll < 1) {
            figures.setAlpha(Math.round(255 * (1 - roll)));
            g.drawText(before, 0, base - dp * 11 * roll, figures);
            figures.setAlpha(Math.round(255 * roll));
        }
        g.drawText(count, 0, base + dp * 11 * (1 - roll), figures);

        letters.setColor(strong ? ink : soft);
        float step = letters.getTextSize() * 1.22f;
        float y = dp * (two ? 14.5f : 17.5f) - (lines.length - 1) * step / 2 + letters.getTextSize() * .33f;
        for (int i = 0; i < lines.length; i++) g.drawText(lines[i], 0, y + i * step, letters);
        g.restore();
    }

    /* ---- the finger ---- */

    private void sink(boolean down) {
        animate().scaleX(down ? .92f : 1f).scaleY(down ? .92f : 1f)
            .setDuration(down ? 60 : 190)
            .setInterpolator(down ? OUT : new OvershootInterpolator(1.6f)).start();
    }

    /* its speed is measured on the glass, since the bead moves under the finger */
    private void follow(MotionEvent e) {
        if (speed == null) speed = VelocityTracker.obtain();
        MotionEvent there = MotionEvent.obtain(e);
        there.setLocation(e.getRawX(), e.getRawY());
        speed.addMovement(there);
        there.recycle();
    }

    private void letGo(boolean let) {
        speed.computeCurrentVelocity(1000);
        hands.dropped(let, let ? speed.getXVelocity() : 0, let ? speed.getYVelocity() : 0);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        follow(e);
        float x = e.getRawX() - fromX, y = e.getRawY() - fromY;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                fromX = e.getRawX();
                fromY = e.getRawY();
                dragging = false;
                holding = false;
                sink(true);
                hands.pressed();
                postDelayed(hold, HOLD_MS);
                return true;
            case MotionEvent.ACTION_MOVE:
                /* a finger that rests on it rolls a little, and is given twice the
                   room. Drawn further it means to carry the bead, as an icon is
                   held and then moved, and the card that came makes way. */
                float room = dp * SLIP * (holding ? 2 : 1), far = (float) Math.hypot(x, y);
                if (!dragging && far > room) {
                    if (holding) hands.notHeld();
                    holding = false;
                    dragging = true;
                    removeCallbacks(hold);
                    sink(false);
                    hands.lifted();
                    /* the slip itself is left out, so that it sets off from where
                       it stands with no leap to the finger */
                    fromX += x * room / far;
                    fromY += y * room / far;
                    x = e.getRawX() - fromX;
                    y = e.getRawY() - fromY;
                }
                if (dragging) hands.moved(x, y);
                return true;
            case MotionEvent.ACTION_UP:
                removeCallbacks(hold);
                sink(false);
                /* where it was let go of may be past where it was last seen */
                if (dragging) { hands.moved(x, y); letGo(true); }
                else if (!holding) performClick();
                /* by the finger's own clock it was a press: the phone was late,
                   busy with the app that has just been left, and a tasbiha is
                   not to be lost to that */
                else if (e.getEventTime() - e.getDownTime() < HOLD_MS) { hands.notHeld(); performClick(); }
                still();
                return true;
            case MotionEvent.ACTION_CANCEL:
                removeCallbacks(hold);
                sink(false);
                if (dragging) letGo(false);
                still();
                return true;
            default:
                return true;
        }
    }

    private void still() {
        if (speed != null) speed.recycle();
        speed = null;
    }

    private void holdOn() {
        holding = true;
        sink(false);
        hands.held();
    }

    @Override
    public boolean performClick() {
        super.performClick();
        hands.counted();
        return true;
    }

    @Override
    public boolean performLongClick() {
        hands.held();
        return true;
    }

    /* It stands at the side of the screen, where a finger drawn inwards means a
       step back on phones without buttons: on the bead it moves the bead. */
    @Override
    protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        super.onSizeChanged(w, h, oldW, oldH);
        if (Build.VERSION.SDK_INT >= 29) setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, 0, w, h)));
    }

    @Override
    protected void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        hands.turned();
    }
}

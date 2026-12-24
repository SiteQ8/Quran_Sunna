package com.eworldq8.sunnati.watch;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.text.LineBreaker;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.view.View;

/**
 * The qibla: an arrow that stands upright when the top of the watch faces it.
 * The needle points at the magnetic north, and how far that is from the true
 * one is known from the place the phone handed over, so the watch asks for no
 * place of its own.
 */
public final class QiblaActivity extends Screen implements SensorEventListener {
    private SensorManager needles;
    private Rose rose;
    private float off;
    private boolean facing;

    @Override
    protected void build() {
        needles = getSystemService(SensorManager.class);
        off = Double.isNaN(d.lat) || Double.isNaN(d.lng) ? 0
            : new GeomagneticField((float) d.lat, (float) d.lng, 0, System.currentTimeMillis()).getDeclination();
        rose = new Rose(this, d);
        setContentView(rose);
    }

    @Override
    protected void onResume() {
        super.onResume();
        Sensor needle = needles == null ? null : needles.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (needle != null) needles.registerListener(this, needle, SensorManager.SENSOR_DELAY_UI);
    }

    @Override
    protected void onPause() {
        if (needles != null) needles.unregisterListener(this);
        super.onPause();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        float[] turned = new float[9], lies = new float[3];
        SensorManager.getRotationMatrixFromVector(turned, event.values);
        SensorManager.getOrientation(turned, lies);
        double heading = Math.toDegrees(lies[0]) + off;
        float turn = (float) (((d.qibla - heading) % 360 + 540) % 360 - 180);
        boolean now = Math.abs(turn) < 5;
        if (now && !facing) Kit.feel(this, true);
        facing = now;
        rose.turn(turn, now);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    private static final class Rose extends View {
        private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF ring = new RectF();
        private final Path arrow = new Path();
        private final Handed d;
        private StaticLayout[] says;
        private float turn = Float.NaN;
        private boolean facing;

        Rose(Context c, Handed d) {
            super(c);
            this.d = d;
            ink.setStrokeCap(Paint.Cap.ROUND);
            ink.setStrokeJoin(Paint.Join.ROUND);
            setContentDescription(d.word("qibla") + " " + d.word("turn"));
        }

        void turn(float to, boolean now) {
            /* the needle trembles by nature, so the arrow goes part of the way
               at each word of it, and the short way round */
            float by = Float.isNaN(turn) ? 0 : ((to - turn) % 360 + 540) % 360 - 180;
            turn = Float.isNaN(turn) ? to : turn + by * 0.25f;
            if (now != facing) setContentDescription(d.word("qibla") + " " + d.word(now ? "facing" : "turn"));
            facing = now;
            invalidate();
        }

        @Override
        protected void onSizeChanged(int w, int h, int was, int tall) {
            float size = Math.min(w, h), r = size / 2 - Kit.dp(getContext(), 5.5f), a = size * 0.2f;
            float cx = w / 2f, cy = h / 2f, ay = cy - size * 0.1f;
            ring.set(cx - r, cy - r, cx + r, cy + r);
            arrow.reset();
            arrow.moveTo(cx, ay - a);
            arrow.lineTo(cx + a * 0.72f, ay + a * 0.86f);
            arrow.lineTo(cx, ay + a * 0.42f);
            arrow.lineTo(cx - a * 0.72f, ay + a * 0.86f);
            arrow.close();
            says = new StaticLayout[] { said("turn", size, Kit.QUIET, false), said("facing", size, Kit.GOLD, true) };
        }

        /* no wider than the glass is so low, and smaller if it is long */
        private StaticLayout said(String key, float size, int colour, boolean strong) {
            String text = d.word(key);
            TextPaint word = new TextPaint(Paint.ANTI_ALIAS_FLAG);
            word.setTypeface(Kit.face(getContext(), d.rtl, strong));
            word.setColor(colour);
            for (float sp = 14; ; sp -= 0.5f) {
                word.setTextSize(Kit.sp(getContext(), sp));
                StaticLayout set = StaticLayout.Builder.obtain(text, 0, text.length(), word, Math.round(size * 0.66f))
                    .setAlignment(Layout.Alignment.ALIGN_CENTER)
                    .setTextDirection(d.rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                    .setIncludePad(false)
                    .setBreakStrategy(LineBreaker.BREAK_STRATEGY_BALANCED)
                    .build();
                if (set.getHeight() <= size * 0.24f || sp <= 9) return set;
            }
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float size = Math.min(getWidth(), getHeight()), cx = getWidth() / 2f, cy = getHeight() / 2f;
            ink.setStyle(Paint.Style.STROKE);
            ink.setStrokeWidth(Kit.dp(getContext(), 5));
            ink.setColor(facing ? Kit.GOLD : Kit.TRACK);
            canvas.drawOval(ring, ink);
            /* the top of the watch, where the arrow is to stand */
            ink.setColor(Kit.GOLD);
            canvas.drawArc(ring, -94, 8, false, ink);

            canvas.save();
            canvas.rotate(Float.isNaN(turn) ? 0 : turn, cx, cy - size * 0.1f);
            ink.setStyle(Paint.Style.FILL_AND_STROKE);
            ink.setStrokeWidth(Kit.dp(getContext(), 2));
            ink.setColor(facing ? Kit.GOLD : Kit.WHITE);
            ink.setAlpha(Float.isNaN(turn) ? 80 : 255);
            canvas.drawPath(arrow, ink);
            canvas.restore();

            StaticLayout now = says[facing ? 1 : 0];
            canvas.save();
            canvas.translate(cx - now.getWidth() / 2f, cy + size * 0.13f);
            now.draw(canvas);
            canvas.restore();
        }
    }
}

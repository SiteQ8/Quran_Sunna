package com.eworldq8.sunnati.watch;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.text.LineBreaker;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.view.View;

/**
 * A ring that fills from the top the way a clock goes, and lines set one under
 * the other in its middle, each no wider than the circle is where it stands. A
 * line that is too long is written smaller before it is cut.
 */
final class Dial extends View {
    static final class Line {
        final String text;
        final float sp;
        final boolean strong;
        final int ink, rows;

        Line(String text, float sp, boolean strong, int ink, int rows) {
            this.text = text;
            this.sp = sp;
            this.strong = strong;
            this.ink = ink;
            this.rows = rows;
        }
    }

    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final boolean rtl;
    private float part;
    private int foot;
    private boolean more;
    private Line[] lines = new Line[0];

    Dial(Context c) { this(c, true); }

    Dial(Context c, boolean rtl) {
        super(c);
        this.rtl = rtl;
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeCap(Paint.Cap.ROUND);
    }

    /** What is kept free at the foot, for buttons that stand there. */
    void foot(int px) { foot = px; }

    /** A small sign at the foot that there is more under it. */
    void more() { more = true; }

    void show(float part, Line... lines) {
        this.part = part;
        this.lines = lines;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float wide = Kit.dp(getContext(), 5), size = Math.min(getWidth(), getHeight());
        float in = wide / 2 + Kit.dp(getContext(), 3), cx = getWidth() / 2f, cy = getHeight() / 2f, r = size / 2 - in;
        box.set(cx - r, cy - r, cx + r, cy + r);
        ring.setStrokeWidth(wide);
        ring.setColor(Kit.TRACK);
        canvas.drawOval(box, ring);
        if (part > 0) {
            ring.setColor(Kit.GOLD);
            canvas.drawArc(box, -90, 360 * Math.min(1, part), false, ring);
        }

        if (more) {
            float side = Kit.dp(getContext(), 6), low = cy + r - Kit.dp(getContext(), 14);
            ring.setStrokeWidth(Kit.dp(getContext(), 2));
            ring.setColor(Kit.QUIET);
            canvas.drawLine(cx - side, low - side * 0.6f, cx, low, ring);
            canvas.drawLine(cx, low, cx + side, low - side * 0.6f, ring);
        }

        /* the lines are set twice: once to know how tall they are together, and
           then each to the width the circle has where it falls */
        float room = r - wide / 2 - Kit.dp(getContext(), 7);
        float top = cy - room, bottom = foot > 0 ? getHeight() - foot : cy + room, scale = 1, tall = 0;
        for (int again = 0; again < 6; again++) {
            tall = 0;
            for (Line line : lines) tall += set(line, Math.round(room * 1.72f), scale).getHeight();
            if (tall <= (bottom - top) * 0.96f) break;
            scale *= 0.92f;
        }
        float y = (top + bottom - tall) / 2;
        for (Line line : lines) {
            StaticLayout own = set(line, Math.round(room * 1.72f), scale);
            float far = Math.max(Math.abs(y + own.getHeight() * 0.2f - cy), Math.abs(y + own.getHeight() * 0.8f - cy));
            int chord = Math.round(2 * (float) Math.sqrt(Math.max(room * room * 0.1f, room * room - far * far)));
            StaticLayout fit = set(line, Math.min(chord, Math.round(room * 1.9f)), scale);
            canvas.save();
            canvas.translate(cx - fit.getWidth() / 2f, y + (own.getHeight() - fit.getHeight()) / 2f);
            fit.draw(canvas);
            canvas.restore();
            y += own.getHeight();
        }
    }

    private StaticLayout set(Line line, int wide, float scale) {
        TextPaint ink = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        ink.setTypeface(Kit.face(getContext(), rtl, line.strong));
        ink.setColor(line.ink);
        /* figures of one width, so a clock running down does not tremble */
        ink.setFontFeatureSettings("tnum");
        float full = Kit.sp(getContext(), line.sp) * scale, size = full;
        while (true) {
            ink.setTextSize(size);
            StaticLayout set = StaticLayout.Builder.obtain(line.text, 0, line.text.length(), ink, Math.max(1, wide))
                .setAlignment(Layout.Alignment.ALIGN_CENTER)
                .setTextDirection(rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                .setIncludePad(false)
                .setBreakStrategy(LineBreaker.BREAK_STRATEGY_BALANCED)
                .build();
            if (size <= full * 0.55f || (set.getLineCount() <= line.rows && widest(set) <= wide)) return set;
            size *= 0.94f;
        }
    }

    private static float widest(StaticLayout set) {
        float wide = 0;
        for (int i = 0; i < set.getLineCount(); i++) wide = Math.max(wide, set.getLineWidth(i));
        return wide;
    }
}

package com.eworldq8.sunnati;

import android.content.Context;

/**
 * The line to a watch, in a package built without one. Only Google's library
 * reaches a watch from a phone, and a package that needs nothing else goes on
 * having nothing in it but the platform. A build that asks for the watch
 * (-Pwear) takes the class of the same name in android/watchlink instead.
 */
public final class WatchLink {
    /** Told on the main thread: a watch has the app, or something came from it. */
    public interface Ears {
        void found();
        void counted();
    }

    private WatchLink() { }

    public static void start(Context c, Ears ears) { }

    public static void send(Context c, String json) { }

    public static String waiting(Context c) { return ""; }

    public static void taken(Context c, String rows) { }
}

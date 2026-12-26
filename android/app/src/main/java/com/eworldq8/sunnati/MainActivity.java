package com.eworldq8.sunnati;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.content.IntentFilter;
import android.app.DownloadManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Environment;
import android.widget.FrameLayout;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.content.res.Configuration;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import android.util.Rational;
import android.graphics.Insets;
import android.graphics.drawable.Icon;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.ArrayList;

/**
 * The app owns the page: it is shown in a web view inside this process, with
 * a bridge the page calls for what only the app can do, notifying, ringing at
 * prayer times and sharing pictures. No other browser is involved, so nothing
 * is delegated, no other app announces itself, and one permission covers all.
 */
public class MainActivity extends Activity {

    static final String SITE = "https://sunnati.3li.info/";
    private static final int ASK_NOTIFICATIONS = 7;
    private static final int ASK_LOCATION = 8;
    private static final int ASK_MICROPHONE = 9;

    private WebView web;
    private FrameLayout root;
    private SplashView splash;
    private boolean splashGone;
    volatile boolean sounding;
    /* Whether the activity is between onResume and onPause. A foreground
       service may only be promised from the foreground: promised from the
       background, startForeground throws and the system kills the app for a
       promise it could not keep. */
    volatile boolean inFront;
    private OnBackInvokedCallback back;
    private GeolocationPermissions.Callback pendingLocation;
    private String pendingLocationOrigin;
    private PermissionRequest pendingMicrophone;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        holdUpright(getResources().getConfiguration());
        web = new WebView(this);
        /* the same as the iPhone wrapper, so the two feel alike */
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        /* nor does the page stretch after the finger past its top or its end,
           which android draws over a web view of its own accord */
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        /* the words are drawn at the size the app's own setting asks for, as
           on the iPhone, not grown by the phone's font size behind its back */
        s.setTextZoom(100);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setUserAgentString(s.getUserAgentString() + " SunnatiApp/" + BuildConfig.VERSION_NAME);
        web.addJavascriptInterface(new Bridge(this), "SunnatiApp");
        /* A trial build answers to the developer tools, which is how it is tried
           on an emulator (tools/android/try.mjs). One from a store does not. */
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        /* A web view swallows a download unless the app takes it, so a file the
           page hands over is passed to the phone's own downloader rather than
           vanishing without a word. */
        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String agent, String disposition, String mime, long size) {
                try {
                    DownloadManager.Request ask = new DownloadManager.Request(Uri.parse(url));
                    ask.setMimeType(mime);
                    ask.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    ask.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, disposition, mime));
                    DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (manager != null) manager.enqueue(ask);
                } catch (Exception e) {
                    Log.w("sunnati", "download not taken", e);
                }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            /* the app's own pages stay in; any other site opens in the phone's browser */
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("sunnati.3li.info".equals(url.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (Exception e) { Log.w("sunnati", "no browser for " + url); }
                return true;
            }

            /* A page opened again in its own place, in another language or after
               an update, begins its steps anew. The steps before it belong to a
               page that is gone, and a step back to one of them opened the app a
               third time and cut what was sounding, rather than leaving. The
               finish is told of every step within the page too, so the start is
               what says that one was opened. */
            private String place = "";
            private boolean again;

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                String at = url.replaceAll("[?#].*$", "");
                again = at.equals(place);
                place = at;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (again) view.clearHistory();
                again = false;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingLocation = callback;
                pendingLocationOrigin = origin;
                requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION }, ASK_LOCATION);
            }

            /* The microphone, for a reader who recites from memory, and nothing
               else a page can ask for: android's own question first, the first
               time he begins, and then the page is told. */
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String[] asked = request.getResources();
                if (!"sunnati.3li.info".equals(request.getOrigin().getHost())
                        || asked.length != 1 || !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(asked[0])) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(asked);
                    return;
                }
                if (pendingMicrophone != null) pendingMicrophone.deny();
                pendingMicrophone = request;
                requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, ASK_MICROPHONE);
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (request == pendingMicrophone) pendingMicrophone = null;
            }
        });
        /* The clock, the battery and the signal stay where the reader expects
           them, and the app sits beneath that bar rather than under it, so no
           word and no camera cutout ever falls on the page. The page is put
           inside a frame that the framework itself insets: asking the web view
           to do it by hand did not hold on every version of android. */
        root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        root.setBackgroundColor(dark ? 0xFF10161A : 0xFFF6F4EE);
        root.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        splash = new SplashView(this);
        splashShownAt = android.os.SystemClock.uptimeMillis();
        splashHold = firstOpenToday() ? SPLASH_HOLD_MS : SPLASH_BRIEF_MS;
        root.addView(splash, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        shown = new WeakReference<>(this);
        root.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override
            public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) {
                if (small) shrink();
                /* the size the page has on the whole screen, taken only while it
                   is sure to stand there: android 11 lays it out at the size of
                   the window before it says that there is one */
                else if (onScreen && !isInPictureInPictureMode()) { pageWidth = web.getWidth(); pageHeight = web.getHeight(); }
            }
        });
        web.setFitsSystemWindows(false);
        drawEdgeToEdge();
        dressSystemBars();
        keepKeyboardClear(root);
        /* the splash never outstays its welcome, however slow the page is */
        root.postDelayed(new Runnable() {
            @Override public void run() { dismissSplash(); }
        }, 4000);

        try {
            AdhanReceiver.ensureChannels(this);
            AdhanScheduler.scheduleNext(this);
            SalawatScheduler.scheduleNext(this);
            QiyamScheduler.scheduleNext(this);
            NoteScheduler.scheduleNext(this);
        } catch (Exception e) {
            Log.w("sunnati", "adhan setup skipped", e);
        }
        if (Build.VERSION.SDK_INT >= 33
            && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, ASK_NOTIFICATIONS);
        }
        listenForBack();
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(presses, new IntentFilter(PRESS), Context.RECEIVER_NOT_EXPORTED);
        if (savedInstanceState == null) web.loadUrl(target(getIntent()));
        else web.restoreState(savedInstanceState);
    }

    /** A shortcut or a link into the app carries its own address; anything else opens the front. */
    private String target(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        /* the host and the scheme both: a link is the site's over https, or
           it is not followed at all */
        if (data != null && "https".equals(data.getScheme()) && "sunnati.3li.info".equals(data.getHost())) {
            return data.toString();
        }
        /* A tapped notification says which reminder it was, and the site is
           opened on that subject: a friday night reminder that opens the app
           and then says nothing more about friday night has wasted the tap. */
        String kind = intent == null ? null : intent.getStringExtra("kind");
        if (kind != null && kind.length() > 0) return SITE + "?from=" + Uri.encode(kind);
        return SITE;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri data = intent.getData();
        if (data != null && "https".equals(data.getScheme()) && "sunnati.3li.info".equals(data.getHost())
                && web != null) web.loadUrl(data.toString());
        /* the app was already running when the notification was tapped, so the
           page is told rather than reloaded */
        else if (web != null) {
            String kind = intent.getStringExtra("kind");
            if (kind != null && kind.length() > 0) {
                web.evaluateJavascript(
                    "window.App && App.helpers && App.helpers.cameFrom && App.helpers.cameFrom('"
                    + kind.replaceAll("[^a-zA-Z0-9]", "") + "')", null);
            }
        }
        tellPage("App.helpers.showDueSheets()");
    }

    /* A foldable opens to a screen as wide as a tablet's and folds back to a
       phone's. Unfolding or folding used to rebuild the activity, since the
       change of the smallest width and of the layout was not declared, and the
       page reloaded, a recitation stopped and the place in the mushaf was lost.
       Now the web view only lays itself out again. The page is held upright on
       a phone, and turns freely on the inner screen, where a portrait lock
       letterboxes it into a strip. */
    static boolean wide(Configuration c) {
        return c != null && c.smallestScreenWidthDp >= 600;
    }

    private void holdUpright(Configuration c) {
        int want = wide(c) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        if (getRequestedOrientation() != want) setRequestedOrientation(want);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        /* the small window is narrower than any phone, and says nothing of the
           screen it stands on */
        if (!isInPictureInPictureMode()) holdUpright(c);
    }

    /* ---- what is pressed outside the app ---- */

    /* the page, for a button of the shade, a headset, a car or the small window */
    private static WeakReference<MainActivity> shown = new WeakReference<>(null);

    /** Hands a key to the page that holds the sound, or says there is none. A
     *  page kept on the phone from before it had one door for them all has the
     *  two it had then. */
    static boolean press(String key) {
        MainActivity app = shown.get();
        if (app == null || app.web == null) return false;
        app.tellPage("(App.helpers.mediaKey||function(k){k==='stop'?App.helpers.stopAudio():App.helpers.togglePlay()})('"
            + key.replaceAll("[^a-z]", "") + "')");
        return true;
    }

    /** A place chosen on the lock screen, in milliseconds. */
    static void seek(long at) {
        MainActivity app = shown.get();
        if (app != null) app.tellPage("App.helpers.mediaSeek(" + at + ")");
    }

    /* ---- the small window ----
       Leaving the app while a recitation is sounding, or in the middle of a
       tasbih, keeps it in sight in a small window of the system's own. The page
       says ahead of time what the window would hold, its shape and its buttons,
       and draws what stands in it (js/float.js); here the window is opened, the
       page is fitted into it, and its buttons are handed back to the page. */

    /* Its buttons speak to the app itself. A receiver named in the manifest is
       given one press at a time, and the next only once the phone has heard that
       the last is done: a tasbih counted quickly stood in line, half a second
       behind the finger. Before android 13 one made here would answer to any
       other app too, so there they go by the manifest (PlayerButtons). */
    private static final String PRESS = "com.eworldq8.sunnati.PRESS";
    private final BroadcastReceiver presses = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent intent) {
            String key = intent == null ? null : intent.getStringExtra("key");
            if (key != null) press(key);
        }
    };

    private PendingIntent pressHere(String key) {
        if (Build.VERSION.SDK_INT < 33) return PlayerButtons.press(this, key);
        return PendingIntent.getBroadcast(this, key.hashCode(),
            new Intent(PRESS).setPackage(getPackageName()).putExtra("key", key).addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* what the page last asked the window to hold, or nothing */
    private JSONObject held;
    private boolean small;
    /* the app is the one on the screen, and is not on its way into the window */
    private boolean onScreen;
    private int pageWidth, pageHeight;
    /* when the app itself last opened something over the page */
    private volatile long sentOut;

    static boolean canFloat(Context c) {
        return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    void floatWith(String json) {
        JSONObject next = null;
        try { if (json.length() > 0) next = new JSONObject(json); } catch (Exception e) { Log.w("sunnati", "window not read", e); }
        held = next;
        if (!canFloat(this)) return;
        try { setPictureInPictureParams(window()); } catch (Exception e) { Log.w("sunnati", "window not set", e); }
    }

    private PictureInPictureParams window() {
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder();
        ArrayList<RemoteAction> menu = new ArrayList<>();
        ArrayList<RemoteAction> always = new ArrayList<>();
        if (held != null) {
            b.setAspectRatio(new Rational(Math.max(1, held.optInt("w", 16)), Math.max(1, held.optInt("h", 9))));
            JSONArray acts = held.optJSONArray("acts");
            for (int i = 0; acts != null && i < acts.length(); i++) {
                JSONObject act = acts.optJSONObject(i);
                if (act == null) continue;
                String name = act.optString("n");
                RemoteAction button = new RemoteAction(Icon.createWithResource(this, iconOf(act.optString("i"))),
                    name, name, pressHere(act.optString("k").replaceAll("[^a-z]", "")));
                menu.add(button);
                if (act.optBoolean("over")) always.add(button);
            }
        }
        b.setActions(menu);
        /* from android 12 the system opens the window itself as the reader
           leaves, which also catches the gesture that android 11 did not */
        if (Build.VERSION.SDK_INT >= 31) {
            b.setAutoEnterEnabled(held != null);
            b.setSeamlessResizeEnabled(false);
        }
        standAlways(b, always);
        return b.build();
    }

    /* From the second quarterly release of android 17 a button may stand on the
       window without being called up by a tap, which is what a tasbih needs. It
       is asked for by name, since the app is built against android 16. */
    private void standAlways(PictureInPictureParams.Builder b, ArrayList<RemoteAction> always) {
        if (Build.VERSION.SDK_INT < 37) return;
        try {
            PictureInPictureParams.Builder.class
                .getMethod("setOverlayActions", java.util.List.class, RemoteAction.class)
                .invoke(b, always, always.isEmpty() ? null : always.get(0));
        } catch (ReflectiveOperationException e) {
            /* an android 17 from before them: the button is in the menu */
        }
    }

    private static int iconOf(String name) {
        switch (name) {
            case "prev": return R.drawable.player_prev;
            case "next": return R.drawable.player_next;
            case "pause": return R.drawable.player_pause;
            case "add": return R.drawable.player_add;
            default: return R.drawable.player_play;
        }
    }

    private boolean openWindow() {
        if (held == null || !canFloat(this)) return false;
        onScreen = false;
        try { if (enterPictureInPictureMode(window())) return true; } catch (Exception e) { Log.w("sunnati", "window not opened", e); }
        onScreen = true;
        return false;
    }

    /* A share sheet, a map or the calendar is opened by the app and not left
       for, and android 8 to 11 do not tell the two apart. */
    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        sentOut = SystemClock.elapsedRealtime();
        super.startActivityForResult(intent, requestCode, options);
    }

    /* ---- the tasbih over other apps ----
       Bead draws it and counts on it. Here is only when it comes out, when it
       goes, and how what was counted reaches the page. */

    void askBead() {
        try {
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        } catch (android.content.ActivityNotFoundException e) {
            tellPage("App.helpers.beadBack(true)");
        }
    }

    void beadOut() {
        Bead.show(this);
        moveTaskToBack(true);
    }

    /* The reader has left in the middle of a tasbih. Not when the app itself
       opened something for him, nor when the phone was put to sleep, nor for a
       call, which has the screen to itself. */
    private void leaveBead() {
        if (!Bead.holds() || beadHanding || sentOut > 0) return;
        PowerManager power = getSystemService(PowerManager.class);
        AudioManager sound = getSystemService(AudioManager.class);
        if (power != null && !power.isInteractive()) return;
        if (sound != null && sound.getMode() != AudioManager.MODE_NORMAL) return;
        Bead.show(this);
    }

    private boolean beadHanding;

    /* What was counted on it, kept until the page says that it has it: the page
       may have been put away by the phone in the meantime and be starting anew. */
    private void handBead() {
        final String rows = Bead.waiting(this);
        if (beadHanding || rows.length() == 0 || web == null) return;
        beadHanding = true;
        web.evaluateJavascript("(function(){try{return App.helpers.fromBead(" + rows + ")}catch(e){return false}})()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String done) {
                beadHanding = false;
                if ("true".equals(done)) Bead.taken(MainActivity.this, rows);
            }
        });
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        leaveBead();
        if (Build.VERSION.SDK_INT < 31 && SystemClock.elapsedRealtime() - sentOut > 1000) openWindow();
    }

    @Override
    public void onPictureInPictureModeChanged(boolean in, Configuration c) {
        super.onPictureInPictureModeChanged(in, c);
        small = in && pageWidth > 0;
        fitPage();
        /* a web view is given what it draws with by how much of it is in sight,
           and here a whole page is shown in a window a tenth of its size: what
           it was short of was left out, a line of the verse or all of it */
        if (web != null) web.getSettings().setOffscreenPreRaster(small);
        /* a tasbih sounds nothing, so the page was put to rest on the way out,
           and the window shows it still */
        if (in && web != null) web.onResume();
        tellPage("App.helpers.floating(" + in + ")");
    }

    /* The page keeps the size it has on the full screen and is drawn smaller,
       from its own top corner, which is where it lays what the window shows.
       Laid out again at the width of the window, the mushaf would break its
       lines anew and lose its place, and would do both once more on the way
       back. */
    @SuppressLint("RtlHardcoded") // the corner is the page's, whichever way the phone reads
    private void fitPage() {
        if (web == null) return;
        /* there are no bars to keep clear of in the window, though android 11
           still counts the ones it stands beside */
        root.setFitsSystemWindows(!small);
        if (small) root.setPadding(0, 0, 0, 0);
        root.requestApplyInsets();
        FrameLayout.LayoutParams fit = new FrameLayout.LayoutParams(
            small ? pageWidth : FrameLayout.LayoutParams.MATCH_PARENT,
            small ? pageHeight : FrameLayout.LayoutParams.MATCH_PARENT);
        fit.gravity = Gravity.TOP | Gravity.LEFT;
        web.setPivotX(0f);
        web.setPivotY(0f);
        web.setLayoutParams(fit);
        shrink();
    }

    private void shrink() {
        float by = small && root.getWidth() > 0 ? root.getWidth() / (float) pageWidth : 1f;
        web.setScaleX(by);
        web.setScaleY(by);
    }

    /* The way out by the back button. Closing the activity takes the page with
       it, so what is sounding goes on in the small window, or in the shade. */
    private void leave() {
        if (openWindow()) return;
        boolean counting = Bead.holds() && !beadHanding && Bead.allowed(this);
        if (counting) Bead.show(this);
        if (sounding || counting) moveTaskToBack(true);
        else finish();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == ASK_LOCATION && pendingLocation != null) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            pendingLocation.invoke(pendingLocationOrigin, ok, false);
            pendingLocation = null;
        }
        if (requestCode == ASK_MICROPHONE && pendingMicrophone != null) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (ok) pendingMicrophone.grant(pendingMicrophone.getResources());
            else pendingMicrophone.deny();
            pendingMicrophone = null;
        }
        if (requestCode == ASK_NOTIFICATIONS && web != null) {
            web.evaluateJavascript("window.dispatchEvent(new Event('sunnati:permission'))", null);
        }
    }

    /* The back gesture walks the page's own history before it leaves the app.
       From android 13 the system asks through this callback, and from android
       16 it no longer arrives as a key press at all, so both are handled. */
    private void listenForBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            back = new OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    if (web != null && web.canGoBack()) web.goBack();
                    else leave();
                }
            };
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, back);
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (Build.VERSION.SDK_INT < 33 && keyCode == KeyEvent.KEYCODE_BACK && web != null) {
            if (web.canGoBack()) web.goBack();
            else leave();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    /* The bars take the app's own paper, and their marks are drawn dark on it,
       so the top of the screen belongs to the app rather than standing apart. */
    /* Drawing under the bars is of android 11 and after, and from android 15
       an app that targets 35 or more is drawn so of itself. Below android 11
       the frame is inset by the framework, as it was before, which is the whole
       reason the root asks to fit the system windows. */
    @SuppressWarnings("deprecation")
    private void drawEdgeToEdge() {
        if (Build.VERSION.SDK_INT >= 35) return;
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
    }

    @SuppressWarnings("deprecation")
    private void dressSystemBars() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                int marks = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                bars.setSystemBarsAppearance(night ? 0 : marks, marks);
            }
            return;
        }
        /* android 8 to 10 say the same thing with the flags that preceded it:
           dark marks on light paper, and the reverse at night */
        View decor = getWindow().getDecorView();
        int flags = decor.getSystemUiVisibility();
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(night ? (flags & ~light) : (flags | light));
    }

    /* The frame is inset by the framework, so only the keyboard is left to
       handle: it must lift the page rather than cover what is being typed. */
    private void keepKeyboardClear(final View view) {
        /* Below android 11 the frame is inset by the framework and the window
           resizes for the keyboard, so there is nothing to take in hand and the
           inset types below do not exist yet. */
        if (Build.VERSION.SDK_INT < 30) return;
        view.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                /* said again inside the callback: the listener is only put on
                   from android 11, but nothing reading this file, lint included,
                   can see that from in here */
                if (Build.VERSION.SDK_INT < 30) return insets;
                if (small) { v.setPadding(0, 0, 0, 0); return WindowInsets.CONSUMED; }
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
                return WindowInsets.CONSUMED;
            }
        });
    }

    /** Fades the splash away once the page says it is ready, or when the wait
     *  has gone on long enough. Called from either, so it guards itself. */
    /** How long the opening screen stays before it is allowed to go.
     *  The page tells us it has painted, and with the worker holding the shell
     *  that is a few hundred milliseconds, so the screen used to fade in over
     *  260ms and start fading out again at once: a flicker, and nobody could
     *  read the greeting on it. This is the floor, not the length: the screen
     *  still goes as soon as the page is ready once the floor has passed. */
    /* raised from 1100 after it was tried on a phone: the greeting went before
       it could be read */
    /* raised to 3200 after 2000 still felt quick on a phone: long enough to
       read «حيّ الله أهل» and the city under it */
    private static final long SPLASH_HOLD_MS = 3200;
    /* That full hold is for the first opening of the reader's day, by the
       phone's own calendar, and an opening later that same day goes as soon as
       the page has painted, held only so long that it never flickers and faded
       in 250ms rather than 420, since the app is opened many times a day to
       glance at the next prayer and a greeting already read is only a wait. */
    private static final long SPLASH_BRIEF_MS = 450;
    private static final String KEY_GREETED = "greetedOn";
    private long splashShownAt;
    private long splashHold = SPLASH_HOLD_MS;

    /* The splash shows before the page exists, so the app decides by itself
       from its own store, and the day is written as it is read so the first
       opening counts even if the app is closed before its greeting ends. */
    private boolean firstOpenToday() {
        String today = java.time.LocalDate.now().toString();
        android.content.SharedPreferences kept = getSharedPreferences(SplashView.PREFS, Context.MODE_PRIVATE);
        if (today.equals(kept.getString(KEY_GREETED, ""))) return false;
        kept.edit().putString(KEY_GREETED, today).apply();
        return true;
    }

    void dismissSplash() {
        if (splash == null || splashGone) return;
        long shown = android.os.SystemClock.uptimeMillis() - splashShownAt;
        if (shown < splashHold && root != null) {
            /* asked to go too early: wait out the remainder and ask again, at
               which point the branch above is false and it goes */
            root.postDelayed(new Runnable() {
                @Override public void run() { dismissSplash(); }
            }, splashHold - shown);
            return;
        }
        splashGone = true;
        splash.animate().alpha(0f).setDuration(splashHold == SPLASH_HOLD_MS ? 420 : 250).withEndAction(new Runnable() {
            @Override
            public void run() {
                if (root != null && splash != null) root.removeView(splash);
                splash = null;
            }
        }).start();
    }

    /* onStart to onStop, not onResume to onPause: the window the system itself
       measures a foreground service start against is the one where an activity
       is visible, and it opens before onNewIntent, so a press in the shade
       finds the flag already raised. */
    @Override
    protected void onStart() {
        super.onStart();
        inFront = true;
        Bead.hide();
        handBead();
        /* the screen lit again over the small window, which is never resumed */
        if (small && web != null) web.onResume();
    }

    @Override
    protected void onStop() {
        inFront = false;
        /* android 10 and 11 say nothing of a leaving by the gesture */
        if (!isFinishing() && !isChangingConfigurations()) leaveBead();
        /* the small window was closed, or the screen went dark over it */
        if (web != null && !sounding) web.onPause();
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        onScreen = true;
        sentOut = 0;
        Bead.hide();
        handBead();
        /* brought forward, perhaps from a notice: whatever sheet is due now
           is looked for again, since the page only looked at its first boot */
        if (started) tellPage("App.helpers.showDueSheets()");
        /* perhaps from the page of the settings where the tasbih over other
           apps is allowed */
        if (started) tellPage("App.helpers.beadBack()");
        dressSystemBars();
        if (web != null) web.onResume();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) dressSystemBars();
    }

    private boolean started = false;

    /* A watch that has the app, and what was counted on it: kept until the page
       says that it has them, so none is lost to a page that is asleep. One lot
       is on its way at a time, or those that come together from a watch that was
       away would each be handed over with the ones before it, and counted twice. */
    private boolean handing = false;

    void listenToWatch() {
        handBead();
        WatchLink.start(this, new WatchLink.Ears() {
            @Override public void found() { tellPage("App.helpers.handWatch()"); }
            @Override public void counted() { handCounted(); }
        });
        handCounted();
    }

    private void handCounted() {
        final String rows = WatchLink.waiting(this);
        if (handing || rows.length() == 0 || web == null) return;
        handing = true;
        web.evaluateJavascript("(function(){try{return App.helpers.fromWatch(" + rows + ")}catch(e){return false}})()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String done) {
                handing = false;
                if (!"true".equals(done)) return;
                WatchLink.taken(MainActivity.this, rows);
                handCounted();
            }
        });
    }

    private void tellPage(String script) {
        if (web == null) return;
        try { web.evaluateJavascript("try{" + script + "}catch(e){}", null); } catch (Exception ignored) { }
    }

    @Override
    protected void onPause() {
        started = true;
        onScreen = false;
        /* A recitation carries on when the reader leaves the app: pausing the
           page here would cut it off mid ayah, and it is stopped only when
           they stop it themselves. */
        if (web != null && !sounding) web.onPause();
        /* the small window may open before the activity is paused under it */
        if (web != null && small) web.onResume();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && back != null) getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(back);
        if (Build.VERSION.SDK_INT >= 33) unregisterReceiver(presses);
        /* the page goes, and what it was sounding with it */
        AudioService.end(this);
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }
}

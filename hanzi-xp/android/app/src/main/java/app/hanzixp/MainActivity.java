package app.hanzixp;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

import java.util.Locale;

/**
 * Hanzi XP for Android: the web game, bundled in the APK, shown full screen in a WebView.
 *
 * The page talks to the phone through one object, {@code window.AndroidApp}:
 * speech (the phone's own text-to-speech voice, with "started / finished" callbacks so the
 * game can pace shadowing), the colour of the system bars, the Back button, small vibrations,
 * the clipboard for backups, and keeping the screen awake during timed speaking.
 *
 * Calls from the phone back into the page (all optional on the page side):
 *   window.onAndroidVoice(ready)        the speech engine finished starting up
 *   window.onAndroidSpeech(id, what)    what = "start" | "done" | "error" | "stop"
 *   window.onAndroidTheme(dark)         the phone switched between light and dark
 *   window.onAndroidBack()              Back was pressed; return true if the page handled it
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";

    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    /** True once the speech engine has reported, ready or not (so a restart never races the first start). */
    private volatile boolean ttsAnswered = false;
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildWeb();
        startSpeechEngine();
    }

    // ------------------------------------------------------------------ page

    private void buildWeb() {
        final WebView w = new WebView(this);
        web = w;
        setContentView(w);
        w.setBackgroundColor(getColor(R.color.window_bg));

        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage keeps the learning progress
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        w.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost())) return false;
                // Links to other sites (data sources, licences) open in the browser.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // Android stopped the page's process (usually to free memory). A WebView in
                // that state cannot be used again: replace it and load the game afresh.
                // Progress is safe, it is written to storage after every answer.
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                if (view == web) {
                    web = null;
                    main.post(() -> {
                        if (web == null && !isFinishing() && !isDestroyed()) buildWeb();
                    });
                }
                return true;
            }
        });
        w.setWebChromeClient(new WebChromeClient());
        w.addJavascriptInterface(new Bridge(), "AndroidApp");
        w.loadUrl(START_URL);
    }

    /** Run a snippet in the page, from any thread. */
    private void js(final String code) {
        main.post(() -> {
            if (web != null) web.evaluateJavascript(code, null);
        });
    }

    private boolean systemIsDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        js("window.onAndroidTheme&&window.onAndroidTheme(" + systemIsDark() + ")");
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        // Let the game close a sheet or leave an activity first; leave the app only from its home screen.
        web.evaluateJavascript(
                "(function(){try{return !!(window.onAndroidBack&&window.onAndroidBack())}catch(e){return false}})()",
                handled -> {
                    if (!"true".equals(handled)) MainActivity.super.onBackPressed();
                });
    }

    @Override
    protected void onPause() {
        super.onPause();
        stopSpeech();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        // Back from the phone's voice settings, perhaps with a Chinese voice now installed: ask again.
        if (ttsAnswered && !ttsReady) {
            ttsAnswered = false;
            if (tts != null) {
                try {
                    tts.shutdown();
                } catch (Exception e) {
                    // nothing to do: a new engine is started below
                }
            }
            startSpeechEngine();
        }
    }

    @Override
    protected void onDestroy() {
        stopSpeech();
        if (tts != null) tts.shutdown();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ---------------------------------------------------------------- speech

    private void startSpeechEngine() {
        tts = new TextToSpeech(this, status -> {
            boolean ok = false;
            if (status == TextToSpeech.SUCCESS && tts != null) {
                try {
                    int r = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                    ok = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String id) {
                            tellSpeech(id, "start");
                        }

                        @Override
                        public void onDone(String id) {
                            tellSpeech(id, "done");
                        }

                        @Override
                        public void onError(String id) {
                            tellSpeech(id, "error");
                        }

                        @Override
                        public void onError(String id, int errorCode) {
                            tellSpeech(id, "error");
                        }

                        @Override
                        public void onStop(String id, boolean interrupted) {
                            tellSpeech(id, "stop");
                        }
                    });
                } catch (Exception e) {
                    ok = false;
                }
            }
            ttsReady = ok;
            ttsAnswered = true;
            js("window.onAndroidVoice&&window.onAndroidVoice(" + ok + ")");
        });
    }

    /** Utterance ids are the numbers the page handed to speak(); anything else is ignored. */
    private void tellSpeech(String id, String what) {
        if (id == null || !id.matches("\\d{1,9}")) return;
        js("window.onAndroidSpeech&&window.onAndroidSpeech(" + id + ",'" + what + "')");
    }

    private void stopSpeech() {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
            }
        }
    }

    // ---------------------------------------------------------------- bridge

    /** Called from JavaScript as window.AndroidApp.* (see js/04-audio.js and js/06-ui.js). */
    private class Bridge {
        /** True once the phone has a usable Chinese voice. */
        @JavascriptInterface
        public boolean voiceReady() {
            return ttsReady;
        }

        /** Speak Chinese text. The page is told "start", then "done" (or "error" / "stop") for this id. */
        @JavascriptInterface
        public void speak(final String text, final float rate, final int id) {
            main.post(() -> {
                final String uid = String.valueOf(Math.max(0, id));
                if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) {
                    tellSpeech(uid, "error");
                    return;
                }
                try {
                    tts.setSpeechRate(rate > 0 ? rate : 1f);
                    int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, uid);
                    if (r != TextToSpeech.SUCCESS) tellSpeech(uid, "error");
                } catch (Exception e) {
                    tellSpeech(uid, "error");
                }
            });
        }

        @JavascriptInterface
        public void stop() {
            main.post(() -> stopSpeech());
        }

        /** Opens the phone's text-to-speech settings so a Chinese voice can be installed. */
        @JavascriptInterface
        public void openVoiceSettings() {
            main.post(() -> {
                try {
                    startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        /** True when the phone itself is in dark mode. */
        @JavascriptInterface
        public boolean systemDark() {
            return systemIsDark();
        }

        /**
         * Paint the status and navigation bars in the page's own background colour
         * ("#rrggbb"); dark = true means the page is dark, so the bar icons must be light.
         */
        @JavascriptInterface
        public void setBars(final String color, final boolean dark) {
            main.post(() -> {
                final int c;
                try {
                    c = Color.parseColor(color);
                } catch (Exception e) {
                    return;
                }
                if (web != null) web.setBackgroundColor(c);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                View decor = getWindow().getDecorView();
                int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                int flags = decor.getSystemUiVisibility();
                decor.setSystemUiVisibility(dark ? (flags & ~light) : (flags | light));
            });
        }

        /**
         * The same with a colour for each bar: the status bar continues the sky at the top of the
         * page, the navigation bar the bar at its foot.
         */
        @JavascriptInterface
        public void setBars(final String top, final String bottom, final boolean dark) {
            main.post(() -> {
                final int t, b;
                try {
                    t = Color.parseColor(top);
                    b = Color.parseColor(bottom);
                } catch (Exception e) {
                    return;
                }
                if (web != null) web.setBackgroundColor(t);
                getWindow().setStatusBarColor(t);
                getWindow().setNavigationBarColor(b);
                View decor = getWindow().getDecorView();
                int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                int flags = decor.getSystemUiVisibility();
                decor.setSystemUiVisibility(dark ? (flags & ~light) : (flags | light));
            });
        }

        /** A short touch vibration: "tap", "tick", "good", "bad" or "heavy". Follows the phone's own setting. */
        @JavascriptInterface
        public void haptic(final String kind) {
            main.post(() -> {
                if (web == null) return;
                int c = HapticFeedbackConstants.VIRTUAL_KEY;
                if ("tick".equals(kind)) {
                    c = HapticFeedbackConstants.CLOCK_TICK;
                } else if ("good".equals(kind)) {
                    c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
                } else if ("bad".equals(kind)) {
                    c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                } else if ("heavy".equals(kind)) {
                    c = HapticFeedbackConstants.LONG_PRESS;
                }
                web.performHapticFeedback(c);
            });
        }

        /** Keep the screen on while the player is speaking along (shadowing, self-talk timer). */
        @JavascriptInterface
        public void keepAwake(final boolean on) {
            main.post(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** Put a backup on the clipboard. */
        @JavascriptInterface
        public void copyText(final String text) {
            main.post(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Hanzi XP", text == null ? "" : text));
                } catch (Exception ignored) {
                }
            });
        }

        /** The text on the clipboard, or "" (used by "Paste backup"). */
        @JavascriptInterface
        public String pasteText() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm == null || !cm.hasPrimaryClip()) return "";
                ClipData clip = cm.getPrimaryClip();
                if (clip == null || clip.getItemCount() == 0) return "";
                CharSequence t = clip.getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.toString();
            } catch (Exception e) {
                return "";
            }
        }

        /** The installed build, e.g. "1.0.7". */
        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }
    }
}

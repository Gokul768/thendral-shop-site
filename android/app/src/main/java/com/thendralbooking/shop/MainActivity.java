package com.thendralbooking.shop;

import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "BackSwipe";
    private View edgeCatcher;
    private boolean hardwareBackQueued = false;
    private Rect lastExclusionRect;
    private boolean statusBarBridgeAttached = false;
    private boolean statusBarDark = false;

    private final View.OnLayoutChangeListener layoutListener =
        (v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> applyGestureExclusion();

    private final OnBackPressedCallback gestureBackCallback = new OnBackPressedCallback(true) {
        @Override
        public void handleOnBackPressed() {
            boolean fromHardwareKey = hardwareBackQueued;
            hardwareBackQueued = false;
            Log.i(TAG, "onBack hardwareKey=" + fromHardwareKey);
            // MIUI left-edge swipe arrives as system Back (often with KEYCODE_BACK).
            // Consume it only when JS has an in-app page to restore. Root screens
            // still finish the activity, so Home hardware Back is unchanged.
            tryConsumeInAppBack(this);
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        statusBarDark = getSharedPreferences("tb_shop_ui", MODE_PRIVATE).getBoolean("status_bar_dark", false);
        installStableWebViewInsets();
        applyStatusBarThemeNow();
        getOnBackPressedDispatcher().addCallback(this, gestureBackCallback);
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.addOnLayoutChangeListener(layoutListener);
            ensureEdgeCatcher();
            content.post(this::applyGestureExclusion);
            content.post(this::setupStatusBarBridge);
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        installStableWebViewInsets();
        applyStatusBarThemeNow();
        ensureEdgeCatcher();
        applyGestureExclusion();
        setupStatusBarBridge();
    }

    @Override
    public void onResume() {
        super.onResume();
        installStableWebViewInsets();
        applyStatusBarThemeNow();
        View decor = getWindow() != null ? getWindow().getDecorView() : null;
        if (decor != null) {
            decor.post(this::applyStatusBarThemeNow);
        }
        setupStatusBarBridge();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyStatusBarThemeNow();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyGestureExclusion();
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_DOWN) {
            hardwareBackQueued = true;
            Log.i(
                TAG,
                "KEYCODE_BACK device=" + event.getDeviceId() + " source=" + event.getSource()
            );
        }
        return super.dispatchKeyEvent(event);
    }

    /**
     * Ask Android not to treat the left edge as system Back, so in-app edge
     * swipes can reach the WebView. Chromium overwrites WebView rects, so this
     * is applied on the window, content root, and a dedicated catcher view.
     * Hardware / 3-button Back is unchanged.
     */
    private void applyGestureExclusion() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;

        float density = getResources().getDisplayMetrics().density;
        int edgeWidth = Math.max(48, Math.round(48f * density));
        int exclusionHeight = Math.round(200f * density);

        View content = findViewById(android.R.id.content);
        int width = content != null ? content.getWidth() : getResources().getDisplayMetrics().widthPixels;
        int height = content != null ? content.getHeight() : getResources().getDisplayMetrics().heightPixels;
        if (width <= 0 || height <= 0) {
            if (content != null) content.post(this::applyGestureExclusion);
            return;
        }

        exclusionHeight = Math.min(height, exclusionHeight);
        int top = Math.max(0, (height - exclusionHeight) / 2);
        List<Rect> rects = new ArrayList<>();
        rects.add(new Rect(0, top, Math.min(edgeWidth, width), top + exclusionHeight));

        if (content != null) {
            content.setSystemGestureExclusionRects(rects);
        }
        View decor = getWindow() != null ? getWindow().getDecorView() : null;
        if (decor != null) {
            decor.setSystemGestureExclusionRects(rects);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && getWindow() != null) {
            getWindow().setSystemGestureExclusionRects(rects);
        }
        if (edgeCatcher != null) {
            int catcherW = Math.max(1, edgeCatcher.getWidth());
            int catcherH = Math.max(1, edgeCatcher.getHeight());
            List<Rect> catcherRects = new ArrayList<>();
            catcherRects.add(new Rect(0, 0, catcherW, catcherH));
            edgeCatcher.setSystemGestureExclusionRects(catcherRects);
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) edgeCatcher.getLayoutParams();
            if (lp != null && (lp.width != edgeWidth || lp.height != exclusionHeight)) {
                lp.width = edgeWidth;
                lp.height = exclusionHeight;
                lp.gravity = Gravity.LEFT | Gravity.CENTER_VERTICAL;
                edgeCatcher.setLayoutParams(lp);
            }
        }
        if (!rects.get(0).equals(lastExclusionRect)) {
            lastExclusionRect = new Rect(rects.get(0));
            Log.i(TAG, "exclusion " + lastExclusionRect.flattenToString());
        }
    }

    private void ensureEdgeCatcher() {
        if (edgeCatcher != null) return;
        View content = findViewById(android.R.id.content);
        if (!(content instanceof ViewGroup)) return;

        float density = getResources().getDisplayMetrics().density;
        int edgeWidth = Math.max(48, Math.round(48f * density));
        int exclusionHeight = Math.round(200f * density);

        edgeCatcher = new View(this) {
            @Override
            protected void onLayout(boolean changed, int left, int top, int right, int bottom) {
                super.onLayout(changed, left, top, right, bottom);
                if (!changed) return;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    List<Rect> rects = new ArrayList<>();
                    rects.add(new Rect(0, 0, Math.max(1, getWidth()), Math.max(1, getHeight())));
                    setSystemGestureExclusionRects(rects);
                }
            }
        };
        edgeCatcher.setClickable(false);
        edgeCatcher.setFocusable(false);
        edgeCatcher.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
            edgeWidth,
            exclusionHeight,
            Gravity.LEFT | Gravity.CENTER_VERTICAL
        );
        ((ViewGroup) content).addView(edgeCatcher, lp);
        edgeCatcher.addOnLayoutChangeListener(layoutListener);
    }

    private void tryConsumeInAppBack(OnBackPressedCallback callback) {
        WebView webView = findBridgeWebView();
        if (webView == null) {
            callback.setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
            callback.setEnabled(true);
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{return window.__tbConsumeAndroidBackSwipe?window.__tbConsumeAndroidBackSwipe():false;}catch(e){return false;}})()",
            value -> {
                boolean consumed = value != null && value.contains("true");
                Log.i(TAG, "js consume=" + value);
                if (!consumed) {
                    callback.setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    callback.setEnabled(true);
                }
            }
        );
    }

    private WebView findBridgeWebView() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            return getBridge().getWebView();
        }
        return findWebView(getWindow() != null ? getWindow().getDecorView() : null);
    }

    private WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof android.view.ViewGroup) {
            android.view.ViewGroup group = (android.view.ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    public void applyStatusBarTheme(boolean isDark) {
        statusBarDark = isDark;
        getSharedPreferences("tb_shop_ui", MODE_PRIVATE).edit().putBoolean("status_bar_dark", isDark).apply();
        runOnUiThread(this::applyStatusBarThemeNow);
    }

    /**
     * Light theme: white bar, dark icons. Dark theme: black bar, white icons.
     * setAppearanceLightStatusBars(true) means dark icons. ColorOS on this OPPO
     * paints the window background through the status bar, so the decor color
     * matches the bar and the WebView stays below it.
     */
    private void applyStatusBarThemeNow() {
        Window window = getWindow();
        if (window == null) return;
        int color = statusBarDark ? Color.BLACK : Color.WHITE;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(color);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
        }
        View decor = window.getDecorView();
        decor.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int visibility = decor.getSystemUiVisibility();
            visibility &= ~View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
            visibility |= View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
            if (statusBarDark) {
                visibility &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                visibility |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            decor.setSystemUiVisibility(visibility);
        }
        WindowInsetsControllerCompat insetsController = WindowCompat.getInsetsController(window, decor);
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(!statusBarDark);
            insetsController.setAppearanceLightNavigationBars(true);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.setStatusBarColor(color);
        }
    }

    /**
     * SystemBars pads the decor view by the full IME height, which shrinks the
     * WebView and moves position:fixed bottom navigation. Keep its system-bar
     * insets, but never turn keyboard height into view padding.
     */
    private void installStableWebViewInsets() {
        Window window = getWindow();
        if (window == null) return;
        View decor = window.getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decor, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            boolean keyboardVisible = insets.isVisible(WindowInsetsCompat.Type.ime());
            boolean passthrough = webViewMajorVersion() >= 140;

            if (passthrough) {
                // Keep the WebView below the status bar so the header cannot
                // paint through it. Do not pad the bottom or the keyboard.
                view.setPadding(bars.left, bars.top, bars.right, 0);
            } else {
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            }

            // Pass the navigation-bar inset through so the WebView ends above
            // the system buttons. Do not publish it as CSS as well: the window
            // already stops at that edge, and a second inset lifts the app bar.
            Insets contentBars = Insets.of(bars.left, 0, bars.right, passthrough ? bars.bottom : 0);
            publishWebViewInsets(Insets.NONE, keyboardVisible ? ime.bottom : 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP && window != null) {
                window.setStatusBarColor(statusBarDark ? Color.BLACK : Color.WHITE);
            }

            WindowInsetsCompat.Builder builder = new WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE);
            if (passthrough) {
                builder.setInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                    contentBars
                );
            } else {
                builder.setInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                    Insets.NONE
                );
            }
            return builder.build();
        });
        ViewCompat.requestApplyInsets(decor);
    }

    private void publishWebViewInsets(Insets bars, int keyboardPx) {
        WebView webView = findBridgeWebView();
        if (webView == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        int top = Math.round(bars.top / density);
        int right = Math.round(bars.right / density);
        int bottom = Math.round(bars.bottom / density);
        int left = Math.round(bars.left / density);
        int keyboard = Math.round(keyboardPx / density);
        String script = String.format(
            Locale.US,
            "try{var r=document.documentElement.style;"
                + "r.setProperty('--safe-area-inset-top','%dpx');"
                + "r.setProperty('--safe-area-inset-right','%dpx');"
                + "r.setProperty('--safe-area-inset-bottom','%dpx');"
                + "r.setProperty('--safe-area-inset-left','%dpx');"
                + "r.setProperty('--tb-keyboard-overlap','%dpx');"
                + "}catch(e){}",
            top,
            right,
            bottom,
            left,
            keyboard
        );
        webView.evaluateJavascript(script, null);
    }

    private int webViewMajorVersion() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return 0;
        PackageInfo info = WebView.getCurrentWebViewPackage();
        if (info == null || info.versionName == null) return 0;
        try {
            return Integer.parseInt(info.versionName.split("\\.")[0]);
        } catch (NumberFormatException ignored) {
            return 0;
        }
    }

    private void setupStatusBarBridge() {
        if (statusBarBridgeAttached) return;
        WebView webView = findBridgeWebView();
        if (webView == null) return;
        try {
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setDarkTheme(boolean isDark) {
                    applyStatusBarTheme(isDark);
                }
            }, "AndroidStatusBar");
            statusBarBridgeAttached = true;
        } catch (Exception e) {
            Log.w(TAG, "Failed to attach AndroidStatusBar bridge", e);
        }
    }
}

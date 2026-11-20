package com.thendral.booking;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "BackSwipe";
    private View edgeCatcher;
    private boolean hardwareBackQueued = false;
    private Rect lastExclusionRect;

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
        getOnBackPressedDispatcher().addCallback(this, gestureBackCallback);
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.addOnLayoutChangeListener(layoutListener);
            ensureEdgeCatcher();
            content.post(this::applyGestureExclusion);
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        ensureEdgeCatcher();
        applyGestureExclusion();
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
}

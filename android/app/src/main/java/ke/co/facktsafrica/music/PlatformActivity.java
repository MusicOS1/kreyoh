package ke.co.facktsafrica.music;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.ProgressBar;
import android.widget.Toast;
import android.view.Gravity;
import android.view.WindowManager;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONObject;

public final class PlatformActivity extends Activity {
    private static final int PICK_FILE = 41;
    private static final int BG = 0xff0b0b0b;
    private WebView web;
    private FrameLayout root;
    private ProgressBar progress;
    private FrameLayout startupBrand;
    private ValueCallback<Uri[]> fileCallback;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private boolean showingError;
    private PushRegistration push;
    private final Uri origin = Uri.parse(BuildConfig.BASE_URL);
    private boolean firstParty(Uri url) {
        return "https".equalsIgnoreCase(url.getScheme()) &&
            origin.getHost().equalsIgnoreCase(url.getHost()) &&
            (url.getPort() == -1 || url.getPort() == 443) &&
            url.getUserInfo() == null;
    }
    @Override public void onCreate(Bundle state) {
        setTheme(R.style.Theme_FacktsMusic);
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web = new WebView(this);
        web.setBackgroundColor(BG);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (state == null) showStartupBrand();
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(0xffff6a00));
        root.addView(progress, new FrameLayout.LayoutParams(-1, 4, Gravity.TOP));
        setContentView(root);
        configure(web);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "FacktsNativeMedia", Collections.singleton(BuildConfig.BASE_URL),
                (view, message, sourceOrigin, isMainFrame, reply) -> {
                    if (!isMainFrame || !firstParty(sourceOrigin) || message.getData() == null || message.getData().length() > 8192) return;
                    try {
                        JSONObject payload = new JSONObject(message.getData());
                        if ("clear".equals(payload.optString("type"))) PlaybackMediaService.clear(this);
                        else if ("update".equals(payload.optString("type"))) PlaybackMediaService.publish(this, payload);
                    } catch (Exception ignored) {}
                });
        }
        PlaybackMediaService.attach(this::mediaCommand);
        push = new PushRegistration(this);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && route(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return route(Uri.parse(url));
            }
            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                PlaybackMediaService.clear(PlatformActivity.this);
                progress.setVisibility(View.VISIBLE);
                showingError = false;
                if (push != null) push.onNavigation(url);
            }
            @Override public void onPageCommitVisible(WebView view, String url) {
                dismissStartupBrand();
            }
            @Override public void onPageFinished(WebView view, String url) {
                dismissStartupBrand();
                progress.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
                if (push != null) push.onNavigation(url);
            }
            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
                if (firstParty(Uri.parse(url)) && "/settings/notifications/android".equals(Uri.parse(url).getPath())) { MusicMessagingService.openSoundSettings(PlatformActivity.this); view.goBack(); return; }
                if (push != null) push.onNavigation(url);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) showError();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse error) {
                if (req.isForMainFrame() && error.getStatusCode() >= 500) showError();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value == 100 ? View.GONE : View.VISIBLE);
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try { startActivityForResult(params.createIntent(), PICK_FILE); return true; }
                catch (ActivityNotFoundException | SecurityException e) {
                    fileCallback = null; callback.onReceiveValue(null);
                    Toast.makeText(PlatformActivity.this, "No compatible file picker.", Toast.LENGTH_SHORT).show();
                    return true;
                }
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                // Camera/microphone capture needs a dedicated consent flow before release.
                request.deny();
            }
            @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean gesture, Message result) {
                if (!gesture) return false;
                WebView popup = new WebView(PlatformActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    private boolean open(Uri url) {
                        if ("about".equals(url.getScheme())) return false;
                        if (firstParty(url)) web.loadUrl(url.toString()); else external(url);
                        popup.post(popup::destroy); return true;
                    }
                    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return open(r.getUrl()); }
                    @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return open(Uri.parse(u)); }
                });
                ((WebView.WebViewTransport) result.obj).setWebView(popup);
                result.sendToTarget(); return true;
            }
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreen != null) { callback.onCustomViewHidden(); return; }
                fullscreen = view; fullscreenCallback = callback;
                web.setVisibility(View.GONE);
                root.addView(view, new FrameLayout.LayoutParams(-1,-1));
            }
            @Override public void onHideCustomView() { hideFullscreen(); }
        });
        web.setDownloadListener((url, userAgent, disposition, mimeType, size) -> {
            Uri uri = Uri.parse(url);
            if (firstParty(uri)) {
                // Keep authenticated same-origin downloads in Android's download manager.
                try {
                    DownloadManager.Request request = new DownloadManager.Request(uri);
                    String cookie = CookieManager.getInstance().getCookie(url);
                    if (cookie != null) request.addRequestHeader("Cookie", cookie);
                    if (userAgent != null) request.addRequestHeader("User-Agent", userAgent);
                    String name = android.webkit.URLUtil.guessFileName(url, disposition, mimeType)
                        .replaceAll("[^a-zA-Z0-9._-]", "_");
                    request.setTitle(name).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name);
                    ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
                    Toast.makeText(this, "Download started.", Toast.LENGTH_SHORT).show();
                } catch (Exception e) { Toast.makeText(this, "Download could not start.", Toast.LENGTH_SHORT).show(); }
            } else if ("https".equalsIgnoreCase(uri.getScheme())) external(uri);
            else Toast.makeText(this, "This download type is not supported yet.", Toast.LENGTH_SHORT).show();
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(BuildConfig.BASE_URL + "/");
        openPushIntent(getIntent());
    }
    private void mediaCommand(String action, double seconds) {
        if (web == null || web.getUrl() == null || !firstParty(Uri.parse(web.getUrl()))) return;
        try {
            JSONObject detail = new JSONObject().put("action", action).put("seconds", seconds);
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('fm-native-media-command',{detail:"+detail+"}));", null);
        } catch (Exception ignored) {}
    }
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private void showStartupBrand() {
        startupBrand = new FrameLayout(this);
        startupBrand.setBackgroundColor(BG);
        startupBrand.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.fackts_music_foreground);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        startupBrand.addView(logo, new FrameLayout.LayoutParams(dp(152), dp(158), Gravity.CENTER));
        root.addView(startupBrand, new FrameLayout.LayoutParams(-1, -1));
        // Safety bound only: never delay a ready page, nor cover a slow/error state indefinitely.
        startupBrand.postDelayed(this::dismissStartupBrand, 8000);
    }
    private void dismissStartupBrand() {
        if (startupBrand == null) return;
        root.removeView(startupBrand);
        startupBrand = null;
    }
    @SuppressWarnings("SetJavaScriptEnabled")
    private void configure(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString() + " FacktsMusicAndroid/" + BuildConfig.VERSION_CODE + (BuildConfig.PUSH_CONFIGURED ? " FacktsNativePush/1" : ""));
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(true);
        if (android.os.Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        WebView.setWebContentsDebuggingEnabled(false);
    }
    private boolean route(Uri url) {
        if (firstParty(url) && "/settings/notifications/android".equals(url.getPath())) {
            MusicMessagingService.openSoundSettings(this); return true;
        }
        if (firstParty(url)) return false;
        external(url); return true;
    }
    private void external(Uri url) {
        String scheme = url.getScheme();
        if (!"https".equalsIgnoreCase(scheme) && !"mailto".equalsIgnoreCase(scheme) && !"tel".equalsIgnoreCase(scheme)) {
            Toast.makeText(this, "Unsupported link.", Toast.LENGTH_SHORT).show(); return;
        }
        try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, "No app available to open this link.", Toast.LENGTH_SHORT).show(); }
    }
    private void showError() {
        dismissStartupBrand();
        if (showingError || isFinishing()) return;
        showingError = true; progress.setVisibility(View.GONE);
        new AlertDialog.Builder(this).setTitle("Connection problem")
            .setMessage("FACKTS Music could not load this page. Check your connection.")
            .setPositiveButton("Retry", (d,w) -> web.reload())
            .setNegativeButton("Close", null).show();
    }
    private void hideFullscreen() {
        if (fullscreen == null) return;
        root.removeView(fullscreen); fullscreen = null;
        web.setVisibility(View.VISIBLE);
        if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
        fullscreenCallback = null;
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == MusicMessagingService.SOUND_PICKER && result == RESULT_OK && data != null) {
            Uri ringtone = data.getParcelableExtra(android.media.RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
            getSharedPreferences(PushRegistration.PREFS, MODE_PRIVATE).edit().putString("legacy_sound", ringtone == null ? "silent" : ringtone.toString()).apply(); return;
        }
        if (code == PICK_FILE && fileCallback != null) {
            ValueCallback<Uri[]> callback = fileCallback; fileCallback = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));
        }
    }
    @Override public void onBackPressed() {
        if (fullscreen != null) hideFullscreen();
        else if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    private void openPushIntent(Intent intent) {
        if (intent == null || push == null) return;
        String target = intent.getStringExtra("push_path");
        String recipient = intent.getStringExtra("push_recipient");
        if (PushRegistration.validPath(target) && push.matches(recipient)) {
            web.loadUrl(BuildConfig.BASE_URL + target);
            intent.removeExtra("push_path");
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent); setIntent(intent); openPushIntent(intent);
    }
    @Override protected void onResume() {
        super.onResume(); PushRegistration.foreground = true;
        if (push != null) push.onNavigation(web.getUrl());
    }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == PushRegistration.PERMISSION && push != null) push.onNavigation(web.getUrl());
    }
    @Override protected void onPause() { PushRegistration.foreground = false; CookieManager.getInstance().flush(); super.onPause(); }
    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (push != null) push.close();
        PlaybackMediaService.detach();
        PlaybackMediaService.clear(this);
        hideFullscreen(); root.removeView(web); web.destroy(); super.onDestroy();
    }
}

package ke.co.facktsafrica.music;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.ConnectivityManager;
import android.net.TrafficStats;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.view.View;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int BG = 0xff0b0b0b, ACCENT = 0xffff6a00, MUTED = 0xffa1a1aa;
    private static final int MAX_CATALOG_BYTES = 1024 * 1024;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private TextView meter, status, nowPlaying;
    private LinearLayout catalog;
    private Button refresh, stop;
    private MediaPlayer player;
    private AudioManager audio;
    private boolean active, loading;
    private long baseline;
    private final AudioManager.OnAudioFocusChangeListener focus = change -> {
        if (change < 0) handler.post(() -> stopPlayback("Playback stopped: audio focus changed."));
    };
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            long current = uidBytes();
            meter.setText(baseline < 0 || current < baseline
                ? "Session network estimate unavailable"
                : String.format(Locale.US, "Session network estimate: %.2f MB", (current - baseline) / 1000000.0));
            handler.postDelayed(this, 1000);
        }
    };
    private long uidBytes() {
        long rx = TrafficStats.getUidRxBytes(Process.myUid()), tx = TrafficStats.getUidTxBytes(Process.myUid());
        return rx < 0 || tx < 0 ? -1 : rx + tx;
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private TextView label(String value, int size, int color) {
        TextView view = new TextView(this);
        view.setText(value); view.setTextSize(size); view.setTextColor(color);
        view.setPadding(0, dp(6), 0, dp(6)); return view;
    }
    private Button button(String value, Runnable action) {
        Button view = new Button(this);
        view.setText(value); view.setAllCaps(false);
        view.setOnClickListener(v -> action.run()); return view;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        baseline = uidBytes();
        audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(BG);
        root.setPadding(dp(16),dp(12),dp(16),dp(12));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(dp(16)+insets.getSystemWindowInsetLeft(),dp(12)+insets.getSystemWindowInsetTop(),
                dp(16)+insets.getSystemWindowInsetRight(),dp(12)+insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        root.addView(label("FACKTS MUSIC", 26, ACCENT));
        root.addView(label("Internal listening test • No artwork or autoplay", 14, MUTED));
        meter = label("", 16, Color.WHITE); root.addView(meter);
        root.addView(button("Reset session meter", () -> { baseline = uidBytes(); }));
        refresh = button("Load / refresh catalogue", this::loadCatalog); root.addView(refresh);
        status = label("Tap to load published releases.", 14, MUTED); root.addView(status);
        ScrollView scroll = new ScrollView(this);
        catalog = new LinearLayout(this); catalog.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(catalog); root.addView(scroll, new LinearLayout.LayoutParams(-1,0,1));
        nowPlaying = label("Nothing playing", 16, Color.WHITE); root.addView(nowPlaying);
        stop = button("Stop playback", () -> stopPlayback("Playback stopped.")); root.addView(stop);
        stop.setEnabled(false);
        setContentView(root);
    }
    @Override protected void onStart() {
        super.onStart(); active = true; handler.post(ticker);
    }
    @Override protected void onStop() {
        active = false; handler.removeCallbacks(ticker);
        stopPlayback("Playback stopped in background."); super.onStop();
    }
    @Override protected void onDestroy() {
        worker.shutdownNow(); handler.removeCallbacksAndMessages(null); super.onDestroy();
    }
    private void loadCatalog() {
        if (loading) return;
        loading = true; refresh.setEnabled(false); status.setText("Loading public catalogue…");
        worker.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(BuildConfig.BASE_URL + "/api/listening").openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(10000); connection.setReadTimeout(10000);
                connection.setRequestProperty("Accept", "application/json");
                if (connection.getResponseCode() != 200) throw new IllegalStateException("Catalogue unavailable");
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream stream = connection.getInputStream()) {
                    byte[] chunk = new byte[8192]; int n;
                    while ((n = stream.read(chunk)) != -1) {
                        if (bytes.size() + n > MAX_CATALOG_BYTES) throw new IllegalStateException("Catalogue exceeds test limit");
                        bytes.write(chunk, 0, n);
                    }
                }
                JSONArray releases = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8)).getJSONArray("releases");
                handler.post(() -> {
                    if (isDestroyed()) return;
                    catalog.removeAllViews();
                    int shown = 0;
                    for (int i = 0; i < releases.length(); i++) {
                        JSONObject release = releases.optJSONObject(i);
                        if (release == null) continue;
                        String id = release.optString("id");
                        try { UUID.fromString(id); } catch (IllegalArgumentException invalid) { continue; }
                        String title = release.optString("title", "Untitled");
                        String artist = release.optString("artist_name", "Unknown artist");
                        catalog.addView(button(title + " — " + artist, () -> confirmPlay(id,title)));
                        shown++;
                    }
                    status.setText(shown + " releases • refresh manually");
                    loading = false; refresh.setEnabled(true);
                });
            } catch (Exception error) {
                handler.post(() -> {
                    if (isDestroyed()) return;
                    status.setText("Could not load catalogue. Existing list retained. Tap refresh to retry.");
                    loading = false; refresh.setEnabled(true);
                });
            } finally { if (connection != null) connection.disconnect(); }
        });
    }
    private void confirmPlay(String id, String title) {
        if (!active) return;
        ConnectivityManager network = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (network == null || network.isActiveNetworkMetered()) {
            new AlertDialog.Builder(this).setTitle("Mobile data playback")
                .setMessage("Audio is served at its existing quality. A low-bitrate stream is not implemented yet; playback may consume significant data. Continue?")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Play", (d,w) -> startPlayback(id,title)).show();
        } else startPlayback(id,title);
    }
    @SuppressWarnings("deprecation")
    private void startPlayback(String id, String title) {
        if (!active) return;
        stopPlayback("Preparing playback…");
        if (audio == null || audio.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            nowPlaying.setText("Audio focus unavailable."); return;
        }
        try {
            MediaPlayer next = new MediaPlayer(); player = next; stop.setEnabled(true);
            next.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            next.setOnPreparedListener(p -> {
                if (player == p && active) { p.start(); nowPlaying.setText("Playing: " + title); }
            });
            next.setOnCompletionListener(p -> { if (player == p) stopPlayback("Track finished."); });
            next.setOnErrorListener((p, what, extra) -> {
                if (player == p) stopPlayback("Playback failed. Tap the track to retry."); return true;
            });
            next.setDataSource(BuildConfig.BASE_URL + "/api/releases/" + id + "/media");
            next.prepareAsync();
            nowPlaying.setText("Preparing: " + title);
        } catch (Exception error) { stopPlayback("Playback unavailable."); }
    }
    @SuppressWarnings("deprecation")
    private void stopPlayback(String message) {
        MediaPlayer previous = player; player = null;
        if (previous != null) { previous.release(); if (audio != null) audio.abandonAudioFocus(focus); }
        if (nowPlaying != null) nowPlaying.setText(message);
        if (stop != null) stop.setEnabled(false);
    }
}

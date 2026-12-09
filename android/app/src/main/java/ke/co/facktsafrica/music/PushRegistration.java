package ke.co.facktsafrica.music;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.webkit.CookieManager;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONObject;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class PushRegistration {
    static final int PERMISSION = 73;
    static volatile boolean foreground = false;
    static final String PREFS = "fackts_push";
    private final Activity activity;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final SharedPreferences prefs;
    private String lastCookie = "", lastToken = "";
    private long lastSync = 0;
    private boolean inFlight, closed;
    private int revision;
    PushRegistration(Activity activity) {
        this.activity = activity;
        prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.contains("install")) prefs.edit().putString("install", UUID.randomUUID().toString()).apply();
        MusicMessagingService.createChannel(activity);
    }
    static boolean validPath(String path) {
        return path != null && (path.equals("/inbox") || path.matches("/messages/[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"));
    }
    boolean matches(String recipient) {
        return recipient != null && recipient.equals(prefs.getString("user", ""));
    }
    private void clearLocal() {
        revision++; lastSync=0; lastCookie=""; lastToken="";
        prefs.edit().remove("user").apply();
        activity.getSystemService(NotificationManager.class).cancelAll();
    }
    void onNavigation(String url) {
        if (closed || url == null || !BuildConfig.PUSH_CONFIGURED) return;
        Uri current = Uri.parse(url), origin = Uri.parse(BuildConfig.BASE_URL);
        if (!"https".equals(current.getScheme()) || !origin.getHost().equals(current.getHost()) || current.getUserInfo()!=null || (current.getPort()!=-1 && current.getPort()!=443)) return;
        String path = current.getPath();
        if (path != null && (path.equals("/login") || path.equals("/signup") || path.equals("/auth/signout"))) { clearLocal(); return; }
        String cookie = CookieManager.getInstance().getCookie(BuildConfig.BASE_URL);
        if (cookie == null || !cookie.contains("-auth-token")) { clearLocal(); return; }
        if (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) {
            if (!prefs.getBoolean("asked", false)) {
                prefs.edit().putBoolean("asked",true).apply();
                activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
            }
            return;
        }
        if (Build.VERSION.SDK_INT>=24&&!activity.getSystemService(NotificationManager.class).areNotificationsEnabled()) return;
        if (inFlight || (cookie.equals(lastCookie) && System.currentTimeMillis()-lastSync<60000 && prefs.contains("user"))) return;
        if (FirebaseApp.getApps(activity).isEmpty()) return;
        FirebaseMessaging.getInstance().setAutoInitEnabled(true);
        inFlight=true;
        final int currentRevision=revision;
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (closed || currentRevision!=revision || !task.isSuccessful() || task.getResult()==null) { inFlight=false; return; }
            String token=task.getResult();
            worker.execute(() -> {
                String user = null; HttpURLConnection conn=null;
                try {
                    conn=(HttpURLConnection)new URL(BuildConfig.BASE_URL+"/api/android-push/register").openConnection();
                    conn.setRequestMethod("POST");conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(6000);conn.setReadTimeout(6000);
                    conn.setRequestProperty("Cookie",cookie);conn.setRequestProperty("Content-Type","application/json");
                    conn.setRequestProperty("Origin",BuildConfig.BASE_URL);conn.setDoOutput(true);
                    byte[] body=new JSONObject().put("token",token).put("installationId",prefs.getString("install","")).toString().getBytes(StandardCharsets.UTF_8);
                    try(java.io.OutputStream out=conn.getOutputStream()){out.write(body);}
                    if(conn.getResponseCode()==200){
                        try(InputStream in=conn.getInputStream()){
                            byte[] bytes=new byte[4096]; int n=in.read(bytes);
                            if(n>0)user=new JSONObject(new String(bytes,0,n,StandardCharsets.UTF_8)).optString("userId",null);
                        }
                    }
                }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
                final String verifiedUser=user;
                activity.runOnUiThread(()->{
                    inFlight=false;
                    if(closed||currentRevision!=revision||!cookie.equals(CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)))return;
                    if(verifiedUser!=null&&!verifiedUser.isEmpty()){
                        if(!verifiedUser.equals(prefs.getString("user","")))activity.getSystemService(NotificationManager.class).cancelAll();
                        prefs.edit().putString("user",verifiedUser).apply();lastCookie=cookie;lastToken=token;lastSync=System.currentTimeMillis();
                    }
                });
            });
        });
    }
    void close(){closed=true;revision++;worker.shutdownNow();}
}

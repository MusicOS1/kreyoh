package ke.co.facktsafrica.music;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

public final class MusicMessagingService extends FirebaseMessagingService {
    static final String CHANNEL="fackts_messages";
    static void createChannel(Context context) {
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel channel=new NotificationChannel(CHANNEL,"Messages and updates",NotificationManager.IMPORTANCE_HIGH);
            channel.enableVibration(true);
            channel.setDescription("Private messages and FACKTS Music updates");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }
    @Override public void onNewToken(String token) {
        // A refreshed token is registered again when the user opens the app.
        getSharedPreferences(PushRegistration.PREFS,MODE_PRIVATE).edit().remove("user").apply();
    }
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String,String> data=message.getData();
        String user=data.get("recipient"),path=data.get("path"),id=data.get("eventId");
        if(user==null||!user.equals(getSharedPreferences(PushRegistration.PREFS,MODE_PRIVATE).getString("user",""))||!PushRegistration.validPath(path)||id==null)return;
        // The web app already alerts in the foreground; avoid a second sound.
        if(PushRegistration.foreground)return;
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        NotificationManager manager=getSystemService(NotificationManager.class);
        if(Build.VERSION.SDK_INT>=24&&!manager.areNotificationsEnabled())return;
        createChannel(this);
        Intent open=new Intent(this,PlatformActivity.class).putExtra("push_path",path).putExtra("push_recipient",user)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(this,id.hashCode(),open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_dialog_email).setContentTitle("FACKTS Music")
            .setContentText(path.startsWith("/messages/")?"You have a new message":"You have a new update")
            .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(tap).setAutoCancel(true);
        if(Build.VERSION.SDK_INT<26)builder.setDefaults(Notification.DEFAULT_SOUND|Notification.DEFAULT_VIBRATE).setPriority(Notification.PRIORITY_HIGH);
        manager.notify(id.hashCode(),builder.build());
    }
}

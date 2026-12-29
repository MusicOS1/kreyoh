package ke.co.facktsafrica.music;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import org.json.JSONObject;

/** Native controls for the existing WebView audio engine; never starts a second audio stream. */
public final class PlaybackMediaService extends Service {
    private static final String CHANNEL = "fackts_music_playback";
    private static final int NOTIFICATION = 7421;
    private static PlaybackMediaService current;
    interface Controller { void command(String action, double seconds); }
    private static Controller controller;
    private MediaSession session;
    private String title="", artist="";
    private boolean playing, foreground;
    private long duration, position;
    private float rate=1f;
    private Bitmap artwork;
    static void attach(Controller value) { controller=value; }
    static void detach() { controller=null; }
    static void clear(Context context) {
        if(current!=null)current.stopPlayback();
        else context.stopService(new Intent(context,PlaybackMediaService.class));
    }
    static void publish(Context context,JSONObject state) {
        if(state.optString("title").trim().isEmpty())return;
        if(current!=null){current.update(state);return;}
        // Only start a foreground service after audible playback starts.
        if(!state.optBoolean("playing"))return;
        Intent intent=new Intent(context,PlaybackMediaService.class).putExtra("state",state.toString());
        try {
            if(Build.VERSION.SDK_INT>=26)context.startForegroundService(intent);else context.startService(intent);
        }catch(RuntimeException ignored){/* Older/disabled native environments keep browser playback. */}
    }
    @Override public void onCreate(){
        super.onCreate();current=this;
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel channel=new NotificationChannel(CHANNEL,"Music playback",NotificationManager.IMPORTANCE_LOW);
            channel.setSound(null,null);channel.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        artwork=BitmapFactory.decodeResource(getResources(),R.drawable.fackts_music_foreground);
        session=new MediaSession(this,"FACKTS Music");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS|MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setSessionActivity(openApp());
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){dispatch("play",0);}
            @Override public void onPause(){dispatch("pause",0);}
            @Override public void onSkipToPrevious(){dispatch("previous",0);}
            @Override public void onSkipToNext(){dispatch("next",0);}
            @Override public void onSeekTo(long pos){dispatch("seek",Math.max(0,pos)/1000d);}
            @Override public void onStop(){dispatch("stop",0);stopPlayback();}
        });
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null||controller==null){stopPlayback();return START_NOT_STICKY;}
        String state=intent.getStringExtra("state");
        if(state!=null){
            try{update(new JSONObject(state));}catch(Exception ignored){stopPlayback();}
        }else{
            String action=intent.getAction();
            if("play".equals(action)||"pause".equals(action)||"previous".equals(action)||"next".equals(action))dispatch(action,0);
            else if("stop".equals(action)){dispatch("stop",0);stopPlayback();}
        }
        return START_NOT_STICKY;
    }
    private void dispatch(String action,double seconds){if(controller!=null)controller.command(action,seconds);else stopPlayback();}
    private void update(JSONObject state){
        String nextTitle=state.optString("title"),nextArtist=state.optString("artist");
        if(nextTitle.isEmpty())return;
        title=nextTitle.substring(0,Math.min(180,nextTitle.length()));
        artist=nextArtist.substring(0,Math.min(180,nextArtist.length()));
        playing=state.optBoolean("playing");
        duration=Math.max(0,(long)(state.optDouble("duration",0)*1000));
        position=Math.max(0,(long)(state.optDouble("position",0)*1000));
        rate=(float)Math.max(.25,Math.min(3,state.optDouble("rate",1)));
        session.setMetadata(new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE,title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST,artist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM,"FACKTS Music")
            .putLong(MediaMetadata.METADATA_KEY_DURATION,duration)
            .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART,artwork).build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|
                PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_STOP|PlaybackState.ACTION_SEEK_TO)
            .setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,position,playing?rate:0,SystemClock.elapsedRealtime()).build());
        session.setActive(true);
        Notification notification=notification();
        if(playing){
            if(!foreground){
                if(Build.VERSION.SDK_INT>=29)startForeground(NOTIFICATION,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                else startForeground(NOTIFICATION,notification);
                foreground=true;
            }else getSystemService(NotificationManager.class).notify(NOTIFICATION,notification);
        }else{
            // Keep the paused session visible and resumable without claiming active background playback.
            if(foreground){stopForeground(false);foreground=false;}
            getSystemService(NotificationManager.class).notify(NOTIFICATION,notification);
        }
    }
    private PendingIntent openApp(){
        Intent intent=new Intent(this,PlatformActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(this,100,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private Notification.Action action(int icon,String label,String name,int code){
        Intent intent=new Intent(this,PlaybackMediaService.class).setAction(name);
        PendingIntent pending=PendingIntent.getService(this,code,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(icon,label,pending).build();
    }
    @SuppressWarnings("deprecation") private Notification notification(){
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.ic_media_play).setLargeIcon(artwork)
            .setContentTitle(title).setContentText(artist).setContentIntent(openApp())
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2))
            .setVisibility(Notification.VISIBILITY_PUBLIC).setOnlyAlertOnce(true).setShowWhen(false).setOngoing(playing)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .addAction(action(android.R.drawable.ic_media_previous,"Previous","previous",101))
            .addAction(action(playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play,playing?"Pause":"Play",playing?"pause":"play",102))
            .addAction(action(android.R.drawable.ic_media_next,"Next","next",103))
            .build();
    }
    private void stopPlayback(){
        if(session!=null)session.setActive(false);
        stopForeground(true);
        getSystemService(NotificationManager.class).cancel(NOTIFICATION);
        foreground=false;stopSelf();
    }
    @Override public void onTaskRemoved(Intent rootIntent){stopPlayback();super.onTaskRemoved(rootIntent);}
    @Override public void onDestroy(){if(current==this)current=null;if(session!=null)session.release();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}

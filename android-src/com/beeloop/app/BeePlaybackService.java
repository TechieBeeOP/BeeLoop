package com.beeloop.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.audiofx.BassBoost;
import android.media.audiofx.Equalizer;
import android.media.audiofx.Virtualizer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import java.util.ArrayList;
import java.util.List;

/**
 * Owns playback, queue, repeat mode, and auto-advance. Runs as a foreground
 * service with a partial wake lock, so music keeps advancing smoothly when the
 * app is backgrounded, the screen is locked, or the app is swiped away.
 */
public class BeePlaybackService extends Service {

    public interface Listener {
        void onTime(double seconds, double durationSeconds, boolean playing);
        void onLoaded(double durationSeconds);
        void onPlayState(boolean playing);
        void onEnded();
        void onControl(String action);
        void onTrackChanged(String id, int index);
    }

    static class Track {
        final String id;
        final Uri uri;
        final String title;
        final String artist;
        final String album;
        final int durationMs;

        Track(String id, Uri uri, String title, String artist, String album, int durationMs) {
            this.id = id;
            this.uri = uri;
            this.title = title;
            this.artist = artist;
            this.album = album;
            this.durationMs = durationMs;
        }
    }

    static final String ACTION_PLAY_PAUSE = "com.beeloop.app.PLAY_PAUSE";
    static final String ACTION_NEXT = "com.beeloop.app.NEXT";
    static final String ACTION_PREV = "com.beeloop.app.PREV";

    private static final String CHANNEL_ID = "beeloop_playback";
    private static final int NOTIFICATION_ID = 4711;
    private static final int[] EQ_BANDS_HZ = {60, 150, 400, 1000, 2400, 6000, 12000, 16000};

    private static BeePlaybackService instance;
    private static Listener listener;
    private static final List<Runnable> pending = new ArrayList<>();

    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<Track> queue = new ArrayList<>();
    private int queueIndex = -1;
    private String repeatMode = "off"; // "off" | "all" | "one"

    private MediaPlayer player;
    private MediaSession session;
    private Equalizer equalizer;
    private BassBoost bassBoost;
    private Virtualizer virtualizer;
    private Uri currentUri;
    private String currentId;
    private boolean prepared;
    private boolean playWhenReady;
    private boolean ticking;
    private float volume = 0.8f;
    private String title = "BeeLoop";
    private String artist = "";
    private String album = "";
    private Bitmap art;
    private int durationMs;
    private boolean eqEnabled;
    private float[] eqBands = new float[EQ_BANDS_HZ.length];
    private int bassPct;
    private int virtPct;

    private final Runnable ticker = new Runnable() {
        @Override
        public void run() {
            if (isPlaying()) {
                emitTime(true);
                main.postDelayed(this, 500);
            } else {
                ticking = false;
            }
        }
    };

    // ------------------------------------------------------------------
    // Static access used by BeePlayerPlugin
    // ------------------------------------------------------------------

    static void setListener(Listener l) {
        listener = l;
    }

    static BeePlaybackService instance() {
        return instance;
    }

    /** Runs action on the main thread once the service exists. Starts the service if needed. */
    static void withService(Context ctx, Runnable action) {
        if (instance != null) {
            action.run();
            return;
        }
        synchronized (pending) {
            pending.add(action);
        }
        Intent i = new Intent(ctx, BeePlaybackService.class);
        if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
        else ctx.startService(i);
    }

    // ------------------------------------------------------------------
    // Service lifecycle
    // ------------------------------------------------------------------

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        createChannel();
        session = new MediaSession(this, "BeeLoop");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { play(); }
            @Override public void onPause() { pause(); }
            @Override public void onStop() { pause(); }
            @Override public void onSkipToNext() { nextTrack(false); }
            @Override public void onSkipToPrevious() { prevTrack(); }
            @Override public void onSeekTo(long pos) { seekMs((int) pos); }
        });
        session.setActive(true);
        startForeground(NOTIFICATION_ID, buildNotification(false));
        synchronized (pending) {
            for (Runnable r : pending) main.post(r);
            pending.clear();
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (ACTION_PLAY_PAUSE.equals(a)) {
            if (isPlaying()) pause();
            else play();
        } else if (ACTION_NEXT.equals(a)) {
            nextTrack(false);
        } else if (ACTION_PREV.equals(a)) {
            prevTrack();
        }
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        releaseEffects();
        releasePlayer();
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        instance = null;
        super.onDestroy();
    }

    // ------------------------------------------------------------------
    // Queue & repeat control (works even when WebView is suspended/killed)
    // ------------------------------------------------------------------

    void setQueue(List<Track> tracks, int index) {
        queue.clear();
        if (tracks != null) queue.addAll(tracks);
        if (queue.isEmpty()) {
            queueIndex = -1;
            return;
        }
        if (index >= 0 && index < queue.size()) {
            queueIndex = index;
        } else if (currentId != null) {
            int found = findIndexById(currentId);
            queueIndex = found >= 0 ? found : 0;
        } else {
            queueIndex = 0;
        }
    }

    void setRepeat(String mode) {
        if ("one".equals(mode) || "all".equals(mode) || "off".equals(mode)) {
            repeatMode = mode;
        }
    }

    private int findIndexById(String id) {
        if (id == null) return -1;
        for (int i = 0; i < queue.size(); i++) {
            if (id.equals(queue.get(i).id)) return i;
        }
        return -1;
    }

    private void playAt(int index) {
        if (index < 0 || index >= queue.size()) return;
        queueIndex = index;
        Track t = queue.get(index);
        // Clear stale album art when advancing natively so wrong artwork is never shown.
        loadInternal(t.uri, t.id, t.title, t.artist, t.album, t.durationMs, null, true);
        if (listener != null) listener.onTrackChanged(t.id, index);
    }

    void nextTrack(boolean auto) {
        if (queue.isEmpty()) {
            if (auto) {
                onPlayingChanged(false);
                if (listener != null) listener.onEnded();
            } else {
                emitControl("next");
            }
            return;
        }
        if (auto && "one".equals(repeatMode)) {
            seekMs(0);
            play();
            return;
        }
        int next = queueIndex + 1;
        if (next >= queue.size()) {
            if (auto && "off".equals(repeatMode)) {
                onPlayingChanged(false);
                seekMs(0);
                if (listener != null) listener.onEnded();
                return;
            }
            next = 0;
        }
        playAt(next);
    }

    void prevTrack() {
        if (currentSeconds() > 3.0 || queue.isEmpty()) {
            if (queue.isEmpty()) {
                emitControl("prev");
            } else {
                seekMs(0);
            }
            return;
        }
        int prev = queueIndex - 1;
        if (prev < 0) prev = "all".equals(repeatMode) ? queue.size() - 1 : 0;
        playAt(prev);
    }

    // ------------------------------------------------------------------
    // Playback
    // ------------------------------------------------------------------

    void load(Uri uri, String t, String a, String al, int durMs, Bitmap bmp) {
        loadInternal(uri, currentId, t, a, al, durMs, bmp, false);
    }

    void loadWithId(Uri uri, String id, String t, String a, String al, int durMs, Bitmap bmp) {
        loadInternal(uri, id, t, a, al, durMs, bmp, false);
    }

    private void loadInternal(Uri uri, String id, String t, String a, String al, int durMs, Bitmap bmp, boolean autoPlay) {
        title = t;
        artist = a;
        album = al;
        art = bmp;
        currentId = id;
        if (id != null) {
            int idx = findIndexById(id);
            if (idx >= 0) queueIndex = idx;
        }
        if (uri.equals(currentUri) && player != null) {
            // Same track is already in the service (e.g. app reopened or artwork arrived): update metadata & sync state.
            if (prepared) {
                updateMetadata();
                updateNotification(isPlaying());
                if (listener != null) listener.onLoaded(durationMs / 1000.0);
                onPlayingChanged(isPlaying());
            } else if (autoPlay) {
                playWhenReady = true;
            }
            return;
        }
        releasePlayer();
        currentUri = uri;
        durationMs = durMs;
        playWhenReady = autoPlay;
        player = new MediaPlayer();
        BeeAudioSession.sessionId = player.getAudioSessionId();
        try {
            player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build());
            player.setDataSource(this, uri);
            player.setOnPreparedListener(mp -> {
                prepared = true;
                durationMs = mp.getDuration();
                mp.setVolume(volume, volume);
                attachEffects(mp.getAudioSessionId());
                updateMetadata();
                if (listener != null) listener.onLoaded(durationMs / 1000.0);
                if (playWhenReady) {
                    playWhenReady = false;
                    play();
                } else {
                    updateSession(false);
                    updateNotification(false);
                }
            });
            player.setOnCompletionListener(mp -> {
                // Keep service active and advance directly in native code.
                nextTrack(true);
            });
            player.setOnErrorListener((mp, what, extra) -> {
                prepared = false;
                if (!queue.isEmpty()) {
                    // Skip unreadable tracks gracefully instead of stalling playback.
                    main.post(() -> nextTrack(true));
                } else {
                    onPlayingChanged(false);
                }
                return true;
            });
            player.prepareAsync();
        } catch (Exception e) {
            releasePlayer();
            if (listener != null) listener.onPlayState(false);
        }
    }

    void play() {
        if (player == null) return;
        if (!prepared) {
            playWhenReady = true;
            return;
        }
        try {
            if (!player.isPlaying()) player.start();
        } catch (IllegalStateException ignored) {
            return;
        }
        onPlayingChanged(true);
    }

    void pause() {
        if (player == null || !prepared) {
            playWhenReady = false;
            return;
        }
        try {
            if (player.isPlaying()) player.pause();
        } catch (IllegalStateException ignored) {
        }
        onPlayingChanged(false);
    }

    void seekMs(int ms) {
        if (player == null || !prepared) return;
        try {
            player.seekTo(Math.max(0, ms));
        } catch (IllegalStateException ignored) {
        }
        updateSession(isPlaying());
        emitTime(isPlaying());
    }

    void setVolume(float v) {
        volume = Math.max(0f, Math.min(1f, v));
        if (player != null) {
            try {
                player.setVolume(volume, volume);
            } catch (IllegalStateException ignored) {
            }
        }
    }

    /** Stop playback and remove the notification (used when the app clears the player). */
    void stopPlayback() {
        pause();
        releasePlayer();
        currentUri = null;
        currentId = null;
        stopForeground(true);
        stopSelf();
    }

    private void onPlayingChanged(boolean playing) {
        updateSession(playing);
        updateNotification(playing);
        if (listener != null) listener.onPlayState(playing);
        emitTime(playing);
        if (playing && !ticking) {
            ticking = true;
            main.post(ticker);
        }
    }

    private boolean isPlaying() {
        try {
            return player != null && prepared && player.isPlaying();
        } catch (IllegalStateException e) {
            return false;
        }
    }

    private double currentSeconds() {
        try {
            return prepared && player != null ? player.getCurrentPosition() / 1000.0 : 0.0;
        } catch (IllegalStateException e) {
            return 0.0;
        }
    }

    private void emitTime(boolean playing) {
        if (listener != null) listener.onTime(currentSeconds(), durationMs / 1000.0, playing);
    }

    private void emitControl(String action) {
        if (listener != null) listener.onControl(action);
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                player.release();
            } catch (Exception ignored) {
            }
            player = null;
        }
        prepared = false;
        playWhenReady = false;
    }

    // ------------------------------------------------------------------
    // Equalizer, bass boost, virtualizer
    // ------------------------------------------------------------------

    void setEq(boolean enabled, float[] bandsDb, int bass, int virt) {
        eqEnabled = enabled;
        if (bandsDb != null) eqBands = bandsDb;
        bassPct = bass;
        virtPct = virt;
        applyEq();
    }

    private void attachEffects(int sessionId) {
        releaseEffects();
        try {
            equalizer = new Equalizer(0, sessionId);
        } catch (Throwable ignored) {
            equalizer = null;
        }
        try {
            bassBoost = new BassBoost(0, sessionId);
        } catch (Throwable ignored) {
            bassBoost = null;
        }
        try {
            virtualizer = new Virtualizer(0, sessionId);
        } catch (Throwable ignored) {
            virtualizer = null;
        }
        applyEq();
    }

    private void releaseEffects() {
        try {
            if (equalizer != null) equalizer.release();
        } catch (Throwable ignored) {
        }
        try {
            if (bassBoost != null) bassBoost.release();
        } catch (Throwable ignored) {
        }
        try {
            if (virtualizer != null) virtualizer.release();
        } catch (Throwable ignored) {
        }
        equalizer = null;
        bassBoost = null;
        virtualizer = null;
    }

    private void applyEq() {
        try {
            if (equalizer != null) {
                equalizer.setEnabled(eqEnabled);
                short[] range = equalizer.getBandLevelRange();
                short n = equalizer.getNumberOfBands();
                for (short b = 0; b < n; b++) {
                    int centerHz = equalizer.getCenterFreq(b) / 1000;
                    int mb = Math.round(bandDbFor(centerHz) * 100f);
                    mb = Math.max(range[0], Math.min(range[1], mb));
                    equalizer.setBandLevel(b, (short) mb);
                }
            }
        } catch (Throwable ignored) {
        }
        try {
            if (bassBoost != null) {
                bassBoost.setStrength((short) Math.max(0, Math.min(1000, bassPct * 10)));
                bassBoost.setEnabled(eqEnabled && bassPct > 0);
            }
        } catch (Throwable ignored) {
        }
        try {
            if (virtualizer != null) {
                virtualizer.setStrength((short) Math.max(0, Math.min(1000, virtPct * 10)));
                virtualizer.setEnabled(eqEnabled && virtPct > 0);
            }
        } catch (Throwable ignored) {
        }
    }

    /** Maps the app's 8 bands onto whatever bands the device equalizer has (nearest centre frequency). */
    private float bandDbFor(int hz) {
        int best = 0;
        int bestDiff = Integer.MAX_VALUE;
        for (int i = 0; i < EQ_BANDS_HZ.length && i < eqBands.length; i++) {
            int d = Math.abs(EQ_BANDS_HZ[i] - hz);
            if (d < bestDiff) {
                bestDiff = d;
                best = i;
            }
        }
        return eqBands.length == 0 ? 0f : eqBands[best];
    }

    // ------------------------------------------------------------------
    // Media session and notification
    // ------------------------------------------------------------------

    private void updateMetadata() {
        if (session == null) return;
        MediaMetadata.Builder mb = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, album)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs);
        if (art != null) {
            mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art)
              .putBitmap(MediaMetadata.METADATA_KEY_ART, art);
        }
        session.setMetadata(mb.build());
    }

    private void updateSession(boolean playing) {
        if (session == null) return;
        long pos = (long) (currentSeconds() * 1000);
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, playing ? 1f : 0f)
                .build());
    }

    private void updateNotification(boolean playing) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification(playing));
    }

    private Notification buildNotification(boolean playing) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        b.setSmallIcon(getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(artist)
                .setOngoing(playing)
                .setShowWhen(false)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_previous, "Previous", action(ACTION_PREV)).build())
                .addAction(new Notification.Action.Builder(
                        playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        playing ? "Pause" : "Play",
                        action(ACTION_PLAY_PAUSE)).build())
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_next, "Next", action(ACTION_NEXT)).build())
                .setStyle(new Notification.MediaStyle()
                        .setShowActionsInCompactView(0, 1, 2)
                        .setMediaSession(session == null ? null : session.getSessionToken()));
        if (art != null) b.setLargeIcon(art);
        return b.build();
    }

    private PendingIntent action(String a) {
        Intent i = new Intent(this, BeePlaybackService.class).setAction(a);
        return PendingIntent.getService(this, a.hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(ch);
    }
}

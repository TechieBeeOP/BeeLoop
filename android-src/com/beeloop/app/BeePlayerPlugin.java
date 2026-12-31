package com.beeloop.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** JavaScript bridge to BeePlaybackService. */
@CapacitorPlugin(name = "BeePlayer")
public class BeePlayerPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());

    // Capacitor returns boxed values (Double, Integer, Boolean); unbox them safely.
    private static double dbl(PluginCall call, String name, double def) {
        Double v = call.getDouble(name, def);
        return v == null ? def : v;
    }

    private static int num(PluginCall call, String name, int def) {
        Integer v = call.getInt(name, def);
        return v == null ? def : v;
    }

    private static boolean flag(PluginCall call, String name, boolean def) {
        Boolean v = call.getBoolean(name, def);
        return v == null ? def : v;
    }

    @Override
    public void load() {
        BeePlaybackService.setListener(new BeePlaybackService.Listener() {
            @Override
            public void onTime(double seconds, double durationSeconds, boolean playing) {
                JSObject o = new JSObject();
                o.put("position", seconds);
                o.put("duration", durationSeconds);
                o.put("playing", playing);
                notifyListeners("timeupdate", o);
            }

            @Override
            public void onLoaded(double durationSeconds) {
                JSObject o = new JSObject();
                o.put("duration", durationSeconds);
                notifyListeners("loaded", o);
            }

            @Override
            public void onPlayState(boolean playing) {
                JSObject o = new JSObject();
                o.put("playing", playing);
                notifyListeners("playstate", o);
            }

            @Override
            public void onEnded() {
                notifyListeners("ended", new JSObject());
            }

            @Override
            public void onControl(String action) {
                JSObject o = new JSObject();
                o.put("action", action);
                notifyListeners("control", o);
            }

            @Override
            public void onTrackChanged(String id, int index) {
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("index", index);
                notifyListeners("trackchanged", o);
            }
        });
    }

    private File songFile(String id) {
        return new File(new File(getContext().getCacheDir(), "bee"), id);
    }

    /** Runs op on the main thread with the service ready. */
    private void onService(PluginCall call, Runnable op) {
        main.post(() -> BeePlaybackService.withService(getContext(), () -> {
            try {
                op.run();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }));
    }

    @PluginMethod
    public void hasFile(PluginCall call) {
        File f = songFile(call.getString("id", ""));
        JSObject o = new JSObject();
        o.put("exists", f.exists());
        o.put("path", f.getAbsolutePath());
        call.resolve(o);
    }

    @PluginMethod
    public void writeFile(PluginCall call) {
        String id = call.getString("id", "");
        String b64 = call.getString("base64", "");
        new Thread(() -> {
            try {
                File f = songFile(id);
                f.getParentFile().mkdirs();
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                try (OutputStream out = new FileOutputStream(f)) {
                    out.write(bytes);
                }
                JSObject o = new JSObject();
                o.put("path", f.getAbsolutePath());
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void open(PluginCall call) {
        String id = call.getString("id", "");
        String source = call.getString("source", "uri");
        String value = call.getString("value", "");
        String title = call.getString("title", "BeeLoop");
        String artist = call.getString("artist", "");
        String album = call.getString("album", "");
        int durMs = (int) Math.round(dbl(call, "duration", 0.0) * 1000.0);
        String artB64 = call.getString("artwork", "");
        Bitmap art = null;
        if (artB64 != null && !artB64.isEmpty()) {
            try {
                byte[] bytes = Base64.decode(artB64, Base64.DEFAULT);
                art = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            } catch (Exception ignored) {
                art = null;
            }
        }
        Uri uri = "file".equals(source) ? Uri.fromFile(new File(value)) : Uri.parse(value);
        final Bitmap artFinal = art;
        onService(call, () -> {
            BeePlaybackService.instance().loadWithId(uri, id.isEmpty() ? null : id, title, artist, album, durMs, artFinal);
            call.resolve();
        });
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        JSArray arr = call.getArray("tracks");
        int index = num(call, "index", -1);
        List<BeePlaybackService.Track> tracks = new ArrayList<>();
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                try {
                    JSONObject obj = arr.getJSONObject(i);
                    String id = obj.optString("id", "");
                    String source = obj.optString("source", "uri");
                    String value = obj.optString("value", "");
                    if (id.isEmpty() || value.isEmpty()) continue;
                    String title = obj.optString("title", "BeeLoop");
                    String artist = obj.optString("artist", "");
                    String album = obj.optString("album", "");
                    int durMs = (int) Math.round(obj.optDouble("duration", 0.0) * 1000.0);
                    Uri uri = "file".equals(source) ? Uri.fromFile(new File(value)) : Uri.parse(value);
                    tracks.add(new BeePlaybackService.Track(id, uri, title, artist, album, durMs));
                } catch (Exception ignored) {
                }
            }
        }
        onService(call, () -> {
            BeePlaybackService.instance().setQueue(tracks, index);
            call.resolve();
        });
    }

    @PluginMethod
    public void setRepeat(PluginCall call) {
        String mode = call.getString("mode", "off");
        onService(call, () -> {
            BeePlaybackService.instance().setRepeat(mode);
            call.resolve();
        });
    }

    @PluginMethod
    public void play(PluginCall call) {
        onService(call, () -> {
            BeePlaybackService.instance().play();
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        onService(call, () -> {
            BeePlaybackService.instance().pause();
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        onService(call, () -> {
            BeePlaybackService.instance().stopPlayback();
            call.resolve();
        });
    }

    @PluginMethod
    public void seek(PluginCall call) {
        int ms = (int) Math.round(dbl(call, "ms", 0.0));
        onService(call, () -> {
            BeePlaybackService.instance().seekMs(ms);
            call.resolve();
        });
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        float v = (float) dbl(call, "value", 0.8);
        onService(call, () -> {
            BeePlaybackService.instance().setVolume(v);
            call.resolve();
        });
    }

    @PluginMethod
    public void setEq(PluginCall call) {
        boolean enabled = flag(call, "enabled", true);
        int bass = num(call, "bass", 0);
        int virt = num(call, "virtualizer", 0);
        float[] bands = new float[8];
        try {
            JSArray arr = call.getArray("bands");
            if (arr != null) {
                for (int i = 0; i < arr.length() && i < bands.length; i++) {
                    bands[i] = (float) arr.getDouble(i);
                }
            }
        } catch (Exception ignored) {
        }
        final float[] finalBands = bands;
        onService(call, () -> {
            BeePlaybackService.instance().setEq(enabled, finalBands, bass, virt);
            call.resolve();
        });
    }
}

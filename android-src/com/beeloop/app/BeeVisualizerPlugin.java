package com.beeloop.app;

import android.Manifest;
import android.media.audiofx.Visualizer;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * BeeVisualizer — real FFT spectrum of BeeLoop's own playback (Java variant).
 *
 * BeeLoop's committed native sources are Java and the CI-generated Android
 * project may not enable Kotlin, so this is the variant expected to compile
 * as-is. BeeVisualizerPlugin.kt is the identical plugin in Kotlin — ship
 * ONE of them, never both (same class name).
 *
 * Attaches android.media.audiofx.Visualizer to the MediaPlayer audio session
 * published by BeePlaybackService in BeeAudioSession.sessionId (see
 * BeeAudioSession.java + README wiring). Emits "fft" events:
 *   { bins: number[128] (0..255, low -> high frequency), sessionId: number }
 * at roughly 30 fps. lib/bee/spectrum.ts keeps the latest frame and
 * visualizer.tsx reads it every animation frame, so bars move with the
 * actual beat/rhythm of the song.
 */
@CapacitorPlugin(
        name = "BeeVisualizer",
        permissions = {
                @Permission(alias = "recordAudio", strings = { Manifest.permission.RECORD_AUDIO })
        }
)
public class BeeVisualizerPlugin extends Plugin {

    private static final String TAG = "BeeVisualizer";
    private static final int BIN_COUNT = 128;

    private Visualizer visualizer = null;
    private int attachedSessionId = -1;
    private final int[] outBins = new int[BIN_COUNT];
    private final double[] smoothed = new double[BIN_COUNT]; // Poweramp-like temporal smoothing

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("recordAudio") != PermissionState.GRANTED) {
            requestPermissionForAlias("recordAudio", call, "recordAudioCallback");
            return;
        }
        startCapture(call);
    }

    @PermissionCallback
    private void recordAudioCallback(PluginCall call) {
        if (getPermissionState("recordAudio") == PermissionState.GRANTED) {
            startCapture(call);
        } else {
            // Not fatal: JS falls back to the pseudo-beat animation.
            JSObject ret = new JSObject();
            ret.put("started", false);
            ret.put("reason", "RECORD_AUDIO denied");
            call.resolve(ret);
        }
    }

    private void startCapture(PluginCall call) {
        // Explicit sessionId from JS wins; otherwise BeePlaybackService's player session.
        int requested = call.getInt("sessionId", -1);
        // Direct from BeeLoop's own player only (like Poweramp): never session 0 / global mix.
        int sessionId = requested > 0 ? requested : BeeAudioSession.sessionId;
        if (sessionId <= 0) {
            JSObject ret = new JSObject();
            ret.put("started", false);
            ret.put("reason", "No player audioSessionId yet");
            ret.put("sessionId", sessionId);
            call.resolve(ret);
            return;
        }

        if (visualizer != null && attachedSessionId == sessionId) {
            resolveStarted(call, sessionId, true);
            return;
        }
        stopCapture();

        try {
            Visualizer viz = new Visualizer(sessionId);
            viz.setEnabled(false);
            int[] range = Visualizer.getCaptureSizeRange();
            // 1024 gives 512 FFT points; folded into 128 log-spaced bins.
            viz.setCaptureSize(Math.min(Math.max(1024, range[0]), range[1]));
            int rate = Visualizer.getMaxCaptureRate(); // fastest direct FFT rate the device allows
            viz.setDataCaptureListener(new Visualizer.OnDataCaptureListener() {
                @Override
                public void onWaveFormDataCapture(Visualizer v, byte[] waveform, int samplingRate) {}

                @Override
                public void onFftDataCapture(Visualizer v, byte[] fft, int samplingRate) {
                    emitFft(fft, sessionId);
                }
            }, rate, true, true); // waveform + FFT, both direct from player session
            viz.setEnabled(true);
            visualizer = viz;
            attachedSessionId = sessionId;
            Log.i(TAG, "Visualizer attached to session " + sessionId
                    + ", captureSize=" + viz.getCaptureSize());
            resolveStarted(call, sessionId, false);
        } catch (Exception e) {
            // Common causes: stale session id (player recreated), permission
            // missing, or another effect already owns this session.
            Log.e(TAG, "Visualizer start failed for session " + sessionId, e);
            stopCapture();
            JSObject ret = new JSObject();
            ret.put("started", false);
            ret.put("reason", e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            ret.put("sessionId", sessionId);
            call.resolve(ret);
        }
    }

    private void resolveStarted(PluginCall call, int sessionId, boolean already) {
        JSObject ret = new JSObject();
        ret.put("started", true);
        ret.put("already", already);
        ret.put("sessionId", sessionId);
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopCapture();
        call.resolve();
    }

    @PluginMethod
    public void isRunning(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("running", visualizer != null);
        ret.put("sessionId", attachedSessionId);
        ret.put("serviceSessionId", BeeAudioSession.sessionId);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        stopCapture();
        super.handleOnDestroy();
    }

    private void stopCapture() {
        try {
            if (visualizer != null) {
                visualizer.setEnabled(false);
                visualizer.release();
            }
        } catch (Exception ignored) {
        }
        visualizer = null;
        attachedSessionId = -1;
    }

    /**
     * Android FFT format: fft[0] = DC (real), fft[1] = Nyquist (real), then
     * (real, imag) signed-byte pairs for bins 1..n/2-1. Magnitude per bin is
     * sqrt(re^2 + im^2) (max ~181). Convert to a dB-ish 0..255 scale so quiet
     * passages still move and loud hits do not clip flat, then fold linear
     * FFT bins into 128 log-spaced bins (bass gets more resolution, which is
     * what makes the beat readable).
     */
    private void emitFft(byte[] fft, int sessionId) {
        int fftBins = fft.length / 2;
        if (fftBins < 2) return;
        for (int i = 0; i < BIN_COUNT; i++) {
            int lo = Math.max(1, (int) (Math.pow((double) i / BIN_COUNT, 1.7) * (fftBins - 1)));
            int hi = Math.max(lo + 1, (int) (Math.pow((double) (i + 1) / BIN_COUNT, 1.7) * (fftBins - 1)));
            double peak = 0;
            double sum = 0;
            int count = 0;
            for (int k = lo; k < hi && k < fftBins; k++) {
                double re = fft[2 * k];
                double im = fft[2 * k + 1];
                double mag = Math.sqrt(re * re + im * im);
                if (mag > peak) peak = mag;
                sum += mag;
                count++;
            }
            // Lower gain, wider dB window (-78..-8): loud hits no longer saturate/jump.
            double mag = Math.max(sum / Math.max(1, count), peak * 0.55);
            double db = mag <= 0.5 ? -78.0 : Math.max(-78.0, Math.min(-8.0, 20.0 * Math.log10(mag / 181.0)));
            double v = (db + 78.0) / 70.0 * 255.0;
            // Smooth attack/decay in the plugin so bars glide like Poweramp, not jump.
            double rate2 = v > smoothed[i] ? 0.55 : 0.26;
            smoothed[i] += (v - smoothed[i]) * rate2;
            outBins[i] = Math.max(0, Math.min(255, (int) Math.round(smoothed[i])));
        }
        JSArray arr = new JSArray();
        for (int v : outBins) arr.put(v);
        JSObject data = new JSObject();
        data.put("bins", arr);
        data.put("sessionId", sessionId);
        notifyListeners("fft", data);
    }
}

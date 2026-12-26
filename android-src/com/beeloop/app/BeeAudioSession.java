package com.beeloop.app;

/**
 * Holds the current MediaPlayer audio session id so BeeVisualizerPlugin can
 * attach android.media.audiofx.Visualizer to BeeLoop's own playback.
 *
 * Wiring (one line in BeePlaybackService, every time the player is created
 * or reset for a new track):
 *   BeeAudioSession.sessionId = player.getAudioSessionId();
 *
 * If the Kotlin plugin variant is used, use BeeAudioSession.kt instead and
 * delete this file (same class name — never ship both).
 */
public final class BeeAudioSession {
    public static volatile int sessionId = -1;

    private BeeAudioSession() {}
}

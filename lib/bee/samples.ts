import type { Playlist, Song } from './types'

const base = Date.UTC(2026, 11, 1)

export const SAMPLE_SONGS: Song[] = []

export const SAMPLE_LYRICS: Record<string, string> = {
  's-golden': `[00:00.00] Sun is low, the sky turns gold
[00:05.00] Every story waiting to be told
[00:10.00] Headphones on, the world slows down
[00:15.00] Buzzing softly all around
[00:20.00] Hold the moment, let it glow
[00:25.00] Golden hour, nice and slow
[00:30.00] Bee is humming, hearts in tune
[00:35.00] See you underneath the moon`,
  's-midnight': `[00:00.00] Engines hum beneath the stars
[00:06.00] Neon rivers, passing cars
[00:12.00] Windows down and volume high
[00:18.00] Chasing lights across the sky
[00:24.00] Midnight drive, we come alive
[00:30.00] Midnight drive, we come alive`,
  's-slow': `Steam is rising from the cup
Morning light is coming up
No one rushing, nowhere to be
Just the music, you and me`,
}

export const SEED_PLAYLISTS: Playlist[] = []

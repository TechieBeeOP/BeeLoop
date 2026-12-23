import type { Playlist, Song } from './types'

const base = Date.UTC(2026, 11, 1)

export const SAMPLE_SONGS: Song[] = [
  { id: 's-midnight', title: 'Midnight Drive', artist: 'Neon Coast', album: 'Night Signals', genre: 'Pop', duration: 42, addedAt: base + 6, isSample: true, folder: 'Samples', cover: '/covers/midnight-drive.png', sampleSeed: 1 },
  { id: 's-golden', title: 'Golden Hour Vibes', artist: 'Luna Waves', album: 'Chill Beats', genre: 'Chill', duration: 40, addedAt: base + 5, isSample: true, folder: 'Samples', cover: '/covers/golden-hour-vibes.png', sampleSeed: 2 },
  { id: 's-slow', title: 'Slow Mornings', artist: 'Bee Music', album: 'Slow Mornings', genre: 'Jazz', duration: 44, addedAt: base + 4, isSample: true, folder: 'Samples', cover: '/covers/slow-mornings.png', sampleSeed: 3 },
  { id: 's-city', title: 'City Lights at Midnight', artist: 'Ayan Rahman', album: 'Midnight Drive', genre: 'Workout', duration: 38, addedAt: base + 3, isSample: true, folder: 'Samples', cover: '/covers/city-lights.png', sampleSeed: 4 },
  { id: 's-rain', title: 'Rain Over Dhaka', artist: 'Nila Chowdhury', album: 'Dhaka Rain', genre: 'Lo-Fi', duration: 46, addedAt: base + 2, isSample: true, folder: 'Samples', cover: '/covers/rain-over-dhaka.png', sampleSeed: 5 },
  { id: 's-evening', title: 'Evening Glow', artist: 'JVKE Lofi', album: 'Midnight Album', genre: 'Chill', duration: 40, addedAt: base + 1, isSample: true, folder: 'Samples', cover: '/covers/evening-glow.png', sampleSeed: 6 },
]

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

export const SEED_PLAYLISTS: Playlist[] = [
  { id: 'pl-feel-beat', name: 'Feel the Beat', description: 'Curated hits, fresh albums and top charts.', songIds: ['s-midnight', 's-city', 's-golden', 's-evening'], cover: '/art/featured-lime.png', createdAt: base + 10 },
  { id: 'pl-evening-chill', name: 'Evening Chill Mix', description: 'Relaxing beats for your night', songIds: ['s-evening', 's-rain', 's-slow', 's-golden'], cover: '/art/featured-terracotta.png', createdAt: base + 9 },
  { id: 'pl-golden-hour', name: 'Golden Hour Vibes', description: 'Chill Beats for Your Day', songIds: ['s-golden', 's-evening', 's-midnight', 's-slow'], cover: '/covers/golden-hour-vibes.png', createdAt: base + 8 },
  { id: 'pl-chill', name: 'Chill Vibes', description: 'Soft and slow', songIds: ['s-rain', 's-slow', 's-golden'], cover: '/covers/rain-over-dhaka.png', createdAt: base + 7 },
  { id: 'pl-top-hits', name: 'Top Hits', description: 'Everything on repeat', songIds: ['s-midnight', 's-city', 's-golden', 's-evening', 's-rain', 's-slow'], cover: '/covers/city-lights.png', createdAt: base + 6 },
  { id: 'pl-workout', name: 'Workout Energy', description: 'Keep moving', songIds: ['s-city', 's-midnight'], cover: '/covers/midnight-drive.png', createdAt: base + 5 },
]

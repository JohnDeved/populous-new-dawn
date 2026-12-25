import { AUDIO_PREFERENCES_KEY, DEFAULT_AUDIO_PREFERENCES } from '../app/audio-preferences.ts'

// A player who turned sound off earlier. Scenarios start here so that turning
// sound on stays a real change. default-sound.mjs covers the shipped default.
export function soundOffStorage(url) {
  const value = JSON.stringify({ version: 1, ...DEFAULT_AUDIO_PREFERENCES, sound: false })
  const localStorage = [{ name: AUDIO_PREFERENCES_KEY, value }]
  return { cookies: [], origins: [{ origin: new URL(url).origin, localStorage }] }
}

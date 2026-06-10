/**
 * Central Audio Manager using Howler.js
 * Replace placeholder paths with real audio files in /public/audio/
 *
 * PLACEHOLDER AUDIO PATHS — client should replace:
 *   /audio/home-ambient.mp3     — dark ambient lake soundscape
 *   /audio/fireplace.mp3        — crackling fireplace loop
 *   /audio/room-tone.mp3        — subtle wooden room ambience
 *   /audio/click-transition.mp3 — page click whoosh
 *   /audio/glass-break.mp3      — contact form send effect
 *   /audio/fire-whoosh.mp3      — fire whoosh transition
 *   /audio/rap-electronic-1.mp3 etc. — reference tracks
 */

import { Howl, Howler } from 'howler'

class AudioManager {
  constructor() {
    this.sounds = {}
    this.muted = false
    this.activeGenre = null
    this.activeGenreTrackIndex = 0
    this.initialized = false

    this.genres = {
      rap: ['/audio/rap-electronic-1.mp3', '/audio/rap-electronic-2.mp3'],
      orchestral: ['/audio/orchestral-1.mp3', '/audio/orchestral-2.mp3'],
      folk: ['/audio/folk-acoustic-1.mp3', '/audio/folk-acoustic-2.mp3']
    }
  }

  init() {
    if (this.initialized) return
    this.initialized = true

    this.sounds.homeAmbient = new Howl({
      src: ['/audio/home-ambient.mp3'],
      loop: true,
      volume: 0,
      html5: true,
      onloaderror: () => console.log('[Audio] home-ambient.mp3 not found — replace placeholder')
    })

    this.sounds.fireplace = new Howl({
      src: ['/audio/fireplace.mp3'],
      loop: true,
      volume: 0,
      html5: true,
      onloaderror: () => console.log('[Audio] fireplace.mp3 not found — replace placeholder')
    })

    this.sounds.roomTone = new Howl({
      src: ['/audio/room-tone.mp3'],
      loop: true,
      volume: 0,
      html5: true,
      onloaderror: () => console.log('[Audio] room-tone.mp3 not found — replace placeholder')
    })

    this.sounds.clickTransition = new Howl({
      src: ['/audio/click-transition.mp3'],
      volume: 0.7,
      onloaderror: () => {}
    })

    this.sounds.glassBreak = new Howl({
      src: ['/audio/glass-break.mp3'],
      volume: 0.8,
      onloaderror: () => {}
    })

    this.sounds.fireWhoosh = new Howl({
      src: ['/audio/fire-whoosh.mp3'],
      volume: 0.7,
      onloaderror: () => {}
    })

    // Pre-create genre sounds
    Object.entries(this.genres).forEach(([genre, tracks]) => {
      this.sounds[`${genre}_tracks`] = tracks.map((src, i) => new Howl({
        src: [src],
        loop: false,
        volume: 0,
        html5: true,
        onend: () => this._onTrackEnd(genre, i),
        onloaderror: () => console.log(`[Audio] ${src} not found — replace placeholder`)
      }))
    })
  }

  _onTrackEnd(genre, index) {
    if (this.activeGenre !== genre) return
    const tracks = this.sounds[`${genre}_tracks`]
    const next = (index + 1) % tracks.length
    this.activeGenreTrackIndex = next
    tracks[next].volume(0)
    tracks[next].play()
    tracks[next].fade(0, this.muted ? 0 : 0.75, 1500)
  }

  playHomeAmbient() {
    if (!this.initialized) return
    const s = this.sounds.homeAmbient
    if (!s.playing()) {
      s.play()
    }
    s.fade(s.volume(), this.muted ? 0 : 0.35, 2000)
  }

  stopHomeAmbient() {
    const s = this.sounds.homeAmbient
    if (s && s.playing()) {
      s.fade(s.volume(), 0, 1500)
      setTimeout(() => s.stop(), 1600)
    }
  }

  playFireplace() {
    if (!this.initialized) return
    const s = this.sounds.fireplace
    if (!s.playing()) s.play()
    s.fade(s.volume(), this.muted ? 0 : 0.4, 2000)
  }

  stopFireplace() {
    const s = this.sounds.fireplace
    if (s && s.playing()) {
      s.fade(s.volume(), 0, 1500)
      setTimeout(() => s.stop(), 1600)
    }
  }

  playRoomTone() {
    if (!this.initialized) return
    const s = this.sounds.roomTone
    if (!s.playing()) s.play()
    s.fade(s.volume(), this.muted ? 0 : 0.25, 2000)
  }

  stopRoomTone() {
    const s = this.sounds.roomTone
    if (s && s.playing()) {
      s.fade(s.volume(), 0, 1500)
      setTimeout(() => s.stop(), 1600)
    }
  }

  playClickTransition() {
    if (!this.initialized || this.muted) return
    this.sounds.clickTransition?.play()
  }

  playGlassBreak() {
    if (!this.initialized || this.muted) return
    this.sounds.glassBreak?.play()
  }

  playFireWhoosh() {
    if (!this.initialized || this.muted) return
    this.sounds.fireWhoosh?.play()
  }

  openGenre(genre) {
    if (!this.initialized) return
    // Stop current genre if different
    if (this.activeGenre && this.activeGenre !== genre) {
      this.closeGenre(this.activeGenre)
    }
    if (this.activeGenre === genre) {
      this.closeGenre(genre)
      return
    }
    this.activeGenre = genre
    this.activeGenreTrackIndex = 0
    const tracks = this.sounds[`${genre}_tracks`]
    if (!tracks) return
    const t = tracks[0]
    t.play()
    t.fade(0, this.muted ? 0 : 0.75, 1500)
  }

  closeGenre(genre) {
    const tracks = this.sounds[`${genre}_tracks`]
    if (!tracks) return
    tracks.forEach(t => {
      if (t.playing()) {
        t.fade(t.volume(), 0, 1000)
        setTimeout(() => t.stop(), 1100)
      }
    })
    if (this.activeGenre === genre) this.activeGenre = null
  }

  skipTrack() {
    if (!this.activeGenre) return
    const tracks = this.sounds[`${this.activeGenre}_tracks`]
    if (!tracks) return
    const current = this.activeGenreTrackIndex
    tracks[current].fade(tracks[current].volume(), 0, 500)
    setTimeout(() => tracks[current].stop(), 600)
    const next = (current + 1) % tracks.length
    this.activeGenreTrackIndex = next
    tracks[next].play()
    tracks[next].fade(0, this.muted ? 0 : 0.75, 1000)
  }

  setMute(muted) {
    this.muted = muted
    const targetVol = muted ? 0 : null

    const ambiences = ['homeAmbient', 'fireplace', 'roomTone']
    ambiences.forEach(key => {
      const s = this.sounds[key]
      if (!s) return
      if (s.playing()) {
        s.volume(muted ? 0 : (key === 'homeAmbient' ? 0.35 : key === 'fireplace' ? 0.4 : 0.25))
      }
    })

    if (this.activeGenre) {
      const tracks = this.sounds[`${this.activeGenre}_tracks`]
      if (tracks) {
        tracks.forEach(t => {
          if (t.playing()) t.volume(muted ? 0 : 0.75)
        })
      }
    }
  }

  stopAll() {
    this.stopHomeAmbient()
    this.stopFireplace()
    this.stopRoomTone()
    if (this.activeGenre) this.closeGenre(this.activeGenre)
  }
}

export const audioManager = new AudioManager()

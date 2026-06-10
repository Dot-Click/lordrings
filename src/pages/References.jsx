/**
 * References.jsx — Dark wooden room with three interactive doors.
 * Each door opens with 3D perspective animation and plays genre music.
 * Skip/Home controls drop from top on strings.
 */

import { useEffect, useRef, useState, useCallback } from 'react'
import { gsap } from 'gsap'
import MuteButton from '../components/MuteButton'
import TransitionOverlay from '../components/TransitionOverlay'
import NebulaDoor from '../effects/NebulaDoor'
import { audioManager } from '../audio/audioManager'
import './References.css'

const DOORS = [
  {
    id: 'rap',
    label: 'Rap / Electronic',
    sub: 'Hip-Hop · Trap · Electronic',
    nebulaA: '#3a0060',
    nebulaB: '#001a60',
    nebulaC: '#600030',
    lightColor: 'rgba(120, 40, 200, 0.6)'
  },
  {
    id: 'orchestral',
    label: 'Orchestral',
    sub: 'Cinematic · Classical · Symphonic',
    nebulaA: '#402000',
    nebulaB: '#001840',
    nebulaC: '#203800',
    lightColor: 'rgba(200, 160, 40, 0.6)'
  },
  {
    id: 'folk',
    label: 'Folk / Acoustic',
    sub: 'Indie · Singer-Songwriter · Acoustic',
    nebulaA: '#003020',
    nebulaB: '#204000',
    nebulaC: '#402800',
    lightColor: 'rgba(80, 180, 100, 0.5)'
  }
]

function Door({ door, isOpen, onToggle }) {
  const doorRef = useRef(null)
  const lightRef = useRef(null)

  useEffect(() => {
    if (!doorRef.current) return
    gsap.to(doorRef.current, {
      rotateY: isOpen ? -72 : 0,
      duration: 0.9,
      ease: 'power3.inOut',
      transformOrigin: 'left center',
      transformPerspective: 800
    })
    if (lightRef.current) {
      gsap.to(lightRef.current, {
        opacity: isOpen ? 1 : 0,
        duration: 0.6,
        ease: 'power2.inOut'
      })
    }
  }, [isOpen])

  return (
    <div className="door-wrap" style={{ '--light-color': door.lightColor }}>
      {/* Glow spilling from open door */}
      <div
        ref={lightRef}
        className="door-light-spill"
        style={{ opacity: 0, background: `radial-gradient(ellipse 200% 200% at 0% 50%, ${door.lightColor}, transparent 70%)` }}
        aria-hidden="true"
      />

      {/* Door frame */}
      <div className="door-frame" onClick={onToggle} role="button" tabIndex={0}
        aria-label={`${door.label} — ${isOpen ? 'close door' : 'open door'}`}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle() }}
      >
        {/* Door panel */}
        <div ref={doorRef} className={`door-panel ${isOpen ? 'open' : ''}`}>
          {/* Door top window */}
          <div className="door-window" aria-hidden="true">
            <NebulaDoor
              colorA={door.nebulaA}
              colorB={door.nebulaB}
              colorC={door.nebulaC}
              speed={isOpen ? 2.5 : 0.8}
            />
          </div>

          {/* Door panels decoration */}
          <div className="door-panel-deco upper" aria-hidden="true" />
          <div className="door-panel-deco lower" aria-hidden="true" />

          {/* Door knob */}
          <div className="door-knob" aria-hidden="true" />
        </div>

        {/* Label below frame */}
        <div className="door-label">
          <span className="door-label__main">{door.label}</span>
          <span className="door-label__sub">{door.sub}</span>
        </div>
      </div>

      {/* Dust particles when open */}
      {isOpen && <DustParticles color={door.lightColor} />}
    </div>
  )
}

function DustParticles({ color }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    c.width = 200; c.height = 400
    const particles = Array.from({ length: 30 }, () => ({
      x: Math.random() * 200,
      y: Math.random() * 400,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -(Math.random() * 0.8 + 0.2),
      life: Math.random(),
      size: Math.random() * 2 + 0.5
    }))
    let raf
    const draw = () => {
      ctx.clearRect(0, 0, 200, 400)
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.life -= 0.004
        if (p.life <= 0) { p.x = Math.random()*200; p.y = 400; p.life = 0.8 + Math.random()*0.2 }
        ctx.globalAlpha = p.life * 0.5
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI*2)
        ctx.fill()
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [color])
  return (
    <canvas ref={canvasRef} className="door-dust" aria-hidden="true"
      style={{ position: 'absolute', left: -40, top: 0, width: 200, height: '100%', pointerEvents: 'none', opacity: 0.7 }}
    />
  )
}

export default function References({ onNavigate }) {
  const transitionRef = useRef(null)
  const pageRef = useRef(null)
  const skipRef = useRef(null)
  const homeRef = useRef(null)
  const skipStringRef = useRef(null)
  const homeStringRef = useRef(null)
  const [openDoor, setOpenDoor] = useState(null)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    audioManager.playRoomTone()

    // Entry: buttons drop from top on strings
    const tl = gsap.timeline({ delay: 0.4 })
    gsap.set([skipRef.current, homeRef.current], { y: -80, opacity: 0 })
    gsap.set([skipStringRef.current, homeStringRef.current], { scaleY: 0, transformOrigin: 'top center' })

    tl.to([skipStringRef.current, homeStringRef.current], {
      scaleY: 1,
      duration: 0.4,
      stagger: 0.15,
      ease: 'power2.in'
    })
    .to([skipRef.current, homeRef.current], {
      y: 0,
      opacity: 1,
      duration: 0.7,
      stagger: 0.15,
      ease: 'bounce.out'
    }, '-=0.1')
    .add(() => {
      // Sway effect
      gsap.to(skipRef.current, { rotation: 2, duration: 1.8, yoyo: true, repeat: -1, ease: 'sine.inOut' })
      gsap.to(homeRef.current, { rotation: -2, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.3 })
      setEntered(true)
    })

    gsap.fromTo(pageRef.current, { opacity: 0 }, { opacity: 1, duration: 1.0, ease: 'power2.out' })

    return () => {
      audioManager.stopRoomTone()
      if (openDoor) audioManager.closeGenre(openDoor)
    }
  }, [])

  const toggleDoor = useCallback((id) => {
    if (openDoor === id) {
      audioManager.closeGenre(id)
      setOpenDoor(null)
    } else {
      if (openDoor) audioManager.closeGenre(openDoor)
      audioManager.openGenre(id)
      setOpenDoor(id)
    }
  }, [openDoor])

  const handleSkip = useCallback(() => {
    audioManager.skipTrack()
  }, [])

  const goHome = useCallback(() => {
    if (openDoor) audioManager.closeGenre(openDoor)
    audioManager.stopRoomTone()
    transitionRef.current?.transition(() => onNavigate('home'), 'white')
  }, [openDoor, onNavigate])

  return (
    <div ref={pageRef} className="references-page page">
      {/* Dark wooden room background */}
      <div className="references-bg" aria-hidden="true" />
      <div className="references-vignette" aria-hidden="true" />
      <div className="references-floor" aria-hidden="true" />

      {/* Ceiling controls on strings */}
      <div className="references-controls" aria-label="Room controls">
        {/* Skip string */}
        <div className="string-group">
          <div ref={skipStringRef} className="puppet-string" aria-hidden="true" />
          <button ref={skipRef} className="puppet-btn" onClick={handleSkip}
            aria-label="Skip to next track" disabled={!openDoor}>
            <span className="puppet-btn__icon">⏭</span>
            <span className="puppet-btn__label">Skip</span>
          </button>
        </div>

        {/* Home string */}
        <div className="string-group">
          <div ref={homeStringRef} className="puppet-string" aria-hidden="true" />
          <button ref={homeRef} className="puppet-btn" onClick={goHome}
            aria-label="Return to home">
            <span className="puppet-btn__icon">⌂</span>
            <span className="puppet-btn__label">Home</span>
          </button>
        </div>
      </div>

      {/* Page title */}
      <div className="references-title" aria-label="References">
        <span className="references-title__text">References</span>
        <span className="references-title__sub">Open a door to listen</span>
      </div>

      {/* Three doors */}
      <div className="doors-container" role="list" aria-label="Genre doors">
        {DOORS.map(door => (
          <div key={door.id} role="listitem">
            <Door
              door={door}
              isOpen={openDoor === door.id}
              onToggle={() => toggleDoor(door.id)}
            />
          </div>
        ))}
      </div>

      <MuteButton />
      <TransitionOverlay ref={transitionRef} />
    </div>
  )
}

/**
 * Home.jsx — Cinematic dark lake / starry night hero page.
 * Three.js water shader background with interactive ripples.
 * GSAP-driven reveal animation and page transitions.
 */

import { useEffect, useRef, useState, useCallback } from 'react'
import { gsap } from 'gsap'
import WaterScene from '../effects/WaterScene'
import MetallicText from '../components/MetallicText'
import MuteButton from '../components/MuteButton'
import TransitionOverlay from '../components/TransitionOverlay'
import { audioManager } from '../audio/audioManager'
import './Home.css'

export default function Home({ onNavigate }) {
  const transitionRef = useRef(null)
  const waterRef = useRef(null)
  const contentRef = useRef(null)
  const subtitleRef = useRef(null)
  const navRef = useRef(null)
  const [revealed, setRevealed] = useState(false)
  const [interacted, setInteracted] = useState(false)

  // Initial cinematic fade-in reveal
  useEffect(() => {
    const tl = gsap.timeline({ delay: 0.3 })
    // Start from black
    gsap.set(contentRef.current, { opacity: 0, y: 18 })
    gsap.set(subtitleRef.current, { opacity: 0 })
    gsap.set(navRef.current?.children || [], { opacity: 0, y: 28, filter: 'blur(8px)' })

    tl.to(contentRef.current, {
      opacity: 1,
      y: 0,
      duration: 2.2,
      ease: 'power2.out'
    })
    .to(subtitleRef.current, {
      opacity: 1,
      duration: 1.8,
      ease: 'power1.inOut'
    }, '-=1.2')
    .to(navRef.current?.children || [], {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      duration: 1.6,
      stagger: 0.35,
      ease: 'power2.out'
    }, '-=0.8')
    .add(() => setRevealed(true))

    return () => tl.kill()
  }, [])

  // First interaction → start audio
  const handleFirstInteraction = useCallback(() => {
    if (interacted) return
    setInteracted(true)
    audioManager.init()
    audioManager.playHomeAmbient()
  }, [interacted])

  // Navigate with cinematic transition
  const navigate = useCallback((destination, e) => {
    e?.preventDefault()
    handleFirstInteraction()
    audioManager.playClickTransition()
    audioManager.stopHomeAmbient()
    // Trigger a ripple at center-ish on nav click
    if (e && waterRef.current) {
      const rect = e.currentTarget?.closest?.('.home-page')?.getBoundingClientRect?.()
      if (rect) {
        waterRef.current.addRipple(
          (e.clientX - rect.left) / rect.width,
          1 - (e.clientY - rect.top) / rect.height
        )
      }
    }

    // Animate nav text shine before transition
    const navItems = navRef.current?.children
    if (navItems) {
      gsap.to(Array.from(navItems), {
        filter: 'brightness(3) blur(2px)',
        duration: 0.5,
        ease: 'power2.in'
      })
    }

    transitionRef.current?.transition(() => {
      onNavigate(destination)
    }, 'white')
  }, [handleFirstInteraction, onNavigate])

  return (
    <div
      className="home-page page"
      onClick={handleFirstInteraction}
      onTouchStart={handleFirstInteraction}
    >
      {/* Three.js Water + Sky Scene */}
      <WaterScene ref={waterRef} />

      {/* Fog / mist overlay layer */}
      <div className="home-mist" aria-hidden="true" />

      {/* Content */}
      <div ref={contentRef} className="home-content">
        {/* Business name / header */}
        <div ref={subtitleRef} className="home-subtitle" aria-label="Audio Engineering · Mixing & Mastering">
          <span className="home-subtitle__text">Audio Engineering</span>
          <span className="home-subtitle__divider" aria-hidden="true">·</span>
          <span className="home-subtitle__text">Mixing &amp; Mastering</span>
        </div>

        {/* Navigation — the two main metallic words */}
        <nav ref={navRef} className="home-nav" aria-label="Main navigation">
          <MetallicText
            className="home-nav__item"
            onClick={(e) => navigate('references', e)}
            aria-label="Navigate to References"
          >
            References
          </MetallicText>
          <MetallicText
            className="home-nav__item"
            onClick={(e) => navigate('contact', e)}
            aria-label="Navigate to Contact"
          >
            Contact
          </MetallicText>
        </nav>
      </div>

      {/* Vignette overlay */}
      <div className="home-vignette" aria-hidden="true" />

      {/* Interaction hint — fades out after first interaction */}
      {!interacted && (
        <div className="home-hint" aria-label="Tap anywhere to begin">
          <span className="home-hint__text">tap to awaken</span>
        </div>
      )}

      <MuteButton />
      <TransitionOverlay ref={transitionRef} />
    </div>
  )
}

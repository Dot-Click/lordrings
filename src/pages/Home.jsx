/**
 * Home.jsx — Cinematic lake at night.
 * The lake occupies ~73% of the screen. The text sits near the waterline.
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
  const [interacted, setInteracted] = useState(false)

  useEffect(() => {
    const tl = gsap.timeline({ delay: 0.6 })
    gsap.set(contentRef.current, { opacity: 0 })
    gsap.set(subtitleRef.current, { opacity: 0 })
    gsap.set(navRef.current?.children || [], { opacity: 0, y: 12 })

    tl.to(contentRef.current, {
      opacity: 1,
      duration: 3.0,
      ease: 'power1.inOut'
    })
    .to(subtitleRef.current, {
      opacity: 1,
      duration: 2.5,
      ease: 'power1.inOut'
    }, '-=2.0')
    .to(navRef.current?.children || [], {
      opacity: 1,
      y: 0,
      duration: 2.0,
      stagger: 0.5,
      ease: 'power2.out'
    }, '-=1.5')

    return () => tl.kill()
  }, [])

  const handleFirstInteraction = useCallback(() => {
    if (interacted) return
    setInteracted(true)
    audioManager.init()
    audioManager.playHomeAmbient()
  }, [interacted])

  const navigate = useCallback((destination, e) => {
    e?.preventDefault()
    handleFirstInteraction()
    audioManager.playClickTransition()
    audioManager.stopHomeAmbient()

    if (e && waterRef.current) {
      const page = e.currentTarget?.closest?.('.home-page')
      if (page) {
        const rect = page.getBoundingClientRect()
        waterRef.current.addRipple(
          (e.clientX - rect.left) / rect.width,
          1 - (e.clientY - rect.top) / rect.height
        )
      }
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
      <WaterScene ref={waterRef} />

      <div ref={contentRef} className="home-content">
        <div ref={subtitleRef} className="home-subtitle">
          <span className="home-subtitle__text">Audio Engineering</span>
          <span className="home-subtitle__dot" aria-hidden="true" />
          <span className="home-subtitle__text">Mixing &amp; Mastering</span>
        </div>

        <nav ref={navRef} className="home-nav" aria-label="Main navigation">
          <MetallicText
            className="home-nav__item"
            onClick={(e) => navigate('references', e)}
          >
            References
          </MetallicText>
          <MetallicText
            className="home-nav__item"
            onClick={(e) => navigate('contact', e)}
          >
            Contact
          </MetallicText>
        </nav>
      </div>

      {!interacted && (
        <div className="home-hint" aria-hidden="true">
          <span className="home-hint__text">tap to begin</span>
        </div>
      )}

      <MuteButton />
      <TransitionOverlay ref={transitionRef} />
    </div>
  )
}

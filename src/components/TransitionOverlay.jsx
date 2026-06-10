/**
 * TransitionOverlay.jsx
 * Cinematic page transition (white bloom / blur / ripple)
 * Inspired by PS2 boot animation + Kingdom Hearts boss defeat transition.
 */

import { useRef, forwardRef, useImperativeHandle } from 'react'
import './TransitionOverlay.css'

const TransitionOverlay = forwardRef(function TransitionOverlay({ type = 'white' }, ref) {
  const overlayRef = useRef(null)

  useImperativeHandle(ref, () => ({
    /**
     * Animate out (bloom to white/black), then call onMid, then fade back in.
     * @param {function} onMid - callback at peak of transition
     * @param {string} color - 'white' | 'black'
     */
    transition(onMid, color = 'white') {
      const el = overlayRef.current
      if (!el) { onMid?.(); return }
      el.style.background = color === 'black' ? '#000010' : '#fff'
      el.style.transition = 'none'
      el.style.opacity = '0'
      el.style.pointerEvents = 'all'

      // Bloom in
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.transition = 'opacity 0.9s ease-in'
          el.style.opacity = '1'
          setTimeout(() => {
            onMid?.()
            // Brief hold then fade out
            setTimeout(() => {
              el.style.transition = `opacity ${color === 'black' ? 1.4 : 1.1}s ease-out`
              el.style.opacity = '0'
              setTimeout(() => {
                el.style.pointerEvents = 'none'
              }, color === 'black' ? 1500 : 1200)
            }, 120)
          }, 950)
        })
      })
    }
  }))

  return (
    <div
      ref={overlayRef}
      className="transition-overlay"
      aria-hidden="true"
    />
  )
})

export default TransitionOverlay

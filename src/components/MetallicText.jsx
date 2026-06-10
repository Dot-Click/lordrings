/**
 * MetallicText.jsx
 * SVG-based metallic shimmer text with GSAP animation.
 * Inspired by LOTR silver title typography and Decemberists "Hazards of Love."
 */

import { useEffect, useRef, useState } from 'react'
import './MetallicText.css'

export default function MetallicText({ children, onClick, className = '', href }) {
  const textRef = useRef(null)
  const shimmerRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    // Animate shimmer sweep continuously
    const el = shimmerRef.current
    if (!el) return
    let start = null
    let raf

    const animate = (ts) => {
      if (!start) start = ts
      const elapsed = (ts - start) / 1000
      // Shimmer position: sweep across -20% to 120% of width every ~4s
      const pos = ((elapsed % 4) / 4) * 140 - 20
      el.style.setProperty('--shimmer-x', `${pos}%`)
      raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [])

  const handleClick = (e) => {
    if (onClick) onClick(e)
  }

  return (
    <span
      ref={textRef}
      className={`metallic-text ${hovered ? 'metallic-hovered' : ''} ${className}`}
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => setHovered(true)}
      onTouchEnd={() => { setTimeout(() => setHovered(false), 300) }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClick(e) }}
      aria-label={typeof children === 'string' ? children : undefined}
    >
      <span className="metallic-text__inner">{children}</span>
      <span ref={shimmerRef} className="metallic-text__shimmer" aria-hidden="true" />
    </span>
  )
}

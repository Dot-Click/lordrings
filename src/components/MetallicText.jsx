/**
 * MetallicText.jsx
 * Silver metallic typography — meant to feel like an engraved silver object
 * resting under moonlit water. Not a button. Not a UI element.
 */

import { useEffect, useRef, useState } from 'react'
import './MetallicText.css'

export default function MetallicText({ children, onClick, className = '' }) {
  const shimmerRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    const el = shimmerRef.current
    if (!el) return
    let raf, start = null

    const animate = (ts) => {
      if (!start) start = ts
      const elapsed = (ts - start) / 1000
      const pos = ((elapsed % 7) / 7) * 160 - 30
      el.style.setProperty('--shimmer-x', `${pos}%`)
      raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <span
      className={`metallic-text ${hovered ? 'metallic-hovered' : ''} ${className}`}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => setHovered(true)}
      onTouchEnd={() => setTimeout(() => setHovered(false), 400)}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick?.(e) }}
      aria-label={typeof children === 'string' ? children : undefined}
    >
      <span className="metallic-text__inner">{children}</span>
      <span ref={shimmerRef} className="metallic-text__shimmer" aria-hidden="true" />
    </span>
  )
}

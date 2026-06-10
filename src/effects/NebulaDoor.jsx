/**
 * NebulaDoor.jsx
 * Animated procedural nebula gradient for door windows.
 * No GIFs needed — pure canvas animation.
 */

import { useEffect, useRef } from 'react'

export default function NebulaDoor({ colorA, colorB, colorC, speed = 1 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const W = canvas.width = 120
    const H = canvas.height = 120
    let raf, t = 0

    const hexToRgb = (hex) => {
      const r = parseInt(hex.slice(1,3),16)
      const g = parseInt(hex.slice(3,5),16)
      const b = parseInt(hex.slice(5,7),16)
      return [r,g,b]
    }

    const [r1,g1,b1] = hexToRgb(colorA)
    const [r2,g2,b2] = hexToRgb(colorB)
    const [r3,g3,b3] = hexToRgb(colorC)

    const draw = () => {
      t += 0.008 * speed
      ctx.clearRect(0, 0, W, H)

      // Background
      ctx.fillStyle = '#050008'
      ctx.fillRect(0, 0, W, H)

      // Swirling nebula blobs
      for (let i = 0; i < 5; i++) {
        const bx = W/2 + Math.cos(t * (0.7+i*0.3) + i*1.3) * (W*0.3)
        const by = H/2 + Math.sin(t * (0.5+i*0.4) + i*0.9) * (H*0.3)
        const br = 35 + Math.sin(t * (0.8+i*0.25)) * 15

        let r, g, b
        if (i % 3 === 0) { r=r1; g=g1; b=b1 }
        else if (i % 3 === 1) { r=r2; g=g2; b=b2 }
        else { r=r3; g=g3; b=b3 }

        const alpha = 0.18 + Math.sin(t*(0.9+i*0.2)) * 0.08

        const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br)
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha+0.12})`)
        grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha*0.5})`)
        grad.addColorStop(1, 'rgba(0,0,0,0)')

        ctx.fillStyle = grad
        ctx.fillRect(0, 0, W, H)
      }

      // Star dots
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      for (let s = 0; s < 18; s++) {
        const sx = ((s * 37 + t * 2) % W)
        const sy = ((s * 61 + Math.sin(s + t*0.4)*20 + 30) % H)
        const ss = 0.5 + Math.sin(t*2 + s) * 0.3
        ctx.beginPath()
        ctx.arc(sx, sy, Math.max(0.1, ss), 0, Math.PI*2)
        ctx.fill()
      }

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => cancelAnimationFrame(raf)
  }, [colorA, colorB, colorC, speed])

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', borderRadius: '2px' }}
      aria-hidden="true"
    />
  )
}

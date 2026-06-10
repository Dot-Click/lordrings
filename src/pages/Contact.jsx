/**
 * Contact.jsx — Dark wooden table + parchment paper contact form.
 * Warm fireplace glow, wax seal send button, ink-style form.
 *
 * EMAIL INTEGRATION:
 * Replace the fetch call in handleSubmit with your real endpoint.
 * Options:
 *   - Formspree:  https://formspree.io/f/YOUR_FORM_ID
 *   - EmailJS:    use emailjs.send(serviceId, templateId, formData)
 *   - Netlify:    add netlify attribute to <form> and change method to POST
 *   - Custom:     fetch('/api/contact', { method:'POST', body: JSON.stringify(data) })
 */

import { useEffect, useRef, useState, useCallback } from 'react'
import { gsap } from 'gsap'
import MuteButton from '../components/MuteButton'
import TransitionOverlay from '../components/TransitionOverlay'
import { audioManager } from '../audio/audioManager'
import './Contact.css'

export default function Contact({ onNavigate }) {
  const transitionRef = useRef(null)
  const pageRef = useRef(null)
  const parchmentRef = useRef(null)
  const fireRef = useRef(null)
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | sending | success | error

  // Entry animation
  useEffect(() => {
    audioManager.playFireplace()
    gsap.fromTo(pageRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 1.2, ease: 'power2.out' }
    )
    gsap.fromTo(parchmentRef.current,
      { opacity: 0, y: 40, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 1.6, delay: 0.3, ease: 'power3.out' }
    )
    return () => audioManager.stopFireplace()
  }, [])

  // Fireplace flicker animation
  useEffect(() => {
    const el = fireRef.current
    if (!el) return
    let raf
    let t = 0
    const animate = () => {
      t += 0.02
      const r = 0.88 + Math.sin(t * 2.3) * 0.06 + Math.sin(t * 5.1) * 0.025
      const g = 0.45 + Math.sin(t * 1.8) * 0.04 + Math.sin(t * 4.3) * 0.02
      const b = 0.12 + Math.sin(t * 3.0) * 0.03
      const alpha = 0.28 + Math.sin(t * 2.7) * 0.07 + Math.sin(t * 6.1) * 0.025
      el.style.setProperty('--fire-r', Math.round(r * 255))
      el.style.setProperty('--fire-g', Math.round(g * 255))
      el.style.setProperty('--fire-b', Math.round(b * 255))
      el.style.setProperty('--fire-a', alpha.toFixed(3))
      raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [])

  const validate = () => {
    const e = {}
    if (!formData.name.trim()) e.name = 'Name is required'
    if (!formData.email.trim()) e.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) e.email = 'Enter a valid email'
    if (!formData.subject.trim()) e.subject = 'Subject is required'
    if (!formData.message.trim()) e.message = 'Message is required'
    return e
  }

  const handleChange = (e) => {
    setFormData(p => ({ ...p, [e.target.name]: e.target.value }))
    if (errors[e.target.name]) setErrors(p => ({ ...p, [e.target.name]: '' }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    setStatus('sending')
    audioManager.playGlassBreak()
    setTimeout(() => audioManager.playFireWhoosh(), 300)

    try {
      /**
       * ─── REPLACE THIS WITH YOUR EMAIL ENDPOINT ───
       * Example (Formspree):
       *   const res = await fetch('https://formspree.io/f/YOUR_FORM_ID', {
       *     method: 'POST',
       *     headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
       *     body: JSON.stringify(formData)
       *   })
       *   if (!res.ok) throw new Error('Failed')
       * ─────────────────────────────────────────────
       */
      await new Promise(resolve => setTimeout(resolve, 800)) // placeholder delay
      setStatus('success')

      // Success → fade to black → home
      setTimeout(() => {
        audioManager.stopFireplace()
        transitionRef.current?.transition(() => {
          onNavigate('home')
        }, 'black')
      }, 1200)

    } catch {
      setStatus('error')
    }
  }

  const goHome = () => {
    audioManager.stopFireplace()
    transitionRef.current?.transition(() => onNavigate('home'), 'white')
  }

  return (
    <div ref={pageRef} className="contact-page page">
      {/* Dark wooden table background */}
      <div className="contact-bg" aria-hidden="true" />

      {/* Fireplace glow overlay */}
      <div
        ref={fireRef}
        className="contact-fire-glow"
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse 140% 80% at 50% 110%,
            rgba(var(--fire-r,224),var(--fire-g,115),var(--fire-b,30),var(--fire-a,0.3)) 0%,
            rgba(var(--fire-r,224),var(--fire-g,115),var(--fire-b,30),calc(var(--fire-a,0.3)*0.4)) 40%,
            transparent 70%
          )`
        }}
      />

      {/* Shadow vignette */}
      <div className="contact-vignette" aria-hidden="true" />

      {/* Back button */}
      <button className="contact-back" onClick={goHome} aria-label="Return to home">
        <span>← Return</span>
      </button>

      {/* Parchment form */}
      <div ref={parchmentRef} className="contact-parchment-wrap">
        <div className="contact-parchment">
          <div className="parchment-header">
            <h1 className="parchment-title">Get in Touch</h1>
            <p className="parchment-subtitle">Mixing · Mastering · Production</p>
            <div className="parchment-divider" aria-hidden="true" />
          </div>

          {status === 'success' ? (
            <div className="parchment-success" role="status">
              <div className="success-seal" aria-hidden="true">✦</div>
              <p className="success-text">Your message has been sent.</p>
              <p className="success-sub">I'll be in touch with you shortly.</p>
            </div>
          ) : (
            <form
              className="parchment-form"
              onSubmit={handleSubmit}
              noValidate
              aria-label="Contact form"
            >
              <div className="form-row">
                <div className={`form-field ${errors.name ? 'has-error' : ''}`}>
                  <label htmlFor="name" className="form-label">Name</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Your name"
                    autoComplete="name"
                    aria-required="true"
                    aria-describedby={errors.name ? 'name-error' : undefined}
                  />
                  {errors.name && <span id="name-error" className="form-error" role="alert">{errors.name}</span>}
                </div>
                <div className={`form-field ${errors.email ? 'has-error' : ''}`}>
                  <label htmlFor="email" className="form-label">Email</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    autoComplete="email"
                    aria-required="true"
                    aria-describedby={errors.email ? 'email-error' : undefined}
                  />
                  {errors.email && <span id="email-error" className="form-error" role="alert">{errors.email}</span>}
                </div>
              </div>

              <div className={`form-field ${errors.subject ? 'has-error' : ''}`}>
                <label htmlFor="subject" className="form-label">Subject</label>
                <input
                  id="subject"
                  name="subject"
                  type="text"
                  className="form-input"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="Mixing · Mastering · Consultation..."
                  aria-required="true"
                  aria-describedby={errors.subject ? 'subject-error' : undefined}
                />
                {errors.subject && <span id="subject-error" className="form-error" role="alert">{errors.subject}</span>}
              </div>

              <div className={`form-field ${errors.message ? 'has-error' : ''}`}>
                <label htmlFor="message" className="form-label">Message</label>
                <textarea
                  id="message"
                  name="message"
                  className="form-input form-textarea"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Tell me about your project..."
                  rows={5}
                  aria-required="true"
                  aria-describedby={errors.message ? 'message-error' : undefined}
                />
                {errors.message && <span id="message-error" className="form-error" role="alert">{errors.message}</span>}
              </div>

              {status === 'error' && (
                <p className="form-send-error" role="alert">
                  Something went wrong. Please try again or email directly.
                </p>
              )}

              {/* Wax seal send button */}
              <div className="form-submit-wrap">
                <button
                  type="submit"
                  className={`wax-seal-btn ${status === 'sending' ? 'sending' : ''}`}
                  disabled={status === 'sending'}
                  aria-label="Send message"
                >
                  <span className="wax-seal__circle" aria-hidden="true">
                    <span className="wax-seal__symbol">{status === 'sending' ? '◈' : '✦'}</span>
                  </span>
                  <span className="wax-seal__label">
                    {status === 'sending' ? 'Sending...' : 'Send'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <MuteButton />
      <TransitionOverlay ref={transitionRef} />
    </div>
  )
}

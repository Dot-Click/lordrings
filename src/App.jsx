/**
 * App.jsx — Root component managing page state and transitions.
 * Pages: 'home' | 'contact' | 'references'
 */

import { useState, useCallback, Suspense, lazy } from 'react'
import Home from './pages/Home'

const Contact = lazy(() => import('./pages/Contact'))
const References = lazy(() => import('./pages/References'))

export default function App() {
  const [page, setPage] = useState('home')
  const [key, setKey] = useState(0) // force remount of Home for fade-in replay

  const navigate = useCallback((destination) => {
    if (destination === 'home') {
      setKey(k => k + 1)
    }
    setPage(destination)
  }, [])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {page === 'home' && (
        <Home key={`home-${key}`} onNavigate={navigate} />
      )}
      {page === 'contact' && (
        <Suspense fallback={<div style={{ background: '#000510', width: '100%', height: '100%' }} />}>
          <Contact onNavigate={navigate} />
        </Suspense>
      )}
      {page === 'references' && (
        <Suspense fallback={<div style={{ background: '#0c0806', width: '100%', height: '100%' }} />}>
          <References onNavigate={navigate} />
        </Suspense>
      )}
    </div>
  )
}

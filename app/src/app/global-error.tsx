'use client'

import { useEffect } from 'react'

/**
 * @brief last-resort fallback rendered when an error occurs outside the localized root layout
 * @param props error object and next.js reset callback
 * @return minimal html document with a reload button
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[GlobalError]:', error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#d7f2f9',
          fontFamily: 'sans-serif',
          padding: '1rem',
        }}
      >
        <div
          style={{
            maxWidth: '28rem',
            width: '100%',
            background: '#fff200',
            border: '4px solid #af0e14',
            borderRadius: '0.75rem',
            padding: '1.5rem',
            textAlign: 'center',
            color: '#af0e14',
          }}
        >
          <h1 style={{ marginTop: 0, fontSize: '1.5rem' }}>
            Service temporarily unavailable
          </h1>
          <p>
            We could not reach the server right now. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#af0e14',
              color: '#ffffff',
              border: 'none',
              borderRadius: '0.5rem',
              padding: '0.6rem 1.2rem',
              fontSize: '1rem',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}

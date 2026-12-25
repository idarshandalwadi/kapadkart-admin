import { useCallback, useEffect, useRef, useState } from 'react'

const OFFLINE_KEYFRAMES = `
@keyframes kkOfflineFadeUp {
  0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.98); }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes kkOfflinePulseRing {
  0% { transform: scale(0.92); opacity: 0.55; }
  70% { transform: scale(1.18); opacity: 0; }
  100% { transform: scale(1.18); opacity: 0; }
}
@keyframes kkOfflineFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}
@keyframes kkOfflineDotPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}
@keyframes kkOfflineShake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-4px); }
  40%, 80% { transform: translateX(4px); }
}
@keyframes kkOfflineShimmer {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(200%); }
}
@keyframes kkOfflineToastIn {
  0% { opacity: 0; transform: translate3d(-50%, -12px, 0) scale(0.96); }
  100% { opacity: 1; transform: translate3d(-50%, 0, 0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .kk-offline-anim, .kk-offline-ring, .kk-offline-float, .kk-offline-dot, .kk-offline-shake, .kk-offline-shimmer, .kk-offline-toast {
    animation: none !important;
  }
}
`

function OfflineIllustration({ checking }) {
  return (
    <div className="relative mx-auto flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
      <span
        className="kk-offline-ring pointer-events-none absolute inset-1 rounded-full bg-amber-400/35"
        style={{
          animation: checking
            ? 'kkOfflinePulseRing 1.1s cubic-bezier(0.22, 1, 0.36, 1) infinite'
            : 'kkOfflinePulseRing 2.6s cubic-bezier(0.22, 1, 0.36, 1) infinite',
        }}
        aria-hidden="true"
      />
      <svg
        width="96"
        height="96"
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="kk-offline-float relative h-24 w-24 sm:h-28 sm:w-28"
        style={{ animation: 'kkOfflineFloat 4s ease-in-out infinite' }}
      >
        <circle cx="48" cy="48" r="42" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.75" />
        <circle cx="48" cy="48" r="34" fill="#FEF3C7" fillOpacity="0.6" />
        <path
          d="M27 42C38.6 30.4 57.4 30.4 69 42"
          stroke={checking ? '#D97706' : '#B45309'}
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity={checking ? '0.65' : '0.32'}
        />
        <path
          d="M34.5 50.5C41.95 43.05 54.05 43.05 61.5 50.5"
          stroke={checking ? '#D97706' : '#B45309'}
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity={checking ? '0.85' : '0.55'}
        />
        <circle cx="48" cy="61" r="4" fill="#B45309" />
        {!checking && (
          <line
            x1="28"
            y1="26"
            x2="68"
            y2="66"
            stroke="#DC2626"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  )
}

export default function OfflineGate({ children, appLabel = 'KapadKart Admin' }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true
  )
  const [checking, setChecking] = useState(false)
  const [retryFeedback, setRetryFeedback] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  const [showReconnected, setShowReconnected] = useState(false)
  const wasOfflineRef = useRef(false)
  const toastTimerRef = useRef(null)

  const clearToastTimer = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
  }

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      setChecking(false)
      setRetryFeedback('')
      if (wasOfflineRef.current) {
        setShowReconnected(true)
        clearToastTimer()
        toastTimerRef.current = setTimeout(() => {
          setShowReconnected(false)
          wasOfflineRef.current = false
        }, 3500)
      }
    }

    const handleOffline = () => {
      setIsOnline(false)
      wasOfflineRef.current = true
      setShowReconnected(false)
      setRetryFeedback('')
      clearToastTimer()
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearToastTimer()
    }
  }, [])

  const handleRetry = useCallback(async () => {
    if (checking) return
    setChecking(true)
    setRetryFeedback('')

    const startedAt = Date.now()
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4500)

    try {
      const probeUrl = `${window.location.origin}${import.meta.env.BASE_URL || '/'}manifest.webmanifest?t=${Date.now()}`
      const res = await fetch(probeUrl, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      const elapsed = Date.now() - startedAt
      if (elapsed < 450) {
        await new Promise((r) => setTimeout(r, 450 - elapsed))
      }

      if (res.ok || res.type === 'opaque') {
        setIsOnline(true)
        setShowReconnected(true)
        wasOfflineRef.current = false
        setRetryFeedback('')
        clearToastTimer()
        toastTimerRef.current = setTimeout(() => setShowReconnected(false), 3500)
      } else {
        setRetryFeedback('Still unable to reach the server. Please try again in a moment.')
        setShakeKey((k) => k + 1)
      }
    } catch {
      clearTimeout(timeoutId)
      const elapsed = Date.now() - startedAt
      if (elapsed < 450) {
        await new Promise((r) => setTimeout(r, 450 - elapsed))
      }
      setIsOnline(false)
      setRetryFeedback('Still offline — please check your Wi-Fi or mobile data and try again.')
      setShakeKey((k) => k + 1)
    } finally {
      setChecking(false)
    }
  }, [checking])

  if (!isOnline) {
    const logoSrc = `${import.meta.env.BASE_URL || '/'}kapad-kart-logo.svg`
    return (
      <>
        <style>{OFFLINE_KEYFRAMES}</style>
        <main
          className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f8fafc] px-4 py-8 text-[#0f172a]"
          style={{
            fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            paddingTop: 'max(2rem, env(safe-area-inset-top))',
            paddingBottom: 'max(2rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            backgroundImage:
              'radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.08), transparent 55%)',
          }}
          role="alert"
          aria-live="assertive"
        >
          <section
            className="kk-offline-anim w-full max-w-[440px] rounded-2xl border border-[#e2e8f0] bg-white p-6 text-center shadow-[0_18px_48px_rgba(15,23,42,0.08)] sm:rounded-3xl sm:p-8"
            style={{ animation: 'kkOfflineFadeUp 360ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-left">
                <img
                  src={logoSrc}
                  alt={appLabel}
                  width="32"
                  height="32"
                  className="h-8 w-8 rounded-lg"
                />
                <span className="text-sm font-bold tracking-tight text-[#0f172a]">{appLabel}</span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  checking
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                <span
                  className={`kk-offline-dot h-1.5 w-1.5 rounded-full ${
                    checking ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ animation: 'kkOfflineDotPulse 1.6s ease-in-out infinite' }}
                  aria-hidden="true"
                />
                {checking ? 'Checking…' : 'Offline'}
              </span>
            </div>

            <OfflineIllustration checking={checking} />

            <h1 className="mt-5 text-xl font-bold tracking-tight text-[#0f172a] sm:text-2xl">
              {checking ? 'Checking Connection…' : 'You’re Out of Connection'}
            </h1>
            <p className="mx-auto mt-2 max-w-[34ch] text-sm leading-relaxed text-[#475569]">
              We couldn’t reach the internet right now. Your saved data is safe on the server.
            </p>

            <ul className="mt-5 space-y-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-left text-xs text-[#334155]">
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
                  1
                </span>
                <span>Check that Wi-Fi or mobile data is turned on</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
                  2
                </span>
                <span>Turn Airplane mode off, or reconnect your router</span>
              </li>
            </ul>

            {retryFeedback && (
              <div
                key={shakeKey}
                className="kk-offline-shake mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                style={{ animation: 'kkOfflineShake 320ms ease-in-out' }}
                role="status"
              >
                {retryFeedback}
              </div>
            )}

            <button
              type="button"
              onClick={handleRetry}
              disabled={checking}
              aria-busy={checking}
              className="relative mt-5 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#d97706] px-5 py-3 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(217,119,6,0.28)] transition-[transform,opacity,background-color] duration-150 hover:bg-[#b45309] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d97706] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-80"
            >
              {checking && (
                <span
                  className="kk-offline-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  style={{ animation: 'kkOfflineShimmer 1.1s linear infinite' }}
                  aria-hidden="true"
                />
              )}
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={checking ? 'animate-spin' : undefined}
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              <span>{checking ? 'Checking Connection…' : 'Try Again'}</span>
            </button>

            <p className="mt-4 text-[11px] leading-relaxed text-[#64748b]">
              {appLabel} will reopen automatically as soon as your connection returns.
            </p>
          </section>
        </main>
      </>
    )
  }

  return (
    <>
      <style>{OFFLINE_KEYFRAMES}</style>
      {showReconnected && (
        <div
          className="kk-offline-toast fixed top-4 left-1/2 z-[1000] flex max-w-[92vw] items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/95 px-4 py-2 text-xs font-semibold text-emerald-100 shadow-[0_12px_28px_rgba(0,0,0,0.28)]"
          style={{
            animation: 'kkOfflineToastIn 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
            top: 'max(1rem, env(safe-area-inset-top))',
          }}
          role="status"
          aria-live="polite"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>Back online — connection restored</span>
        </div>
      )}
      {children}
    </>
  )
}

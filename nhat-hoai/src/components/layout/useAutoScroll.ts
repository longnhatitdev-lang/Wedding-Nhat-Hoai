'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UseAutoScrollOptions = {
  speed?: number
  enabled?: boolean
  scrollContainer?: React.RefObject<HTMLElement | null>
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target as HTMLElement).isContentEditable
}

export function useAutoScroll(options: UseAutoScrollOptions = {}) {
  const { speed = 1.6, enabled = true, scrollContainer } = options

  const rafRef = useRef<number | null>(null)
  const resumeTimerRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const pausedRef = useRef(false)
  const isHoldingRef = useRef(false)
  const directionRef = useRef<1 | -1>(1)
  const speedRef = useRef(speed)
  const enabledRef = useRef(enabled)

  const topRef = useRef(0)
  const lastAppliedTopRef = useRef(0)
  const lastScrollTopRef = useRef(0)
  const lastFrameTimeRef = useRef(0)
  const isApplyingScrollRef = useRef(false)
  const maxTopRef = useRef(0)
  const lastMeasureRef = useRef(0)
  const pendingReturnRef = useRef(false)
  const dwellUntilRef = useRef(0)
  const returnAnimRef = useRef<{ from: number; start: number; duration: number } | null>(null)

  const blockedKeysRef = useRef<Set<string>>(new Set())
  const containerRef = useRef(scrollContainer)
  useEffect(() => {
    containerRef.current = scrollContainer
  }, [scrollContainer])

  const [isAutoScrolling, setIsAutoScrolling] = useState(false)
  const [isPausedByUser, setIsPausedByUser] = useState(false)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  const getScrollEl = useCallback((): HTMLElement => {
    return (
      containerRef.current?.current ??
      (document.scrollingElement as HTMLElement | null) ??
      document.documentElement
    )
  }, [])

  const isBlocked = useCallback(() => {
    if (!enabledRef.current) return true
    if (blockedKeysRef.current.size > 0) return true
    if (typeof document !== 'undefined' && document.body.classList.contains('lcln-in-intro-active')) return true
    return false
  }, [])

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    if (runningRef.current) setIsPausedByUser(true)
    runningRef.current = false
    pausedRef.current = false
    returnAnimRef.current = null
    pendingReturnRef.current = false
    dwellUntilRef.current = 0
    setIsAutoScrolling(false)
    clearResumeTimer()

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [clearResumeTimer])

  const ensureLoopRunning = useCallback(
    (initialPaused: boolean) => {
      if (isBlocked()) return
      if (runningRef.current) return

      const initialEl = getScrollEl()
      topRef.current = initialEl.scrollTop
      lastAppliedTopRef.current = initialEl.scrollTop
      lastScrollTopRef.current = initialEl.scrollTop
      lastFrameTimeRef.current = performance.now()
      pausedRef.current = initialPaused
      runningRef.current = true
      setIsAutoScrolling(true)

      const tick = (now: number) => {
        if (!runningRef.current) return

        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTimeRef.current) / 1000))
        lastFrameTimeRef.current = now

        if (!pausedRef.current && !isHoldingRef.current && !isBlocked() && !document.hidden) {
          const el = getScrollEl()

          // Đo kích thước tối đa mỗi 400ms để tránh ép layout ở mọi frame (nguyên nhân giật lag).
          if (now - lastMeasureRef.current > 400) {
            lastMeasureRef.current = now
            maxTopRef.current = Math.max(0, el.scrollHeight - el.clientHeight)
          }
          const maxScrollTop = maxTopRef.current
          const anim = returnAnimRef.current

          if (anim) {
            // Về đầu trang bằng chuyển động mượt (ease-in-out).
            const t = Math.min(1, (now - anim.start) / anim.duration)
            const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
            const y = anim.from * (1 - eased)
            topRef.current = y
            lastAppliedTopRef.current = y
            isApplyingScrollRef.current = true
            el.scrollTop = y
            isApplyingScrollRef.current = false
            if (t >= 1) {
              returnAnimRef.current = null
              pendingReturnRef.current = false
              directionRef.current = 1
              dwellUntilRef.current = now + 1200
            }
          } else if (now >= dwellUntilRef.current) {
            const external = el.scrollTop
            if (Math.abs(external - lastAppliedTopRef.current) > 4) {
              topRef.current = external
            }
            const dir = directionRef.current
            const atBottom = maxScrollTop > 0 && topRef.current >= maxScrollTop - 1
            const atTop = topRef.current <= 0

            if (dir === 1 && atBottom) {
              // Tới cuối trang: dừng giây lát rồi tự cuộn mượt về đầu trang.
              if (!pendingReturnRef.current) {
                pendingReturnRef.current = true
                dwellUntilRef.current = now + 1500
              } else {
                pendingReturnRef.current = false
                returnAnimRef.current = {
                  from: topRef.current,
                  start: now,
                  duration: Math.min(5000, Math.max(1800, topRef.current * 0.6)),
                }
              }
            } else {
              if (dir === -1 && atTop) directionRef.current = 1
              const stepPx = directionRef.current * (speedRef.current * 60) * dt
              const nextTop = Math.max(0, Math.min(maxScrollTop, topRef.current + stepPx))
              if (Math.abs(nextTop - topRef.current) > 0.01) {
                topRef.current = nextTop
                lastAppliedTopRef.current = nextTop
                isApplyingScrollRef.current = true
                el.scrollTop = nextTop
                isApplyingScrollRef.current = false
              }
            }
          }
        }

        rafRef.current = window.requestAnimationFrame(tick)
      }

      rafRef.current = window.requestAnimationFrame(tick)
    },
    [getScrollEl, isBlocked]
  )

  const start = useCallback(() => {
    directionRef.current = 1
    clearResumeTimer()
    if (isBlocked()) return
    setIsPausedByUser(false)
    ensureLoopRunning(false)
  }, [clearResumeTimer, ensureLoopRunning, isBlocked])

  const setBlocked = useCallback(
    (key: string, blocked: boolean) => {
      if (blocked) {
        blockedKeysRef.current.add(key)
        stop()
      } else {
        blockedKeysRef.current.delete(key)
      }
    },
    [stop]
  )

  useEffect(() => {
    if (!enabled) return

    const pauseForInteraction = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.lcln-scroll-resume')) return
      if (!runningRef.current) return
      stop()
    }
    const pauseForKeyboard = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) {
        pauseForInteraction(event)
      }
    }

    window.addEventListener('pointerdown', pauseForInteraction, { passive: true })
    window.addEventListener('wheel', pauseForInteraction, { passive: true })
    window.addEventListener('keydown', pauseForKeyboard)
    return () => {
      window.removeEventListener('pointerdown', pauseForInteraction)
      window.removeEventListener('wheel', pauseForInteraction)
      window.removeEventListener('keydown', pauseForKeyboard)
    }
  }, [enabled, stop])

  useEffect(() => {
    return () => stop()
  }, [stop])

  return {
    isAutoScrolling,
    isPausedByUser,
    start,
    stop,
    setBlocked,
    toggle: isAutoScrolling ? stop : start,
  }
}

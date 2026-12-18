'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UseAutoScrollOptions = {
  speed?: number
  enabled?: boolean
  scrollContainer?: React.RefObject<HTMLElement | null>
}

const RETURN_SPEED_MULTIPLIER = 2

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
  const manualDirectionRef = useRef<1 | -1 | null>(null)
  const speedRef = useRef(speed)
  const enabledRef = useRef(enabled)

  const topRef = useRef(0)
  const lastAppliedTopRef = useRef(0)
  const lastFrameTimeRef = useRef(0)
  const maxTopRef = useRef(0)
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
  const scrollAvailabilityRef = useRef({ canScrollUp: false, canScrollDown: true })
  const [scrollAvailability, setScrollAvailability] = useState(scrollAvailabilityRef.current)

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

  const updateScrollAvailability = useCallback(() => {
    const el = getScrollEl()
    const next = {
      canScrollUp: el.scrollTop > 1,
      canScrollDown: maxTopRef.current - el.scrollTop > 1,
    }
    const previous = scrollAvailabilityRef.current
    if (next.canScrollUp !== previous.canScrollUp || next.canScrollDown !== previous.canScrollDown) {
      scrollAvailabilityRef.current = next
      setScrollAvailability(next)
    }
  }, [getScrollEl])

  const measureScrollBounds = useCallback(() => {
    const el = getScrollEl()
    maxTopRef.current = Math.max(0, el.scrollHeight - el.clientHeight)
    updateScrollAvailability()
  }, [getScrollEl, updateScrollAvailability])

  const isBlocked = useCallback(() => {
    if (!enabledRef.current) return true
    if (blockedKeysRef.current.size > 0) return true
    if (typeof document !== 'undefined' && document.body.classList.contains('lcln-album-modal-open')) return true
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
    manualDirectionRef.current = null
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
      lastFrameTimeRef.current = performance.now()
      measureScrollBounds()
      pausedRef.current = initialPaused
      runningRef.current = true
      setIsAutoScrolling(true)

      const tick = (now: number) => {
        if (!runningRef.current) return

        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTimeRef.current) / 1000))
        lastFrameTimeRef.current = now

        if (!pausedRef.current && !isHoldingRef.current && !isBlocked() && !document.hidden) {
          const el = getScrollEl()

          const maxScrollTop = maxTopRef.current
          const anim = returnAnimRef.current

          if (manualDirectionRef.current !== null) {
            const external = el.scrollTop
            if (Math.abs(external - lastAppliedTopRef.current) > 4) {
              topRef.current = external
            }
            const manualDirection = manualDirectionRef.current
            const atBoundary =
              manualDirection === 1
                ? topRef.current >= maxScrollTop - 1
                : topRef.current <= 0

            if (atBoundary) {
              manualDirectionRef.current = null
              runningRef.current = false
              setIsAutoScrolling(false)
              setIsPausedByUser(true)
              updateScrollAvailability()
            } else {
              const stepPx = manualDirection * (speedRef.current * 60) * dt
              const nextTop = Math.max(0, Math.min(maxScrollTop, topRef.current + stepPx))
              if (Math.abs(nextTop - topRef.current) > 0.01) {
                topRef.current = nextTop
                lastAppliedTopRef.current = nextTop
                el.scrollTop = nextTop
              }
            }
          } else if (anim) {
            // Về đầu trang bằng chuyển động mượt (ease-in-out).
            const t = Math.min(1, (now - anim.start) / anim.duration)
            const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
            const y = anim.from * (1 - eased)
            topRef.current = y
            lastAppliedTopRef.current = y
            el.scrollTop = y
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
                const returnSpeed = Math.max(1, speedRef.current * 60 * RETURN_SPEED_MULTIPLIER)
                returnAnimRef.current = {
                  from: topRef.current,
                  start: now,
                  duration: Math.max(1800, (topRef.current / returnSpeed) * 1000),
                }
              }
            } else {
              if (dir === -1 && atTop) directionRef.current = 1
              const stepPx = directionRef.current * (speedRef.current * 60) * dt
              const nextTop = Math.max(0, Math.min(maxScrollTop, topRef.current + stepPx))
              if (Math.abs(nextTop - topRef.current) > 0.01) {
                topRef.current = nextTop
                lastAppliedTopRef.current = nextTop
                el.scrollTop = nextTop
              }
            }
          }
        }

        if (runningRef.current) {
          rafRef.current = window.requestAnimationFrame(tick)
        }
      }

      rafRef.current = window.requestAnimationFrame(tick)
    },
    [getScrollEl, isBlocked, measureScrollBounds, updateScrollAvailability]
  )

  const start = useCallback(() => {
    directionRef.current = 1
    manualDirectionRef.current = null
    clearResumeTimer()
    if (isBlocked()) return
    setIsPausedByUser(false)
    ensureLoopRunning(false)
  }, [clearResumeTimer, ensureLoopRunning, isBlocked])

  const scrollInDirection = useCallback(
    (direction: -1 | 1) => {
      if (isBlocked()) return
      const el = getScrollEl()
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight)
      if (direction === 1 ? el.scrollTop >= maxTop - 1 : el.scrollTop <= 1) {
        updateScrollAvailability()
        return
      }
      manualDirectionRef.current = direction
      returnAnimRef.current = null
      pendingReturnRef.current = false
      dwellUntilRef.current = 0
      setIsPausedByUser(false)
      ensureLoopRunning(false)
    },
    [ensureLoopRunning, getScrollEl, isBlocked, updateScrollAvailability]
  )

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

    const scrollContainerEl = containerRef.current?.current ?? null
    const scrollTarget = scrollContainerEl ?? window
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(measureScrollBounds)
    observer?.observe(document.documentElement)
    if (document.body) observer?.observe(document.body)
    const initialMeasureFrame = window.requestAnimationFrame(measureScrollBounds)
    scrollTarget.addEventListener('scroll', updateScrollAvailability, { passive: true })
    window.addEventListener('resize', measureScrollBounds, { passive: true })

    const pauseForInteraction = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.lcln-scroll-controls')) return
      if (document.body.classList.contains('lcln-album-modal-open')) return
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
      window.cancelAnimationFrame(initialMeasureFrame)
      observer?.disconnect()
      scrollTarget.removeEventListener('scroll', updateScrollAvailability)
      window.removeEventListener('resize', measureScrollBounds)
      window.removeEventListener('pointerdown', pauseForInteraction)
      window.removeEventListener('wheel', pauseForInteraction)
      window.removeEventListener('keydown', pauseForKeyboard)
    }
  }, [enabled, measureScrollBounds, stop, updateScrollAvailability])

  useEffect(() => {
    return () => stop()
  }, [stop])

  return {
    isAutoScrolling,
    isPausedByUser,
    start,
    stop,
    scrollInDirection,
    canScrollUp: scrollAvailability.canScrollUp,
    canScrollDown: scrollAvailability.canScrollDown,
    setBlocked,
    toggle: isAutoScrolling ? stop : start,
  }
}

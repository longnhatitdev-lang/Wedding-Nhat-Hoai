'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UseAutoScrollOptions = {
  speed?: number
  resumeDelayMs?: number
  enabled?: boolean
  scrollContainer?: React.RefObject<HTMLElement | null>
}

const EXCLUDED_TARGET_SELECTOR =
  '.wedding-modal, #qrModal, .lightbox-modal, .lcln-ls-viewer, #lcln-celebration, #js-wall-list, .content_map.is-interactive, #lcln-venue-video.is-interactive'

function isExcludedEventTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(EXCLUDED_TARGET_SELECTOR))
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target as HTMLElement).isContentEditable
}

export function useAutoScroll(options: UseAutoScrollOptions = {}) {
  const { speed = 1.6, resumeDelayMs = 750, enabled = true, scrollContainer } = options

  const rafRef = useRef<number | null>(null)
  const resumeTimerRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const pausedRef = useRef(false)
  const isHoldingRef = useRef(false)
  const directionRef = useRef<1 | -1>(1)
  const speedRef = useRef(speed)
  const enabledRef = useRef(enabled)
  const resumeDelayRef = useRef(resumeDelayMs)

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

  const touchYRef = useRef(0)
  const touchStartYRef = useRef(0)
  const touchStartXRef = useRef(0)
  const touchTrackedRef = useRef(false)
  const hasVerticalSwipeRef = useRef(false)

  const blockedKeysRef = useRef<Set<string>>(new Set())
  const containerRef = useRef(scrollContainer)
  useEffect(() => {
    containerRef.current = scrollContainer
  }, [scrollContainer])

  const [isAutoScrolling, setIsAutoScrolling] = useState(false)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    resumeDelayRef.current = resumeDelayMs
  }, [resumeDelayMs])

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
    ensureLoopRunning(false)
  }, [clearResumeTimer, ensureLoopRunning])

  const scheduleResume = useCallback(
    (delayMs?: number) => {
      clearResumeTimer()
      if (isHoldingRef.current || isBlocked()) return
      const wait = delayMs ?? resumeDelayRef.current
      resumeTimerRef.current = window.setTimeout(() => {
        resumeTimerRef.current = null
        if (!runningRef.current || isHoldingRef.current || isBlocked()) return
        const el = getScrollEl()
        topRef.current = el.scrollTop
        lastAppliedTopRef.current = el.scrollTop
        lastScrollTopRef.current = el.scrollTop
        lastFrameTimeRef.current = performance.now()
        pausedRef.current = false
      }, wait)
    },
    [clearResumeTimer, getScrollEl, isBlocked]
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
    const el = getScrollEl()

    const onWheel = (e: WheelEvent) => {
      if (isBlocked() || isExcludedEventTarget(e.target)) return
      returnAnimRef.current = null
      pendingReturnRef.current = false
      dwellUntilRef.current = 0
      if (Math.abs(e.deltaY) > 1) {
        directionRef.current = e.deltaY > 0 ? 1 : -1
      }
      if (!runningRef.current) {
        ensureLoopRunning(true)
      } else {
        pausedRef.current = true
      }
      scheduleResume()
    }

    const onTouchStart = (e: TouchEvent) => {
      if (isBlocked() || isExcludedEventTarget(e.target)) {
        touchTrackedRef.current = false
        return
      }
      const t = e.touches?.[0]
      if (!t) return
      returnAnimRef.current = null
      pendingReturnRef.current = false
      dwellUntilRef.current = 0
      isHoldingRef.current = true
      touchTrackedRef.current = true
      hasVerticalSwipeRef.current = false
      touchYRef.current = t.clientY
      touchStartYRef.current = t.clientY
      touchStartXRef.current = t.clientX
      clearResumeTimer()
      if (runningRef.current) {
        pausedRef.current = true
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!touchTrackedRef.current || isBlocked()) return
      const t = e.touches?.[0]
      if (!t) return
      isHoldingRef.current = true
      clearResumeTimer()
      if (runningRef.current) {
        pausedRef.current = true
      }

      const y = t.clientY
      const x = t.clientX
      if (Math.abs(y - touchYRef.current) > 4) {
        directionRef.current = y < touchYRef.current ? 1 : -1
        touchYRef.current = y
      }
      const totalDy = Math.abs(y - touchStartYRef.current)
      const totalDx = Math.abs(x - touchStartXRef.current)
      if (totalDy > 8 && totalDy >= totalDx) {
        hasVerticalSwipeRef.current = true
      }
    }

    const onTouchEndOrCancel = (e: TouchEvent) => {
      if (e.touches.length > 0) return
      isHoldingRef.current = false
      const hadSwipe = touchTrackedRef.current && hasVerticalSwipeRef.current
      touchTrackedRef.current = false
      hasVerticalSwipeRef.current = false

      if (isBlocked()) return
      if (!runningRef.current && hadSwipe) {
        ensureLoopRunning(true)
        scheduleResume()
      } else if (runningRef.current) {
        scheduleResume()
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if (isBlocked() || isExcludedEventTarget(e.target)) return
      isHoldingRef.current = true
      clearResumeTimer()
      if (runningRef.current) {
        pausedRef.current = true
      }
    }

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if (!isHoldingRef.current) return
      isHoldingRef.current = false
      if (runningRef.current && !isBlocked()) {
        scheduleResume()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isBlocked() || isEditableElement(e.target)) return
      let handled = false
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        directionRef.current = 1
        handled = true
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        directionRef.current = -1
        handled = true
      }
      if (!handled) return
      if (!runningRef.current) {
        ensureLoopRunning(true)
      } else {
        pausedRef.current = true
      }
      scheduleResume()
    }

    const onScroll = () => {
      if (isApplyingScrollRef.current) return
      const currentEl = getScrollEl()
      const curTop = currentEl.scrollTop
      // Bỏ qua sự kiện scroll do chính auto-scroll tạo ra (tránh làm tròn mất phần lẻ => giật).
      if (runningRef.current && !pausedRef.current && !isHoldingRef.current && Math.abs(curTop - lastAppliedTopRef.current) < 2) {
        lastScrollTopRef.current = curTop
        return
      }
      returnAnimRef.current = null
      pendingReturnRef.current = false
      if (curTop > lastScrollTopRef.current + 1) directionRef.current = 1
      else if (curTop < lastScrollTopRef.current - 1) directionRef.current = -1
      lastScrollTopRef.current = curTop
      topRef.current = curTop
      lastAppliedTopRef.current = curTop

      if (runningRef.current && pausedRef.current && !isHoldingRef.current && !isBlocked()) {
        scheduleResume(Math.min(resumeDelayRef.current, 450))
      }
    }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEndOrCancel, { passive: true })
    window.addEventListener('touchcancel', onTouchEndOrCancel, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUpOrCancel, { passive: true })
    window.addEventListener('pointercancel', onPointerUpOrCancel, { passive: true })
    window.addEventListener('keydown', onKeyDown, { passive: true })
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEndOrCancel)
      window.removeEventListener('touchcancel', onTouchEndOrCancel)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUpOrCancel)
      window.removeEventListener('pointercancel', onPointerUpOrCancel)
      window.removeEventListener('keydown', onKeyDown)
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
      clearResumeTimer()
    }
  }, [enabled, getScrollEl, isBlocked, ensureLoopRunning, scheduleResume, clearResumeTimer])

  useEffect(() => {
    return () => stop()
  }, [stop])

  return {
    isAutoScrolling,
    start,
    stop,
    setBlocked,
    toggle: isAutoScrolling ? stop : start,
  }
}

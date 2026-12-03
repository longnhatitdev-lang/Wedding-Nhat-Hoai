'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UseAutoScrollOptions = {
  speed?: number
  resumeDelayMs?: number
  scrollContainer?: React.RefObject<HTMLElement | null>
}

export function useAutoScroll(options: UseAutoScrollOptions = {}) {
  const { speed = 1.8, resumeDelayMs = 1000, scrollContainer } = options

  const rafRef = useRef<number | null>(null)
  const resumeTimerRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const pausedRef = useRef(false)
  const directionRef = useRef<1 | -1>(1)
  const speedRef = useRef(speed)
  const topRef = useRef(0)
  const lastScrollTopRef = useRef(0)
  const touchYRef = useRef(0)
  // Store scrollContainer ref internally so callbacks don't have it as a dep
  const containerRef = useRef(scrollContainer)
  useEffect(() => { containerRef.current = scrollContainer }, [scrollContainer])

  const [isAutoScrolling, setIsAutoScrolling] = useState(false)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    runningRef.current = false
    pausedRef.current = false
    setIsAutoScrolling(false)
    clearResumeTimer()

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [clearResumeTimer])

  const start = useCallback(() => {
    if (runningRef.current) return

    const initialEl = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
    topRef.current = initialEl.scrollTop
    lastScrollTopRef.current = initialEl.scrollTop
    directionRef.current = 1
    pausedRef.current = false
    runningRef.current = true
    setIsAutoScrolling(true)

    const tick = () => {
      if (!runningRef.current) return

      if (!pausedRef.current) {
        const el = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
        const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight)
        const dir = directionRef.current

        const nextTop = Math.max(0, Math.min(maxScrollTop, topRef.current + dir * speedRef.current))
        topRef.current = nextTop
        lastScrollTopRef.current = nextTop
        el.scrollTo({ top: nextTop, behavior: 'instant' })
      }

      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
  }, [])

  useEffect(() => {
    if (!isAutoScrolling) return

    const el = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
    const pauseAndScheduleResume = () => {
      pausedRef.current = true
      clearResumeTimer()
      resumeTimerRef.current = window.setTimeout(() => {
        if (!runningRef.current) return
        const currentEl = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
        topRef.current = currentEl.scrollTop
        lastScrollTopRef.current = currentEl.scrollTop
        pausedRef.current = false
      }, resumeDelayMs)
    }

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 1) directionRef.current = e.deltaY > 0 ? 1 : -1
      pauseAndScheduleResume()
    }
    const onTouchStart = (e: TouchEvent) => {
      touchYRef.current = e.touches?.[0]?.clientY ?? 0
      pauseAndScheduleResume()
    }
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches?.[0]?.clientY ?? touchYRef.current
      if (Math.abs(y - touchYRef.current) > 4) {
        directionRef.current = y < touchYRef.current ? 1 : -1
        touchYRef.current = y
      }
      pauseAndScheduleResume()
    }
    const onPointerDown = () => {
      pauseAndScheduleResume()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') directionRef.current = 1
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') directionRef.current = -1
      pauseAndScheduleResume()
    }
    const onScroll = () => {
      if (!pausedRef.current) return
      const currentEl = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
      const curTop = currentEl.scrollTop
      if (curTop > lastScrollTopRef.current + 1) directionRef.current = 1
      else if (curTop < lastScrollTopRef.current - 1) directionRef.current = -1
      lastScrollTopRef.current = curTop
      topRef.current = curTop
    }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('keydown', onKeyDown, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
      clearResumeTimer()
    }
  }, [isAutoScrolling, resumeDelayMs, clearResumeTimer])

  useEffect(() => {
    return () => stop()
  }, [stop])

  return {
    isAutoScrolling,
    start,
    stop,
    toggle: isAutoScrolling ? stop : start
  }
}

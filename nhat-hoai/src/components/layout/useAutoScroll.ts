'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UseAutoScrollOptions = {
  speed?: number
  scrollContainer?: React.RefObject<HTMLElement | null>
}

export function useAutoScroll(options: UseAutoScrollOptions = {}) {
  const { speed = 1.2, scrollContainer } = options

  const rafRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const speedRef = useRef(speed)
  // Store scrollContainer ref internally so callbacks don't have it as a dep
  const containerRef = useRef(scrollContainer)
  useEffect(() => { containerRef.current = scrollContainer }, [scrollContainer])

  const [isAutoScrolling, setIsAutoScrolling] = useState(false)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  const stop = useCallback(() => {
    runningRef.current = false
    setIsAutoScrolling(false)

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    if (runningRef.current) return

    runningRef.current = true
    setIsAutoScrolling(true)

    const tick = () => {
      if (!runningRef.current) return

      const el = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
      const maxScrollTop = el.scrollHeight - el.clientHeight

      if (el.scrollTop >= maxScrollTop - 1) {
        stop()
        return
      }

      el.scrollTo({ top: el.scrollTop + speedRef.current, behavior: 'instant' })

      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
  }, [stop])

  useEffect(() => {
    if (!isAutoScrolling) return

    const el = containerRef.current?.current ?? document.scrollingElement ?? document.documentElement
    const interrupt = () => stop()

    el.addEventListener('wheel', interrupt, { passive: true })
    el.addEventListener('pointerdown', interrupt, { passive: true })
    el.addEventListener('keydown', interrupt)
    el.addEventListener('touchstart', interrupt, { passive: true })

    return () => {
      el.removeEventListener('wheel', interrupt)
      el.removeEventListener('pointerdown', interrupt)
      el.removeEventListener('keydown', interrupt)
      el.removeEventListener('touchstart', interrupt)
    }
  }, [isAutoScrolling, stop])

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

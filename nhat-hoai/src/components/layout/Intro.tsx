"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";

type IntroWindow = Window & {
  lclnGoSide?: (side: string) => void;
  lclnReveal?: { start: () => void };
  lclnWall?: { start: () => void };
  lclnAutoScroll?: { start: () => void };
};

const rand = (a: number, b: number) => Math.random() * (b - a) + a;
const pick = <T,>(arr: T[]): T => arr[(Math.random() * arr.length) | 0];
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function waitFor(el: Element, type: string, prop: string, fallback: number) {
  return new Promise<void>((resolve) => {
    let done = false;
    let timer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      el.removeEventListener(type, handler);
      resolve();
    };
    const handler = (e: Event) => {
      const event = e as TransitionEvent & AnimationEvent;
      if (e.target === el && (event.propertyName || event.animationName) === prop) finish();
    };
    el.addEventListener(type, handler);
    timer = window.setTimeout(finish, fallback);
  });
}

export function Intro() {
  const openedRef = useRef(false);
  const exitingRef = useRef(false);
  const heartPoolRef = useRef<HTMLSpanElement[]>([]);
  const sparklesRef = useRef({ start: () => {}, stop: () => {} });

  const introRef = useRef<HTMLDivElement>(null);
  const flipWrapperRef = useRef<HTMLDivElement>(null);
  const flipperRef = useRef<HTMLDivElement>(null);
  const invitationRef = useRef<HTMLDivElement>(null);
  const insideCardRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<SVGGElement>(null);
  const holdGlowRef = useRef<HTMLDivElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const curtainTopRef = useRef<HTMLDivElement>(null);
  const heartLayerRef = useRef<HTMLDivElement>(null);
  const ambientRef = useRef<HTMLDivElement>(null);
  const sparkleCanvasRef = useRef<HTMLCanvasElement>(null);
  const avatarImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const isMobile = matchMedia("(max-width:600px), (pointer:coarse)").matches;
    const body = document.body;
    body.classList.add("lcln-in-intro-active");

    const avatarImg = avatarImgRef.current;
    if (avatarImg) {
      const setFallback = () => {
        avatarImg.onerror = null;
        avatarImg.src =
          "data:image/svg+xml," +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f3d9c0"/><text x="50" y="66" font-size="52" text-anchor="middle" fill="#a50d2b">&#9829;</text></svg>',
          );
      };
      avatarImg.onerror = setFallback;
      if (avatarImg.complete && avatarImg.naturalWidth === 0) setFallback();
    }

    // Ambient particles
    const ambientEl = ambientRef.current;
    if (ambientEl && ambientEl.childElementCount === 0) {
      const count = isMobile ? 8 : 16;
      const symbols = ["\u2665\uFE0E", "\u2726", "\u2740"];
      const frag = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const el = document.createElement("span");
        el.className = "lcln-in-ambient-item";
        el.textContent = pick(symbols);
        el.style.cssText = `--x:${rand(2, 98)}%;--y:${rand(5, 100)}%;--size:${rand(12, 22)}px;--opacity:${rand(0.3, 0.7)};--duration:${rand(7, 12)}s;--delay:${rand(-12, 0)}s;--drift:${rand(-60, 60)}px`;
        frag.appendChild(el);
      }
      ambientEl.appendChild(frag);
    }

    // Heart particle pool
    const heartLayer = heartLayerRef.current;
    if (heartLayer && heartLayer.childElementCount === 0) {
      const n = isMobile ? 18 : 32;
      const frag = document.createDocumentFragment();
      const pool: HTMLSpanElement[] = [];
      for (let i = 0; i < n; i++) {
        const el = document.createElement("span");
        el.className = "lcln-in-heart-particle";
        frag.appendChild(el);
        pool.push(el);
      }
      heartLayer.appendChild(frag);
      heartPoolRef.current = pool;
    }

    // Sparkles on curtain
    const sCanvas = sparkleCanvasRef.current;
    const sCtx = sCanvas?.getContext("2d");
    if (sCanvas && sCtx) {
      const makeSprite = (rgb: string) => {
        const c = document.createElement("canvas");
        c.width = c.height = 32;
        const g = c.getContext("2d")!;
        const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, `rgba(${rgb},1)`);
        grad.addColorStop(0.25, `rgba(${rgb},.8)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 32, 32);
        return c;
      };
      const sprites = [makeSprite("255,255,255"), makeSprite("255,215,0")];
      let sparkles: Array<{ x: number; y: number; size: number; vy: number; phase: number; speed: number; sprite: HTMLCanvasElement }> = [];
      let sparkRaf = 0;
      const resizeSparkle = () => {
        sCanvas.width = innerWidth;
        sCanvas.height = innerHeight;
      };
      const newSparkle = (randomY: boolean) => ({
        x: rand(0, sCanvas.width),
        y: randomY ? rand(0, sCanvas.height) : sCanvas.height + 10,
        size: rand(6, 14),
        vy: -rand(0.3, 1.1),
        phase: rand(0, 6.28),
        speed: rand(0.02, 0.05),
        sprite: sprites[Math.random() > 0.4 ? 0 : 1],
      });
      const sparkleLoop = () => {
        sCtx.clearRect(0, 0, sCanvas.width, sCanvas.height);
        for (const s of sparkles) {
          s.y += s.vy;
          s.phase += s.speed;
          if (s.y < -10) Object.assign(s, newSparkle(false));
          sCtx.globalAlpha = (Math.sin(s.phase) + 1) / 2;
          sCtx.drawImage(s.sprite, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
        }
        sparkRaf = requestAnimationFrame(sparkleLoop);
      };
      sparklesRef.current = {
        start() {
          resizeSparkle();
          window.addEventListener("resize", resizeSparkle);
          sparkles = Array.from({ length: isMobile ? 28 : 60 }, () => newSparkle(true));
          sparkleLoop();
        },
        stop() {
          cancelAnimationFrame(sparkRaf);
          window.removeEventListener("resize", resizeSparkle);
        },
      };
    }

    const onVisibility = () => {
      document.documentElement.classList.toggle("lcln-in-paused", document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      sparklesRef.current.stop();
      body.classList.remove("lcln-in-intro-active");
    };
  }, []);

  function spawnHeart(x: number, y: number) {
    const el = heartPoolRef.current.pop();
    if (!el) return;
    const HEART_SYMBOLS = ["\u2665\uFE0E", "\u2665\uFE0E", "\u2726", "\u2740"];
    const HEART_COLORS = ["#ff174f", "#ff527b", "#ff8da5", "#ffd2dc", "#fff1d0"];
    const sx = x + rand(-30, 30);
    const sy = y + rand(-18, 18);
    const o = rand(0.65, 1);
    el.textContent = pick(HEART_SYMBOLS);
    el.style.fontSize = `${rand(16, 26)}px`;
    el.style.color = pick(HEART_COLORS);
    el.animate(
      [
        { transform: `translate3d(${sx}px,${sy}px,0) scale(.4) rotate(0deg)`, opacity: 0 },
        { opacity: o, offset: 0.15 },
        { opacity: o, offset: 0.75 },
        { transform: `translate3d(${sx + rand(-80, 80)}px,${sy - rand(160, 280)}px,0) scale(.6) rotate(${rand(-160, 160)}deg)`, opacity: 0 },
      ],
      { duration: rand(1400, 2100), easing: "cubic-bezier(.18,.8,.2,1)" },
    ).onfinish = () => heartPoolRef.current.push(el);
  }

  function heartBurst(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => spawnHeart(x, y), i * 35);
    }
  }

  async function handleOpenCard(e: React.MouseEvent<HTMLDivElement>) {
    if (openedRef.current) return;
    const flipWrapper = flipWrapperRef.current;
    const flipper = flipperRef.current;
    const invitation = invitationRef.current;
    const insideCard = insideCardRef.current;
    const water = waterRef.current;
    const holdGlow = holdGlowRef.current;
    if (!flipWrapper || !flipper || !invitation || !insideCard || !water || !holdGlow) return;

    openedRef.current = true;
    const rect = flipWrapper.getBoundingClientRect();
    const px = e.detail ? e.clientX : rect.left + rect.width / 2;
    const py = e.detail ? e.clientY : rect.top + rect.height / 2;
    const isMobile = matchMedia("(max-width:600px), (pointer:coarse)").matches;

    holdGlow.style.opacity = "1";
    water.style.transition = "transform 1s cubic-bezier(0.22, 1, 0.36, 1)";
    water.style.transform = "translate3d(0,0,0)";
    await delay(1000);

    heartBurst(px, py, isMobile ? 14 : 24);
    if (navigator.vibrate) navigator.vibrate([20, 40, 30]);
    flipWrapper.classList.add("lcln-in-zoom-out");
    await waitFor(flipWrapper, "transitionend", "scale", 800);
    flipWrapper.classList.add("lcln-in-flipped");
    await waitFor(flipper, "transitionend", "transform", 2400);
    holdGlow.style.opacity = "0";
    flipWrapper.classList.remove("lcln-in-zoom-out");
    await waitFor(flipWrapper, "transitionend", "scale", 800);
    await delay(250);
    invitation.classList.add("lcln-in-open");
    await waitFor(insideCard, "animationend", "lcln-in-cardSlideOut", 3200);
    invitation.classList.add("lcln-in-card-settled");
  }

  async function handleChooseSide(side: "trai" | "gai", e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    const w = window as IntroWindow;
    w.lclnGoSide?.(side);

    if (!openedRef.current || exitingRef.current) return;
    const intro = introRef.current;
    const curtain = curtainRef.current;
    const curtainTop = curtainTopRef.current;
    const heartLayer = heartLayerRef.current;
    if (!intro || !curtain || !curtainTop) return;

    exitingRef.current = true;
    curtain.classList.add("lcln-in-active");
    void curtain.offsetWidth;
    curtain.classList.add("lcln-in-closed");
    sparklesRef.current.start();
    await waitFor(curtainTop, "transitionend", "transform", 1500);
    window.scrollTo(0, 0);
    document.body.classList.remove("lcln-in-intro-active");
    w.lclnReveal?.start();
    intro.classList.add("lcln-in-hide");
    await delay(400);
    curtain.classList.remove("lcln-in-closed");
    await waitFor(curtainTop, "transitionend", "transform", 1500);
    sparklesRef.current.stop();
    intro.remove();
    curtain.remove();
    heartLayer?.remove();
    document.body.classList.add("lcln-ready");
    w.lclnWall?.start();
    w.lclnAutoScroll?.start();
  }

  return (
    <section className="intro_thu">
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <clipPath id="lcln-in-flapClip" clipPathUnits="objectBoundingBox">
            <path d="M 0.04,0 L 0.96,0 C 0.985,0 1,0.015 1,0.04 L 1,0.22 C 1,0.25 0.98,0.27 0.94,0.29 L 0.54,0.51 C 0.52,0.525 0.48,0.525 0.46,0.51 L 0.06,0.29 C 0.02,0.27 0,0.25 0,0.22 L 0,0.04 C 0,0.015 0.015,0 0.04,0 Z" />
          </clipPath>
        </defs>
      </svg>
      <div id="lcln-in-screenCurtain" ref={curtainRef}>
        <div className="lcln-in-curtain-half lcln-in-curtain-top" id="lcln-in-curtainTop" ref={curtainTopRef} />
        <div className="lcln-in-curtain-half lcln-in-curtain-bottom" />
        <canvas id="lcln-in-sparkleCanvas" ref={sparkleCanvasRef} />
      </div>
      <div id="lcln-in-heartLayer" ref={heartLayerRef} />
      <div id="lcln-in-weddingIntro" ref={introRef} onClick={(e) => void handleOpenCard(e)}>
        <div className="lcln-in-intro-glow" />
        <div className="lcln-in-ambient-particles" id="lcln-in-ambientParticles" ref={ambientRef} />
        <div
          className="lcln-in-invitation-flip-wrapper"
          id="lcln-in-flipWrapper"
          ref={flipWrapperRef}
          onClick={(e) => void handleOpenCard(e)}
        >
          <div className="lcln-in-card-shadow" />
          <div className="lcln-in-invitation-flipper" id="lcln-in-flipper" ref={flipperRef}>
            <div className="lcln-in-invitation-face lcln-in-invitation-front-side">
              <img className="lcln-in-dragon-left" src="/asset/img_backgroud/dragon.webp" alt="Rồng vàng" decoding="async" />
              <img className="lcln-in-phoenix-right" src="/asset/img_backgroud/phoenix.webp" alt="Phượng hoàng" decoding="async" />
              <div className="lcln-in-front-content">
                <div className="lcln-in-hi-symbol">囍</div>
                <div className="lcln-in-couple-header-box">
                  <span className="lcln-in-couple-names">Nhật</span>
                  <div className="lcln-in-seal-front">
                    <svg className="lcln-in-heart-water-icon" viewBox="0 0 100 100">
                      <defs>
                        <clipPath id="lcln-in-heartShapeFront">
                          <path d="M50,88.5 C48,88.5 46,87.5 44.5,86 C25,67 12,54 6,44 C0,34 0,24 6.5,15 C13,6 24,2 35,5 C41,7 46.5,10.5 50,15 C53.5,10.5 59,7 65,5 C76,2 87,6 93.5,15 C100,24 100,34 94,44 C88,54 75,67 55.5,86 C54,87.5 52,88.5 50,88.5 Z" />
                        </clipPath>
                        <linearGradient id="lcln-in-waterGradFront" x1={0} y1={1} x2={0} y2={0}>
                          <stop offset="0%" stopColor="#ff174f" />
                          <stop offset="60%" stopColor="#ff6584" />
                          <stop offset="100%" stopColor="#ffffff" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M50,88.5 C48,88.5 46,87.5 44.5,86 C25,67 12,54 6,44 C0,34 0,24 6.5,15 C13,6 24,2 35,5 C41,7 46.5,10.5 50,15 C53.5,10.5 59,7 65,5 C76,2 87,6 93.5,15 C100,24 100,34 94,44 C88,54 75,67 55.5,86 C54,87.5 52,88.5 50,88.5 Z"
                        fill="rgba(0,0,0,0.3)"
                        stroke="#f8d6a3"
                        strokeWidth={3}
                      />
                      <g clipPath="url(#lcln-in-heartShapeFront)">
                        <g id="lcln-in-waterGroupFront" className="lcln-in-waterGroupFront" ref={waterRef}>
                          <path
                            className="lcln-in-wave-path"
                            d="M -80,0 Q -70,-6 -60,0 Q -50,6 -40,0 Q -30,-6 -20,0 Q -10,6 0,0 Q 10,-6 20,0 Q 30,6 40,0 Q 50,-6 60,0 Q 70,6 80,0 Q 90,-6 100,0 Q 110,6 120,0 Q 130,-6 140,0 Q 150,6 160,0 Q 170,-6 180,0 Q 190,6 200,0 L 200,120 L -80,120 Z"
                            fill="url(#lcln-in-waterGradFront)"
                          />
                        </g>
                      </g>
                    </svg>
                  </div>
                  <span className="lcln-in-couple-names">Hoài</span>
                </div>
                <div className="lcln-in-couple-divider" />
                <div className="lcln-in-invitation-msg">
                  Kính mời quý khách đến dự tiệc cưới
                  <br />
                  của gia đình chúng tôi
                </div>
              </div>
              <div className="lcln-in-front-tap-hint">Nhấn để mở thiệp</div>
              <div className="lcln-in-hold-glow" id="lcln-in-holdGlow" ref={holdGlowRef} />
            </div>
            <div className="lcln-in-invitation-face lcln-in-invitation-back-side">
              <div className="lcln-in-invitation" id="lcln-in-invitation" ref={invitationRef}>
                <div className="lcln-in-envelope-back" />
                <div className="lcln-in-inside-card" id="lcln-in-insideCard" ref={insideCardRef}>
                  <img className="lcln-in-avatar" id="lcln-in-avatarImg" ref={avatarImgRef} src="/asset/img/nhathoai.jpg" alt="" decoding="async" />
                  <div className="lcln-in-card-message">
                    Rất vinh hạnh được đón chào quý khách
                    <br />
                    đến với lễ cưới của chúng tôi
                  </div>
                  <div className="lcln-in-card-line" />
                  <div className="lcln-in-card-choose">Chọn thiệp mời để xem chi tiết</div>
                  <div className="lcln-in-side-btns">
                    <button type="button" className="lcln-in-side-btn" data-side="trai" onClick={(e) => void handleChooseSide("trai", e)}>
                      🤵 Nhà trai
                    </button>
                    <button type="button" className="lcln-in-side-btn" data-side="gai" onClick={(e) => void handleChooseSide("gai", e)}>
                      👰 Nhà gái
                    </button>
                  </div>
                </div>
                <div className="lcln-in-envelope-front" />
                <div className="lcln-in-flap" />
                <div className="lcln-in-seal-back">
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <path
                      fill="#f8d6a3"
                      d="M50,88.5 C48,88.5 46,87.5 44.5,86 C25,67 12,54 6,44 C0,34 0,24 6.5,15 C13,6 24,2 35,5 C41,7 46.5,10.5 50,15 C53.5,10.5 59,7 65,5 C76,2 87,6 93.5,15 C100,24 100,34 94,44 C88,54 75,67 55.5,86 C54,87.5 52,88.5 50,88.5 Z"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// @ts-nocheck
"use client";
import { useEffect, useRef } from "react";
import { renderWeddingCalendarImage, renderWeddingDate } from "./wedding-calendar";
import { applyGiftSettings } from "./gift-settings";
import { applyWeddingTexts, applyWeddingTextStyles, editableTextSelectors } from "./editable-text";
import {
  applyAudioSettings,
  applyCustomImages,
  applyCustomBlocks,
  applyElementPositions,
  applyImagePositions,
  applySectionOrder,
  applySliderImages,
  applyStoryItems,
  applyVenueVideo,
  applyWidgetSettings,
} from "./wedding-customizer";
import { useAutoScroll } from "./useAutoScroll";

/** Mounts the wedding animations and DOM interactions after the invitation has rendered. */
export function WeddingInteractions({ isPreview = false }: { isPreview?: boolean }) {
  const autoScroll = useAutoScroll({ speed: 1.6, enabled: !isPreview });
  const autoScrollRef = useRef(autoScroll);
  useEffect(() => {
    autoScrollRef.current = autoScroll;
  }, [autoScroll]);

  useEffect(() => {
    document.body.classList.toggle(
      "lcln-auto-scrolling",
      autoScroll.isAutoScrolling && !autoScroll.isPausedByUser,
    );
  }, [autoScroll.isAutoScrolling, autoScroll.isPausedByUser]);

  useEffect(() => () => {
    document.body.classList.remove("lcln-auto-scrolling");
  }, []);

  useEffect(() => {
    function onWeddingReady(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true }); else queueMicrotask(fn); }
    // ==========================================
    // PREMIUM LOADING: mạng chậm, ảnh tải muộn
    // ==========================================
    (function () {
      const loader = document.getElementById("lcln-page-loader");
      const images = [...document.images];
      let pendingCritical = 0;
      let domReady = document.readyState !== "loading";
      let shown = false;
      let finished = false;
      let showTimer = 0;
      const label = loader && loader.querySelector(".lcln-loader-label");
    
      function hideLoader() {
        if (!loader || finished) return;
        finished = true;
        clearTimeout(showTimer);
        loader.hidden = true;
        window.setTimeout(() => loader.remove(), 500);
      }
      function maybeFinish() {
        if (domReady && pendingCritical <= 0) hideLoader();
      }
      function imageDone(img, ok) {
        img.classList.remove("lcln-img-pending");
        img.classList.add(ok ? "lcln-img-ready" : "lcln-img-error");
        if (img.dataset.lclnCritical === "1") {
          img.dataset.lclnCritical = "0";
          pendingCritical = Math.max(0, pendingCritical - 1);
          maybeFinish();
        }
      }
    
      images.forEach((img) => {
        const lazy = img.loading === "lazy";
        if (!img.complete || img.naturalWidth === 0) {
          img.classList.add("lcln-img-pending");
          if (!lazy) { img.dataset.lclnCritical = "1"; pendingCritical++; }
          img.addEventListener("load", () => imageDone(img, true), { once: true });
          img.addEventListener("error", () => imageDone(img, false), { once: true });
        } else {
          img.classList.add("lcln-img-ready");
        }
      });
    
      if (loader) {
        showTimer = window.setTimeout(() => {
          if (finished) return;
          shown = true;
          loader.hidden = false;
          if (label) label.textContent = pendingCritical > 0 ? "Đang tải ảnh và hiệu ứng…" : "Đang chuẩn bị thiệp cưới…";
        }, 240);
        onWeddingReady( () => {
          domReady = true;
          maybeFinish();
        }, { once: true });
        // Không che trang vô thời hạn nếu một tài nguyên bị máy chủ treo.
        window.setTimeout(hideLoader, 9000);
      }
    
      // Các ảnh được thêm sau khi Admin thay đổi DOM cũng có shimmer khi tải.
      if ("MutationObserver" in window) {
        const observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          const added = [...(node.matches("img") ? [node] : []), ...node.querySelectorAll("img")];
          added.forEach((img) => {
            if (img.complete && img.naturalWidth > 0) return;
            img.classList.add("lcln-img-pending");
            img.addEventListener("load", () => imageDone(img, true), { once: true });
            img.addEventListener("error", () => imageDone(img, false), { once: true });
          });
        })));
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
    })();
    
    // Đếm ngược ngày cưới
    // Countdown — đọc lại data-wedding-date MỖI giây để sửa trực tiếp từ
    // trang quản trị có hiệu lực ngay, và giá trị đã sửa được ghi xuống HTML.
    onWeddingReady( function () {
      const card = document.querySelector(".countdown-card");
      if (!card) return;
      const titleEl = card.querySelector(".countdown-title");
      const DEFAULT_TITLE = (titleEl && titleEl.textContent.trim()) || "";
      const DEFAULT_DATE = card.dataset.weddingDate || "2026-12-28T08:00:00";
    
      function resolveTarget() {
        // Ưu tiên giá trị đang sửa trên thẻ, sau đó mới tới thuộc tính,
        // rồi tới mặc định (hỗ trợ cả định dạng "2026-12-28T08:00" không có giây).
        const raw =
          (card.dataset.weddingDate && card.dataset.weddingDate.trim()) ||
          DEFAULT_DATE;
        let value = new Date(raw).getTime();
        if (Number.isNaN(value)) value = new Date(DEFAULT_DATE).getTime();
        return value;
      }
    
      let target = resolveTarget();
      let lastRaw = card.dataset.weddingDate || "";
    
      function updateCountdown() {
        // Phát hiện thay đổi từ trang admin -> tính lại mốc thời gian ngay
        const raw = card.dataset.weddingDate || "";
        if (raw !== lastRaw) {
          lastRaw = raw;
          target = resolveTarget();
          if (titleEl && DEFAULT_TITLE) titleEl.textContent = DEFAULT_TITLE;
        }
        const left = target - Date.now();
        if (left < 0) {
          if (titleEl) titleEl.textContent = "Đã diễn ra lễ cưới!";
          return;
        }
        const values = [
          Math.floor(left / 86400000),
          Math.floor((left % 86400000) / 3600000),
          Math.floor((left % 3600000) / 60000),
          Math.floor((left % 60000) / 1000),
        ];
        ["days", "hours", "minutes", "seconds"].forEach((id, i) => {
          const el = document.getElementById(id);
          if (el) el.textContent = String(values[i]).padStart(2, "0");
        });
      }
    
      updateCountdown();
      setInterval(updateCountdown, 1000);
    });
    
    // Hiệu ứng mưa biểu tượng nền
    const CONFIG = {
      PARTICLE_COUNT: window.matchMedia("(max-width: 600px)").matches ? 24 : 50, // ít hạt hơn trên điện thoại cho đỡ nóng máy
      FALL_SPEED_MIN: 0.5,
      FALL_SPEED_RANDOM: 1.2,
      GRAVITY: 0.0015,
      POINTER_RADIUS: 100,
      METEOR_SPEED_X: 10,
      METEOR_SPEED_Y: 7,
    };
    const ICON_LIST = ["❤️", "💕", "💖", "💗", "💓", "✨", "🌸", "🌹"];
    function createEmojiSprite(emoji, size) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      context.font = `${size - 2}px serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(emoji, size / 2, size / 2);
      return canvas;
    }
    const rainCanvas = document.getElementById("rainCanvas");
    const rainContext = rainCanvas?.getContext("2d", { alpha: true });
    let screenWidth = window.innerWidth;
    let screenHeight = window.innerHeight;
    function resizeScreen() {
      if (!rainCanvas) return;
      screenWidth = rainCanvas.width = window.innerWidth;
      screenHeight = rainCanvas.height = window.innerHeight;
    }
    resizeScreen();
    window.addEventListener("resize", resizeScreen);
    
    const emojiSprites = ICON_LIST.map((e) => createEmojiSprite(e, 36));
    
    const pointer = {
      x: -1000,
      y: -1000,
      lastX: -1000,
      lastY: -1000,
      velocityX: 0,
      velocityY: 0,
      radius: CONFIG.POINTER_RADIUS,
      radiusSq: CONFIG.POINTER_RADIUS * CONFIG.POINTER_RADIUS,
      isActive: false,
    };
    const updatePointer = (x, y) => {
      pointer.lastX = pointer.x;
      pointer.lastY = pointer.y;
      pointer.x = x;
      pointer.y = y;
      pointer.velocityX = x - pointer.lastX;
      pointer.velocityY = y - pointer.lastY;
      pointer.isActive = true;
      clearTimeout(pointer.hideTimer);
      pointer.hideTimer = setTimeout(() => (pointer.isActive = false), 120);
    };
    addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY), {
      passive: true,
    });
    // Chỉ cập nhật vị trí con trỏ để đẩy hạt mưa.
    // TUYỆT ĐỐI không preventDefault ở đây: preventDefault trên touchmove sẽ
    // khoá cuộn trang và khoá cuộn danh sách lời chúc trên điện thoại.
    addEventListener("touchmove", (e) => {
      const t = e.touches && e.touches[0];
      if (t) updatePointer(t.clientX, t.clientY);
    }, { passive: true });
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "touch") updatePointer(e.clientX, e.clientY);
    }, { passive: true });
    
    class RainParticle {
      constructor() {
        this.reset(true);
      }
      reset(isFirst = false) {
        this.sprite = emojiSprites[(Math.random() * emojiSprites.length) | 0];
        this.x = Math.random() * screenWidth;
        this.y = isFirst ? Math.random() * screenHeight : -50;
        this.velocityX = (Math.random() - 0.5) * 0.8;
        this.velocityY =
          Math.random() * CONFIG.FALL_SPEED_RANDOM + CONFIG.FALL_SPEED_MIN;
        this.scale = Math.random() * 0.3 + 0.85;
      }
      update() {
        const dx = this.x - pointer.x,
          dy = this.y - pointer.y,
          distSq = dx * dx + dy * dy;
        if (distSq < pointer.radiusSq) {
          const dist = Math.sqrt(distSq) || 1;
          const force = (pointer.radius - dist) / pointer.radius;
          const nx = dx / dist,
            ny = dy / dist;
          this.velocityX += nx * force * 2.5 + pointer.velocityX * 0.3 * force;
          this.velocityY += ny * force * 2.5 + pointer.velocityY * 0.3 * force;
          this.x += nx * force * 5;
          this.y += ny * force * 5;
        }
        this.velocityX *= 0.985;
        this.velocityY += CONFIG.GRAVITY;
        this.x += this.velocityX;
        this.y += this.velocityY;
        if (this.y > screenHeight + 60) this.reset();
      }
      draw(ctx) {
        ctx.drawImage(
          this.sprite,
          this.x,
          this.y,
          this.sprite.width * this.scale,
          this.sprite.height * this.scale,
        );
      }
    }
    class ShootingStar {
      constructor() {
        this.isAlive = false;
      }
      launch() {
        this.isAlive = true;
        this.x = Math.random() * screenWidth * 0.4 - 100;
        this.y = -20;
        this.velocityX = CONFIG.METEOR_SPEED_X + Math.random() * 6;
        this.velocityY = CONFIG.METEOR_SPEED_Y + Math.random() * 4;
        this.trailLength = 0;
        this.life = 1;
      }
      update() {
        if (!this.isAlive) return;
        this.x += this.velocityX;
        this.y += this.velocityY;
        this.trailLength = Math.min(200, this.trailLength + 12);
        this.velocityX *= 1.008;
        this.velocityY *= 1.008;
        if (
          this.x > screenWidth + 300 ||
          this.y > screenHeight + 300 ||
          this.life <= 0
        )
          this.isAlive = false;
      }
      draw(ctx) {
        if (!this.isAlive) return;
        ctx.save();
        ctx.globalAlpha = this.life;
        const grad = ctx.createLinearGradient(
          this.x,
          this.y,
          this.x - this.trailLength,
          this.y - this.trailLength * 0.5,
        );
        grad.addColorStop(0, "#fff");
        grad.addColorStop(1, "transparent");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x - this.trailLength, this.y - this.trailLength * 0.5);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(this.x, this.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    const rainParticles = Array.from(
      { length: CONFIG.PARTICLE_COUNT },
      () => new RainParticle(),
    );
    const shootingStars = [new ShootingStar(), new ShootingStar()];
    setInterval(() => {
      const dead = shootingStars.find((s) => !s.isAlive);
      if (dead && Math.random() < 0.7) dead.launch();
    }, 2500);
    shootingStars[0].launch();
    
    function renderLoop() {
      if (!window.isPageActive) {
        window.globalAnimationFrameId = null;
        return;
      }
      rainContext.clearRect(0, 0, screenWidth, screenHeight);
      for (const p of rainParticles) {
        p.update();
        p.draw(rainContext);
      }
      for (const s of shootingStars) {
        s.update();
        s.draw(rainContext);
      }
      window.globalAnimationFrameId = requestAnimationFrame(renderLoop);
    }
    if (rainContext) {
      window.globalAnimationFrameId = requestAnimationFrame(renderLoop);
      window.resumeRain = () => {
        if (!window.globalAnimationFrameId) renderLoop();
      };
    }
    
    //hộp quà
    const modalH = document.getElementById("qrModal");
    document.getElementById("giftBox").onclick = () => modalH.classList.add("show");
    document.getElementById("hintId").onclick = () => modalH.classList.add("show");
    function closeGift() {
      modalH.classList.remove("show");
    }
    //  click ngoài  đóng
    modalH.onclick = (e) => {
      if (e.target === modalH) closeGift();
    };
    async function copy(id, btn) {
      const txt = document.getElementById(id).innerText;
      await navigator.clipboard.writeText(txt);
      const old = btn.innerText;
      btn.innerText = "Đã copy STK";
      setTimeout(() => (btn.innerText = old), 2000);
    }
    // tải thẳng về máy
    async function dl(id, name, btn) {
      const src = document.getElementById(id).src;
      try {
        const res = await fetch(src);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `QR-${name}.png`;
        a.click();
        btn.innerText = "Đã tải mã QR";
        URL.revokeObjectURL(url);
      } catch {
        const a = document.createElement("a");
        a.href = src;
        a.download = `QR-${name}.png`;
        a.target = "_blank";
        a.click();
      }
    }
    
    // Intro được xử lý trực tiếp trong Intro.tsx (onClick trên JSX).
    
    onWeddingReady( () => {
      const WEDDING_LIMIT = 3;
      const LIVE_WISH_LIMIT = 1;
      let wallCache = [];
      async function lclnWallRequest(method = "GET", record) {
        return method === "POST" ? window.weddingActions.addWish(record) : window.weddingActions.getWishes();
      }
      // nhập lờI chúc
      const DOM = {
        wallList: document.getElementById("js-wall-list"),
        commentInput: document.getElementById("js-comment-input"),
        modalProfile: document.getElementById("js-modal-profile"),
        modalRsvp: document.getElementById("js-modal-rsvp"),
        toast: document.getElementById("js-toast"),
      };
      let tempSide = null;
    
      const esc = (s) =>
        String(s).replace(
          /[&<>"']/g,
          (m) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[m],
        );
      const getP = () => {
        try {
          return JSON.parse(localStorage.getItem("wedding_profile_v2"));
        } catch {
          return null;
        }
      };
      const saveP = (p) =>
        localStorage.setItem("wedding_profile_v2", JSON.stringify(p));
      const toast = (msg) => {
        DOM.toast.innerText = msg;
        DOM.toast.style.display = "block";
        setTimeout(() => (DOM.toast.style.display = "none"), 3000);
      };
      function lclnCelebrate(message, onClose) {
        const old = document.getElementById("lcln-celebration");
        if (old) old.remove();
        const layer = document.createElement("div");
        layer.id = "lcln-celebration";
        layer.setAttribute("role", "dialog");
        layer.setAttribute("aria-modal", "true");
        layer.setAttribute("aria-live", "polite");
        layer.innerHTML = '<div class="lcln-celebration__box"><span class="lcln-celebration__mark">♥</span><p></p><button type="button" class="lcln-celebration__close">Đóng</button></div><div class="lcln-celebration__confetti" aria-hidden="true"></div>';
        layer.querySelector("p").textContent = message || "Cảm ơn quý khách đã gửi lời chúc/ tham gia tiệc cưới đến gia đình chúng tôi.";
        document.body.appendChild(layer);
        const palette = ["#b91c1c", "#e11d48", "#f4cf7a", "#fff1d9", "#fb7185", "#ffffff"];
        const bits = layer.querySelector(".lcln-celebration__confetti");
        for (let i = 0; i < 56; i++) {
          const piece = document.createElement("i");
          piece.className = "lcln-celebration__piece" + (i % 5 === 0 ? " lcln-celebration__piece--heart" : "");
          piece.textContent = i % 5 === 0 ? "♥" : "";
          piece.style.left = (Math.random() * 100) + "%";
          piece.style.setProperty("--lcln-piece-color", palette[i % palette.length]);
          piece.style.setProperty("--lcln-piece-delay", (Math.random() * .65) + "s");
          piece.style.setProperty("--lcln-piece-drift", ((Math.random() - .5) * 180) + "px");
          bits.appendChild(piece);
        }
        let closed = false;
        const close = () => {
          if (closed) return;
          closed = true;
          layer.remove();
          if (typeof onClose === "function") onClose();
        };
        layer.querySelector(".lcln-celebration__close").addEventListener("click", close);
        layer.addEventListener("click", e => { if (e.target === layer) close(); });
        layer.querySelector(".lcln-celebration__close").focus({ preventScroll: true });
        window.setTimeout(close, 6500);
      }
    
      function render(msg, opts = {}) {
        if (msg.id != null) {
          // Chống trùng: lời chúc vừa gửi sẽ về lại qua realtime
          const ex = DOM.wallList.querySelector(`[data-id="${msg.id}"]`);
          if (ex) {
            return ex;
          }
        }
        const el = document.createElement("div");
        if (msg.id != null) el.dataset.id = msg.id;
        el.className = `wall-message ${msg.side === "nha-trai" ? "wall-message--groom" : "wall-message--bride"}`;
        el.dataset.name = (msg.name || "").toLowerCase().trim();
        el.dataset.msg = msg.message || "";
        const phe = msg.side === "nha-trai" ? "🤵 Nhà trai" : "👰 Nhà gái";
        const badge =
          msg.status === "yes"
            ? `✅ Sẽ đến • ${msg.guests} khách`
            : msg.status === "no"
              ? `❌ Không đến được`
              : `💬 Lời chúc`;
        el.innerHTML = `<div style="display:flex;justify-content:space-between"><b>${esc(msg.name)}</b><small>${phe}</small></div><div style="font-size:13px;font-weight:600">${badge}</div><div>${esc(msg.message || "")}</div>`;
        DOM.wallList.appendChild(el);
        // Không tự nhảy xuống cuối nữa: danh sách tự cuộn từ từ; lời chúc của chính khách thì cuộn tới đúng nó
        return el;
      }
      async function count(name) {
        const key = name.toLowerCase().trim();
        return wallCache.filter((m) => String(m.name || "").toLowerCase().trim() === key).length;
      }
    
      const normalizeMessage = (value) =>
        String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d")
          .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      async function validate(name, text, status = "live") {
        const key = name.toLowerCase().trim();
        const matchingRows = wallCache.filter((m) => String(m.name || "").toLowerCase().trim() === key);
        const limit = status === "live" ? LIVE_WISH_LIMIT : WEDDING_LIMIT;
        const currentCount = status === "live"
          ? matchingRows.filter((m) => m.status === "live").length
          : await count(name);
        if (currentCount >= limit) {
          if (status === "live") {
            toast("Bạn đã gửi lời chúc");
            resetWishProfile();
            DOM.modalProfile.classList.add("is-hidden");
          } else {
            toast(`${name} đã gửi đủ ${WEDDING_LIMIT} lần rồi ạ!`);
          }
          return false;
        }
        if (status !== "live" && matchingRows.some((m) => normalizeMessage(m.message) === normalizeMessage(text))) {
          toast("Nội dung này bạn đã gửi rồi, hãy viết nội dung khác nhé!");
          return false;
        }
        return Boolean(String(text || "").trim());
      }
    
      function checkLock() {
        const p = getP();
        if (!p) {
          DOM.commentInput.placeholder = "Nhập tên và lời chúc...";
          DOM.commentInput.readOnly = true;
          DOM.commentInput.style.opacity = "0.6";
          return false;
        }
        DOM.commentInput.readOnly = false;
        DOM.commentInput.style.opacity = "1";
        DOM.commentInput.placeholder = "Nhập lời chúc...";
        return true;
      }
      function resetWishProfile() {
        saveP(null);
        document.getElementById("js-profile-name").value = "";
        document.getElementById("js-profile-msg").value = "";
        tempSide = null;
        document.getElementById("js-profile-groom").classList.remove("is-active");
        document.getElementById("js-profile-bride").classList.remove("is-active");
        DOM.commentInput.value = "";
        checkLock();
      }
      checkLock();
    
      // OPEN MODAL
      document.getElementById("js-open-rsvp").addEventListener("click", () => {
        DOM.modalRsvp.classList.remove("is-hidden");
      });
    
      // CLOSE MODAL VIA BUTTON
      document.getElementById("js-close-rsvp").addEventListener("click", () => {
        DOM.modalRsvp.classList.add("is-hidden");
      });
    
      document.getElementById("js-done-rsvp").addEventListener("click", () => {
        DOM.modalRsvp.classList.add("is-hidden");
        document.getElementById("js-rsvp-content").classList.remove("is-hidden");
        document.getElementById("js-rsvp-success").classList.add("is-hidden");
      });
    
      // CLOSE MODAL WHEN CLICKING OUTSIDE (OVERLAY)
      DOM.modalRsvp.addEventListener("click", (e) => {
        // Nếu nhấp trực tiếp vào phần nền modalRsvp (không phải nội dung bên trong)
        if (e.target === DOM.modalRsvp) {
          DOM.modalRsvp.classList.add("is-hidden");
        }
      });
      document
        .getElementById("js-profile-groom")
        .addEventListener("click", function () {
          tempSide = "nha-trai";
          this.classList.add("is-active");
          document.getElementById("js-profile-bride").classList.remove("is-active");
          document
            .getElementById("js-profile-side-error")
            .classList.remove("is-show");
        });
      document
        .getElementById("js-profile-bride")
        .addEventListener("click", function () {
          tempSide = "nha-gai";
          this.classList.add("is-active");
          document.getElementById("js-profile-groom").classList.remove("is-active");
          document
            .getElementById("js-profile-side-error")
            .classList.remove("is-show");
        });
      document.getElementById("js-close-profile").addEventListener("click", () => {
        DOM.modalProfile.classList.add("is-hidden");
        checkLock();
      });
      function openProfileModal() {
        const msgEl = document.getElementById("js-profile-msg");
        if (msgEl && !msgEl.value && DOM.commentInput.value) msgEl.value = DOM.commentInput.value;
        DOM.modalProfile.classList.remove("is-hidden");
      }
      DOM.commentInput.addEventListener("click", () => {
        if (!getP()) openProfileModal();
      });
      DOM.commentInput.addEventListener("focus", (e) => {
        if (!getP()) {
          e.target.blur();
          openProfileModal();
        }
      });
    
      document.getElementById("js-save-profile").addEventListener("click", async () => {
        const name = document.getElementById("js-profile-name").value.trim();
        const msgEl = document.getElementById("js-profile-msg");
        const msg = msgEl.value.trim();
        document.getElementById("js-profile-msg-error").classList.toggle("is-show", !msg);
        let ok = Boolean(msg);
        if (!name) {
          document.getElementById("js-profile-name-error").classList.add("is-show");
          ok = false;
        }
        if (!tempSide) {
          document.getElementById("js-profile-side-error").classList.add("is-show");
          ok = false;
        }
        if (!ok) return;
        saveP({ name, side: tempSide });
        document.getElementById("js-rsvp-name").value = name;
        checkLock();
        const sent = await sendLive(msg);
        if (sent) {
          resetWishProfile();
          DOM.modalProfile.classList.add("is-hidden");
        }
      });
    
      async function notifyTelegram() { /* Đã thông báo khi lưu trên server. */ }
      async function sendLive(textOverride) {
        const fromModal = typeof textOverride === "string";
        const txt = (fromModal ? textOverride : DOM.commentInput.value).trim();
        if (!txt) return false;
        if (!getP()) {
          openProfileModal();
          return false;
        }
        const p = getP();
        if (!(await validate(p.name, txt))) return false;
        let row;
        try {
          row = await lclnWallRequest("POST", { name: p.name, side: p.side, status: "live", guests: 0, message: txt });
        } catch (error) {
          if (error.message.includes("Bạn đã gửi lời chúc")) {
            resetWishProfile();
            DOM.modalProfile.classList.add("is-hidden");
          }
          toast(error.message);
          return false;
        }
        wallCache.push(row);
        const sentItem = render(row);
        lclnCelebrate("Cảm ơn quý khách đã gửi lời chúc/ tham gia tiệc cưới đến gia đình chúng tôi.", () => {
          if (window.lclnWall && sentItem) window.lclnWall.focusMine(sentItem, 3000);
        });
        resetWishProfile();
        void notifyTelegram({
          type: "wish",
          name: p.name,
          side: p.side,
          message: txt,
        });
        return true;
      }
      document.getElementById("js-send-live").addEventListener("click", () => sendLive());
      DOM.commentInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") sendLive();
      });
    
      // Lớp chắn bản đồ/video: chạm 1 lần để tương tác, chạm ra ngoài để trả lại thao tác cuộn trang
      const embedBoxes = [".content_map", ".content_video"];
      document.addEventListener("click", (e) => {
        const shield = e.target instanceof Element ? e.target.closest(".lcln-embed-shield") : null;
        if (shield) shield.parentElement.classList.add("is-interactive");
      });
      const releaseEmbeds = (e) => {
        embedBoxes.forEach((sel) => {
          const box = document.querySelector(sel);
          if (box && box.classList.contains("is-interactive") && !(e.target instanceof Node && box.contains(e.target))) {
            box.classList.remove("is-interactive");
          }
        });
      };
      document.addEventListener("touchstart", releaseEmbeds, { passive: true });
      document.addEventListener("pointerdown", releaseEmbeds, { passive: true });
      window.addEventListener("scroll", () => {
        embedBoxes.forEach((sel) => {
          const box = document.querySelector(sel);
          if (!box || !box.classList.contains("is-interactive")) return;
          const r = box.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) box.classList.remove("is-interactive");
        });
      }, { passive: true });

      // Tắt tự cuộn khi đang tương tác (modal mở, đang nhập liệu)
      const syncAutoScrollBlock = () => {
        const modalOpen = Boolean(document.querySelector(".wedding-modal:not(.is-hidden), #qrModal.show, .lightbox-modal.is-active, .lcln-ls-viewer.lcln-ls-open"));
        const ae = document.activeElement;
        const typing = Boolean(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable));
        autoScrollRef.current.setBlocked("interaction", modalOpen || typing);
      };
      new MutationObserver(syncAutoScrollBlock).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
      document.addEventListener("focusin", syncAutoScrollBlock);
      document.addEventListener("focusout", () => setTimeout(syncAutoScrollBlock, 0));

      // RSVP
      let rsvpSide = null,
        rsvpStatus = null,
        rsvpCount = 1;
      document
        .getElementById("js-rsvp-groom")
        .addEventListener("click", function () {
          rsvpSide = "nha-trai";
          this.classList.add("is-active");
          document.getElementById("js-rsvp-bride").classList.remove("is-active");
        });
      document
        .getElementById("js-rsvp-bride")
        .addEventListener("click", function () {
          rsvpSide = "nha-gai";
          this.classList.add("is-active");
          document.getElementById("js-rsvp-groom").classList.remove("is-active");
        });
      document.getElementById("js-opt-yes").addEventListener("click", function () {
        rsvpStatus = "yes";
        this.classList.add("is-active");
        document.getElementById("js-opt-no").classList.remove("is-active");
        document.getElementById("js-group-qty").classList.remove("is-hidden");
      });
      document.getElementById("js-opt-no").addEventListener("click", function () {
        rsvpStatus = "no";
        this.classList.add("is-active");
        document.getElementById("js-opt-yes").classList.remove("is-active");
        document.getElementById("js-group-qty").classList.add("is-hidden");
      });
      document.getElementById("js-qty-plus").addEventListener("click", () => {
        if (rsvpCount < 20) {
          rsvpCount++;
          document.getElementById("js-qty-count").innerText = rsvpCount;
        }
      });
      document.getElementById("js-qty-minus").addEventListener("click", () => {
        if (rsvpCount > 1) {
          rsvpCount--;
          document.getElementById("js-qty-count").innerText = rsvpCount;
        }
      });
      document
        .getElementById("js-submit-rsvp")
        .addEventListener("click", async () => {
          const name = document.getElementById("js-rsvp-name").value.trim();
          const msg = document.getElementById("js-rsvp-msg").value.trim();
          if (!name || !rsvpSide || !rsvpStatus) {
            if (!name)
              document
                .getElementById("js-rsvp-name-error")
                .classList.add("is-show");
            if (!rsvpSide)
              document
                .getElementById("js-rsvp-side-error")
                .classList.add("is-show");
            if (!rsvpStatus)
              document
                .getElementById("js-rsvp-status-error")
                .classList.add("is-show");
            return;
          }
          const finalMsg = msg || (rsvpStatus === "yes" ? `Sẽ đến ${rsvpCount} khách` : "Không đến được");
          if (!(await validate(name, finalMsg, rsvpStatus))) return;
          const savedRecord = {
            name,
            side: rsvpSide,
            status: rsvpStatus,
            guests: rsvpStatus === "yes" ? rsvpCount : 0,
            message:
              msg ||
              (rsvpStatus === "yes"
                ? `Sẽ đến ${rsvpCount} khách`
                : "Không đến được"),
          };
          let row;
          try { row = await lclnWallRequest("POST", savedRecord); }
          catch (error) { toast(error.message); return; }
          wallCache.push(row);
          const sentItem = render(row);
          void notifyTelegram({ type: "rsvp", ...savedRecord });
          saveP({ name, side: rsvpSide });
          checkLock();
          document.getElementById("js-rsvp-content").classList.add("is-hidden");
          document.getElementById("js-rsvp-success").classList.remove("is-hidden");
          lclnCelebrate("Cảm ơn quý khách đã gửi lời chúc/ tham gia tiệc cưới đến gia đình chúng tôi.", () => {
            if (window.lclnWall && sentItem) window.lclnWall.focusMine(sentItem, 3000);
          });
        });
    
      async function lclnLoadWall() {
        try {
          const rows = await lclnWallRequest("GET");
          wallCache = Array.isArray(rows) ? rows : [];
          wallCache.forEach((m) => render(m));
        } catch (error) { console.warn("Không tải được sổ lời chúc:", error.message); }
      }
      void lclnLoadWall();
      window.setInterval(async () => {
        if (document.hidden) return;
        try {
          const rows = await lclnWallRequest("GET");
          if (!Array.isArray(rows)) return;
          wallCache = rows;
          rows.forEach((m) => render(m));
        } catch { /* giữ nguyên danh sách hiện có khi mất kết nối tạm thời */ }
      }, 15000);
    });
    
    // Danh sách lời chúc: chỉ khởi chạy sau khi intro đóng; dừng khi khách tương tác.
    (function () {
      const list = document.getElementById("js-wall-list");
      const btn = document.getElementById("toggleWallBtn");
      if (!list) return;
    
      let hidden = false;
      let interacting = false;
      let raf = 0;
      let idleTimer = 0;
      let endTimer = 0;
      let started = false;
      let initialAutoScroll = false;
      const SPEED = 0.42;
      const INITIAL_SCROLL_DURATION = 3000;
    
      function stop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (endTimer) clearTimeout(endTimer);
        endTimer = 0;
      }
      function setHidden(value) {
        hidden = value;
        list.classList.toggle("is-hidden", hidden);
        if (btn) btn.textContent = hidden ? "👀 Hiện lời chúc" : "🙈 Ẩn lời chúc";
        if (hidden) stop();
      }
      function scheduleResume(delay = 1800) {
        interacting = true;
        initialAutoScroll = false;
        stop();
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          interacting = false;
          if (started && !hidden) run();
        }, delay);
      }
      function run() {
        if (!started || hidden || interacting || raf || !window.isPageActive) return;
        const animateToEnd = initialAutoScroll;
        const startingScrollTop = list.scrollTop;
        let animationStartedAt = 0;
        const hideAfterEnd = () => {
          if (endTimer) return;
          endTimer = setTimeout(() => {
            endTimer = 0;
            if (!interacting && !hidden) setHidden(true);
          }, 3000);
        };
        const step = (timestamp) => {
          raf = 0;
          if (!started || hidden || interacting || !window.isPageActive) return;
          const max = Math.max(0, list.scrollHeight - list.clientHeight);
          if (max <= 1) {
            if (list.children.length && !endTimer) {
              initialAutoScroll = false;
              hideAfterEnd();
            }
            return;
          }
          if (animateToEnd) {
            if (!animationStartedAt) animationStartedAt = timestamp;
            const progress = Math.min(1, (timestamp - animationStartedAt) / INITIAL_SCROLL_DURATION);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            list.scrollTop = startingScrollTop + (max - startingScrollTop) * easedProgress;
            if (progress >= 1) {
              initialAutoScroll = false;
              hideAfterEnd();
            } else if (endTimer) {
              clearTimeout(endTimer);
              endTimer = 0;
            }
          } else if (list.scrollTop < max - 1) {
            list.scrollTop = Math.min(max, list.scrollTop + SPEED);
            if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
          } else {
            hideAfterEnd();
          }
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }
      list.addEventListener("pointerdown", () => scheduleResume(2200), { passive: true });
      list.addEventListener("touchstart", () => scheduleResume(2200), { passive: true });
      list.addEventListener("wheel", () => scheduleResume(1800), { passive: true });
      list.addEventListener("scroll", () => {
        if (started && !interacting && !hidden) {
          if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
        }
      }, { passive: true });
    
      window.lclnWall = {
        start() {
          if (isPreview) return;
          started = true;
          initialAutoScroll = true;
          setHidden(false);
          list.scrollTop = 0;
          interacting = false;
          run();
        },
        show() {
          started = true;
          setHidden(false);
          run();
        },
        focusMine(el, hideAfter = 3000) {
          if (!el) return;
          started = true;
          initialAutoScroll = false;
          setHidden(false);
          interacting = true;
          stop();
          if (idleTimer) clearTimeout(idleTimer);
          el.classList.add("wall-message--mine");
          requestAnimationFrame(() => {
            const listRect = list.getBoundingClientRect();
            const itemRect = el.getBoundingClientRect();
            const top = Math.max(0, list.scrollTop + itemRect.top - listRect.top - (list.clientHeight - el.offsetHeight) / 2);
            list.scrollTo({ top, behavior: "smooth" });
            if (endTimer) clearTimeout(endTimer);
            endTimer = setTimeout(() => {
              endTimer = 0;
              interacting = false;
              setHidden(true);
            }, Math.max(1000, hideAfter));
          });
        },
        stop() { stop(); },
      };
    
      const contentObserver = new MutationObserver(() => {
        if (started && !hidden && !interacting) run();
      });
      contentObserver.observe(list, { childList: true });
    
      if (btn) btn.addEventListener("click", () => {
        setHidden(!hidden);
        if (!hidden) {
          started = true;
          initialAutoScroll = false;
          list.scrollTop = 0;
          scheduleResume(700);
        }
      });
    })();
    
    // ==========================================
    //  ĐÓNG BĂNG TOÀN BỘ HIỆU ỨNG KHÔNG CHẠY NGẦM
    // ==========================================
    (function () {
      window.isPageActive = true;
    
      function freezeProject() {
        window.isPageActive = false;
        // Tạm dừng mọi CSS Animation & Transition toàn trang
        document.body.classList.add("freeze-effects");
    
        // Dừng vòng lặp requestAnimationFrame (nếu trong code của bạn có sử dụng)
        if (window.globalAnimationFrameId) {
          cancelAnimationFrame(window.globalAnimationFrameId);
          window.globalAnimationFrameId = null;
        }
      }
    
      function unfreezeProject() {
        window.isPageActive = true;
        // Khôi phục lại toàn bộ CSS Animation
        document.body.classList.remove("freeze-effects");
    
        // Khôi phục vòng lặp JS
        if (typeof window.resumeRain === "function") window.resumeRain();
    
        if (typeof window.resumeAppLoops === "function") {
          window.resumeAppLoops();
        }
      }
    
      // Lắng nghe sự kiện chuyển tab / ẩn trang từ trình duyệt
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          freezeProject();
        } else {
          unfreezeProject();
        }
      });
    })();
    const widgetWrapper = document.getElementById("js-wedding-widget");
    const widgetToggle = document.getElementById("js-widget-toggle");
    const btnShareMain = document.getElementById("js-btn-share-main");
    const btnContactMain = document.getElementById("js-btn-contact-main");
    const copyBtn = document.getElementById("js-copy-link");
    
    // Click Trái Tim -> Mở/Đóng Cấp 1
    widgetToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      widgetWrapper.classList.toggle("open-main");
      widgetWrapper.classList.remove("open-share", "open-contact");
    });
    
    // Click Share Cấp 1 -> Bật/Tắt Cấp 2 Share
    btnShareMain.addEventListener("click", (e) => {
      e.stopPropagation();
      if (widgetWrapper.classList.contains("open-share")) {
        widgetWrapper.classList.remove("open-share");
      } else {
        widgetWrapper.classList.add("open-share");
        widgetWrapper.classList.remove("open-contact");
      }
    });
    
    // Click Contact Cấp 1 -> Bật/Tắt Cấp 2 Contact
    btnContactMain.addEventListener("click", (e) => {
      e.stopPropagation();
      if (widgetWrapper.classList.contains("open-contact")) {
        widgetWrapper.classList.remove("open-contact");
      } else {
        widgetWrapper.classList.add("open-contact");
        widgetWrapper.classList.remove("open-share");
      }
    });
    
    // Click ngoài Widget -> Đóng toàn bộ
    document.addEventListener("click", (e) => {
      if (!widgetWrapper.contains(e.target)) {
        widgetWrapper.classList.remove("open-main", "open-share", "open-contact");
      }
    });
    
    // Share Facebook / Messenger: mở app trên điện thoại, mở web trên máy tính
    const shareUrl = () => copyBtn.dataset.copyUrl || window.location.href;
    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isAndroidDevice = /Android/i.test(navigator.userAgent);
    const openWithFallback = (appUrl, webUrl) => {
      let left = false;
      const onHide = () => { if (document.hidden) left = true; };
      document.addEventListener("visibilitychange", onHide);
      window.location.href = appUrl;
      setTimeout(() => {
        document.removeEventListener("visibilitychange", onHide);
        if (!left && !document.hidden) window.open(webUrl, "_blank", "noopener");
      }, 1500);
    };
    document.querySelector(".sub-item.facebook")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const url = encodeURIComponent(shareUrl());
      const web = "https://www.facebook.com/sharer/sharer.php?u=" + url;
      if (isMobileDevice) {
        openWithFallback("fb://facewebmodal/f?href=" + encodeURIComponent(web), web);
      } else {
        window.open(web, "_blank", "noopener,width=640,height=560");
      }
    });
    document.querySelector(".sub-item.messenger")?.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const link = shareUrl();
      const url = encodeURIComponent(link);
      if (isMobileDevice) {
        const app = isAndroidDevice
          ? "intent://share/?link=" + url + "#Intent;scheme=fb-messenger;package=com.facebook.orca;end"
          : "fb-messenger://share/?link=" + url;
        openWithFallback(app, "https://m.me/?text=" + url);
      } else {
        try { await navigator.clipboard.writeText(link); } catch (err) {}
        window.open("https://www.messenger.com/", "_blank", "noopener");
      }
    });

    // Copy link
    copyBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.copyUrl || window.location.href);
      } catch (err) {}
    
      const icon = copyBtn.querySelector("i");
      icon.className = "fa-solid fa-check";
      copyBtn.classList.add("copied");
    
      setTimeout(() => {
        widgetWrapper.classList.remove("open-main", "open-share", "open-contact");
        setTimeout(() => {
          icon.className = "fa-regular fa-copy";
          copyBtn.classList.remove("copied");
        }, 300);
      }, 400);
    });
    
    // GALARY AMBUM ẢNH VÀ SLICK SLIDER
    onWeddingReady( () => {
      // ----------------------------------------------------------------------
      // 1. CHỨC NĂNG LIGHTBOX MODAL (XEM ẢNH + VUỐT SANG TRÁI/PHẢI + ĐẾM SỐ)
      // ----------------------------------------------------------------------
      const modal = document.getElementById("imageViewerModal");
      const modalImg = modal?.querySelector(".js-lightbox-display-img");
      const closeBtn = modal?.querySelector(".js-lightbox-close");
      const prevBtnLightbox = modal?.querySelector(".js-lightbox-prev");
      const nextBtnLightbox = modal?.querySelector(".js-lightbox-next");
      const counterEl = modal?.querySelector(".js-lightbox-counter");
    
      let activeImageList = []; // Danh sách các ảnh của nhóm đang mở
      let activeImageIndex = 0; // Vị trí ảnh hiện tại
    
      const updateLightboxContent = () => {
        if (!activeImageList.length || !modalImg) return;
        const currentData = activeImageList[activeImageIndex];
        modalImg.src = currentData.src;
        modalImg.alt = currentData.alt || "Ảnh phóng to";
    
        if (counterEl) {
          counterEl.textContent = `${activeImageIndex + 1} / ${activeImageList.length}`;
        }
      };
    
      const openLightboxGroup = (imageList, startIndex = 0) => {
        if (!imageList || !imageList.length) return;
        activeImageList = imageList;
        activeImageIndex = startIndex;
        updateLightboxContent();
        modal?.classList.add("is-active");
      };
    
      const closeModal = () => {
        modal?.classList.remove("is-active");
      };
    
      const showNextLightbox = () => {
        if (!activeImageList.length) return;
        activeImageIndex = (activeImageIndex + 1) % activeImageList.length;
        updateLightboxContent();
      };
    
      const showPrevLightbox = () => {
        if (!activeImageList.length) return;
        activeImageIndex =
          (activeImageIndex - 1 + activeImageList.length) % activeImageList.length;
        updateLightboxContent();
      };
    
      closeBtn?.addEventListener("click", closeModal);
      nextBtnLightbox?.addEventListener("click", showNextLightbox);
      prevBtnLightbox?.addEventListener("click", showPrevLightbox);
    
      modal?.addEventListener("click", (e) => {
        if (
          e.target === modal ||
          e.target.classList.contains("lightbox-modal__container")
        ) {
          closeModal();
        }
      });
    
      // Bàn phím điều hướng
      document.addEventListener("keydown", (e) => {
        if (!modal?.classList.contains("is-active")) return;
        if (e.key === "Escape") closeModal();
        if (e.key === "ArrowLeft") showPrevLightbox();
        if (e.key === "ArrowRight") showNextLightbox();
      });
    
      // Vuốt (Touch Swipe) trên Lightbox Popup
      let touchStartX = 0;
      let touchEndX = 0;
    
      modal?.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.changedTouches[0].screenX;
        },
        { passive: true },
      );
    
      modal?.addEventListener(
        "touchend",
        (e) => {
          touchEndX = e.changedTouches[0].screenX;
          handleLightboxSwipe();
        },
        { passive: true },
      );
    
      const handleLightboxSwipe = () => {
        const swipeThreshold = 40; // Độ dài vuốt tối thiểu
        if (touchEndX < touchStartX - swipeThreshold) {
          showNextLightbox(); // Vuốt sang trái -> Xem ảnh tiếp
        } else if (touchEndX > touchStartX + swipeThreshold) {
          showPrevLightbox(); // Vuốt sang phải -> Xem ảnh trước
        }
      };
    
      // ----------------------------------------------------------------------
      // 2. XỬ LÝ EVENT CLICK CHO GALLERY GRID (TỰ ĐỘNG GỘP NHÓM ẢNH GALLERY)
      // ----------------------------------------------------------------------
      document.addEventListener("click", (e) => {
        const clickedImg = e.target.closest(
          ".gallery-grid[data-lightbox] .gallery-grid__image",
        );
        if (clickedImg) {
          const galleryContainer = clickedImg.closest(".gallery-grid");
          const allImgs = Array.from(
            galleryContainer.querySelectorAll(".gallery-grid__image"),
          );
    
          // Tạo danh sách ảnh riêng cho Gallery này
          const galleryList = allImgs.map((img) => ({
            src: img.src,
            alt: img.alt,
          }));
    
          const clickedIndex = allImgs.indexOf(clickedImg);
          openLightboxGroup(galleryList, clickedIndex !== -1 ? clickedIndex : 0);
        }
      });
    
      // ----------------------------------------------------------------------
      // 3. 3D SLIDER LOGIC (AUTO 1S + SWIPE + PAUSE ON HOVER + DOTS)
      // ----------------------------------------------------------------------
      const stage = document.getElementById("stage");
    
      // Nếu quản trị viên đã đổi ảnh slider thì dùng lại (tránh ghi đè khi tải lại).
      const savedSlides = stage
        ? Array.from(stage.querySelectorAll(".slide img"))
            .map((img, index) => ({
              src: img.getAttribute("src"),
              alt: img.getAttribute("alt") || `Slider ${index + 1}`,
            }))
            .filter((slide) => slide.src)
        : [];
    
      const slidesData = savedSlides.length
        ? savedSlides
        : [
            { src: "/asset/img/aaa.PNG", alt: "Slider 1" },
            { src: "/asset/img/nhathoai.jpg", alt: "Slider 2" },
            { src: "/asset/img/aaa.PNG", alt: "Slider 3" },
            { src: "/asset/img/nhathoai.jpg", alt: "Slider 4" },
            { src: "/asset/img/aaa.PNG", alt: "Slider 5" },
            { src: "/asset/img/aaa.PNG", alt: "Slider 6" },
            { src: "/asset/img/nhathoai.jpg", alt: "Slider 7" },
            { src: "/asset/img/aaa.PNG", alt: "Slider 8" },
            { src: "/asset/img/aaa.PNG", alt: "Slider 9" },
          ];
    
      let currentIndex = Math.floor((slidesData.length - 1) / 2);
      const prevBtn = document.getElementById("prev");
      const nextBtn = document.getElementById("next");
      const sliderWrapper = document.getElementById("weddingSlider");
      const dotsContainer = document.getElementById("sliderDots");
    
      // Khởi tạo Carousel & Render Dots
      const renderCarousel = () => {
        if (!stage) return;
    
        // 1. Render Slides (Giữ nguyên class "slide")
        if (!stage.querySelector(".slide")) {
          const fragment = document.createDocumentFragment();
    
          slidesData.forEach((slide, index) => {
            const slideEl = document.createElement("div");
            slideEl.className = "slide";
            slideEl.dataset.index = index;
            slideEl.innerHTML = `<img src="${slide.src}" alt="${slide.alt}">`;
            fragment.appendChild(slideEl);
          });
    
          stage.appendChild(fragment);
        }
    
        // 2. Render Dots (Tạo theo style class ngắn gọn của code cũ)
        if (dotsContainer) {
          dotsContainer.innerHTML = "";
          const dotsFragment = document.createDocumentFragment();
    
          slidesData.forEach((_, index) => {
            const dot = document.createElement("span");
            dot.className = "dot";
            dot.dataset.index = index;
            if (index === currentIndex) dot.classList.add("active");
    
            // Click vào dot chuyển tới slide tương ứng
            dot.addEventListener("click", () => {
              currentIndex = index;
              updateCarousel();
            });
    
            dotsFragment.appendChild(dot);
          });
    
          dotsContainer.appendChild(dotsFragment);
        }
      };
    
      const updateCarousel = () => {
        if (!stage) return;
        const slideElements = stage.querySelectorAll(".slide");
        const total = slidesData.length;
    
        slideElements.forEach((slide, index) => {
          let offset = index - currentIndex;
    
          if (offset > total / 2) offset -= total;
          else if (offset < -total / 2) offset += total;
    
          slide.className = "slide";
    
          if (offset === 0) {
            slide.classList.add("active");
          } else if (offset < 0 && Math.abs(offset) <= 2) {
            slide.classList.add("left", `left-${Math.abs(offset)}`);
          } else if (offset > 0 && offset <= 2) {
            slide.classList.add("right", `right-${offset}`);
          }
        });
    
        // Cập nhật trạng thái active cho Dots
        if (dotsContainer) {
          const dots = dotsContainer.querySelectorAll(".dot");
          dots.forEach((dot, index) => {
            dot.classList.toggle("active", index === currentIndex);
          });
        }
      };
    
      const nextSlide = () => {
        currentIndex = (currentIndex + 1) % slidesData.length;
        updateCarousel();
      };
    
      const prevSlide = () => {
        currentIndex = (currentIndex - 1 + slidesData.length) % slidesData.length;
        updateCarousel();
      };
    
      prevBtn?.addEventListener("click", prevSlide);
      nextBtn?.addEventListener("click", nextSlide);
    
      // --- CHỨC NĂNG AUTO PLAY (3 GIÂY) ---
      let autoPlayTimer = null;
    
      const startAutoPlay = () => {
        if (isPreview) return;
        if (!autoPlayTimer) {
          autoPlayTimer = setInterval(nextSlide, 3000);
        }
      };
    
      const stopAutoPlay = () => {
        if (autoPlayTimer) {
          clearInterval(autoPlayTimer);
          autoPlayTimer = null;
        }
      };
    
      sliderWrapper?.addEventListener("mouseenter", stopAutoPlay);
      sliderWrapper?.addEventListener("mouseleave", startAutoPlay);
    
      // Bắt sự kiện Click ảnh trong 3D Slider
      stage?.addEventListener("click", (e) => {
        if (isPreview) return;
        const slide = e.target.closest(".slide");
        if (!slide) return;
    
        const index = parseInt(slide.dataset.index, 10);
    
        if (index === currentIndex) {
          openLightboxGroup(slidesData, index);
        } else {
          currentIndex = index;
          updateCarousel();
        }
      });
    
      // Touch Swipe cho Slider
      let sliderTouchStartX = 0;
      let sliderTouchEndX = 0;
    
      sliderWrapper?.addEventListener(
        "touchstart",
        (e) => {
          stopAutoPlay();
          sliderTouchStartX = e.changedTouches[0].screenX;
        },
        { passive: true },
      );
    
      sliderWrapper?.addEventListener(
        "touchend",
        (e) => {
          sliderTouchEndX = e.changedTouches[0].screenX;
          const threshold = 30;
          if (sliderTouchEndX < sliderTouchStartX - threshold) {
            nextSlide();
          } else if (sliderTouchEndX > sliderTouchStartX + threshold) {
            prevSlide();
          }
          startAutoPlay();
        },
        { passive: true },
      );
    
      // Khởi chạy
      renderCarousel();
      updateCarousel();
      if (!isPreview) startAutoPlay();
      window.addEventListener("lcln-slider-updated", (event) => {
        const nextSlides = event.detail;
        if (!Array.isArray(nextSlides) || !nextSlides.length) return;
        slidesData.length = 0;
        nextSlides.forEach((s, i) => slidesData.push({ src: s.src, alt: s.alt || `Slider ${i + 1}` }));
        currentIndex = Math.min(currentIndex, slidesData.length - 1);
        renderCarousel();
        updateCarousel();
      });
    });
    ///////////// CHUYỆN TÌNH YÊU (mới) /////////////
    (function(){
      'use strict';
    
      /* ========= SỬA NỘI DUNG Ở ĐÂY ========= */
      var lclnData = (function(){
        try {
          var node = document.getElementById('lcln-story-data');
          var data = node ? JSON.parse(node.textContent) : [];
          return Array.isArray(data) && data.length ? data : [];
        } catch (error) { console.warn('Không đọc được dữ liệu Chuyện tình yêu:', error); return []; }
      })();
      /* ======================================= */
    
      var N = lclnData.length;
      var $ = function(id){return document.getElementById(id)};
      var sec = $('lcln-ls-love'), stage = $('lcln-ls-stage'), slidesBox = $('lcln-ls-slides'), progress = $('lcln-ls-progress');
      var btnPrev = $('lcln-ls-prev'), btnNext = $('lcln-ls-next');
      var bgA = null, bgB = null, bgFront = null, bgBack = null;
      var viewer = $('lcln-ls-viewer'), vImg = $('lcln-ls-v-img');
      var slides = [], segs = [], cur = 0, lock = false, vIdx = 0;
      var pad = function(n){return (n<10?'0':'')+n};
    
      /* ---- Dựng DOM ---- */
      function buildStoryDom(data) {
        lclnData = Array.isArray(data) && data.length ? data : [];
        N = lclnData.length;
        slides = []; segs = [];
        if (cur >= N) cur = Math.max(0, N - 1);
        slidesBox.innerHTML = ''; progress.innerHTML = '';
        var f1 = document.createDocumentFragment(), f2 = document.createDocumentFragment();
        lclnData.forEach(function(d,i){
          var s = document.createElement('div');
          s.className = 'lcln-ls-slide';
          s.innerHTML =
            '<div class="lcln-ls-frame">' +
              '<button class="lcln-ls-photo" type="button" aria-label="Xem ảnh"><img alt="" decoding="async">' +
                '<span class="lcln-ls-zoom"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span>' +
              '</button>' +
              '<div class="lcln-ls-glass"><span class="lcln-ls-chip"></span><h3 class="lcln-ls-card-title"></h3><p class="lcln-ls-card-text"></p></div>' +
            '</div>';
          s.querySelector('.lcln-ls-chip').textContent = pad(i+1) + ' / ' + pad(N);
          s.querySelector('.lcln-ls-card-title').textContent = d.title;
          s.querySelector('.lcln-ls-card-text').textContent = d.text;
          s.querySelector('img').alt = d.title;
          s.querySelector('.lcln-ls-photo').dataset.i = i;
          f1.appendChild(s); slides.push(s);
      
          var b = document.createElement('button');
          b.className = 'lcln-ls-seg'; b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label','Ảnh ' + (i+1));
          b.innerHTML = '<span class="lcln-ls-seg-bar"><span class="lcln-ls-seg-fill"></span></span>';
          f2.appendChild(b); segs.push(b);
        });
        slidesBox.appendChild(f1); progress.appendChild(f2);
      }
      buildStoryDom(lclnData);
      window.addEventListener('lcln-story-updated', function(e) {
        if (Array.isArray(e.detail) && e.detail.length) {
          buildStoryDom(e.detail);
          render();
        }
      });
    
      /* ---- Tải ảnh lười: chỉ slide hiện tại ±1 ---- */
      function loadImg(i){
        if(i<0||i>=N) return;
        var im = slides[i].querySelector('img');
        if(!im.getAttribute('src')) im.src = lclnData[i].img;
      }
    
      /* ---- Ảnh nền mờ: crossfade 2 lớp ---- */
      function setBg(src){ /* Nền riêng của component đã được loại bỏ để đồng bộ với website. */ }
    
      function render(){
        for(var i=0;i<N;i++){
          slides[i].classList.toggle('lcln-ls-is-active', i===cur);
          slides[i].classList.toggle('lcln-ls-is-prev', i<cur);
          segs[i].classList.toggle('lcln-ls-is-active', i===cur);
          segs[i].classList.toggle('lcln-ls-is-done', i<cur);
        }
        loadImg(cur); loadImg(cur+1); loadImg(cur-1);
        setBg(lclnData[cur].img);
        btnPrev.disabled = cur===0;
        btnNext.disabled = cur===N-1;
      }
      function go(n){
        if(n<0||n>=N||n===cur||lock) return;
        lock = true; cur = n; render();
        setTimeout(function(){lock=false},450);
      }
      render();
    
      btnPrev.onclick = function(){go(cur-1)};
      btnNext.onclick = function(){go(cur+1)};
      progress.addEventListener('click',function(e){
        var b = e.target.closest('.lcln-ls-seg'); if(b) go(+b.dataset.i);
      });
    
      /* ---- Tự chạy: thanh tiến trình chạy xong => sang ảnh kế (không dùng timer) ---- */
      progress.addEventListener('animationend',function(e){
        if(isPreview) return;
        if(e.animationName!=='lcln-ls-fill') return;
        if(cur<N-1) go(cur+1);
        else { cur = -1; lock=false; go(0); }                 /* hết vòng => quay lại ảnh đầu */
      });
    
      /* ---- Kéo / vuốt ngang bằng Pointer Events ---- */
      var px=0, py=0, dragging=false, decided=false, id=null, moved=false, raf=0, ddx=0;
      stage.addEventListener('pointerdown',function(e){
        if(e.pointerType==='mouse'&&e.button!==0) return;
        px=e.clientX; py=e.clientY; dragging=false; decided=false; id=e.pointerId; ddx=0;
      });
      stage.addEventListener('pointermove',function(e){
        if(id!==e.pointerId) return;
        var dx=e.clientX-px, dy=e.clientY-py;
        if(!decided && (Math.abs(dx)>8||Math.abs(dy)>8)){
          decided=true; dragging = Math.abs(dx)>Math.abs(dy);
          if(dragging){ try{stage.setPointerCapture(id)}catch(_){} stage.classList.add('lcln-ls-drag'); sec.classList.add('lcln-ls-hold'); }
        }
        if(!dragging) return;
        var atEdge = (dx>0&&cur===0)||(dx<0&&cur===N-1);
        ddx = atEdge ? dx*.3 : dx;
        if(!raf) raf = requestAnimationFrame(function(){
          raf=0;
          stage.style.setProperty('--lcln-ls-dx', ddx+'px');
          stage.style.setProperty('--lcln-ls-rot', (ddx*.025)+'deg');
        });
      });
      function endDrag(e){
        if(id!==e.pointerId) return;
        id=null;
        if(!dragging) return;
        moved = true; setTimeout(function(){moved=false},60);
        dragging=false;
        if(raf){cancelAnimationFrame(raf);raf=0}
        stage.classList.remove('lcln-ls-drag'); sec.classList.remove('lcln-ls-hold');
        stage.style.removeProperty('--lcln-ls-dx'); stage.style.removeProperty('--lcln-ls-rot');
        if(ddx<-55) go(cur+1); else if(ddx>55) go(cur-1);
      }
      stage.addEventListener('pointerup',endDrag);
      stage.addEventListener('pointercancel',endDrag);
    
      /* ---- Chế độ xem ảnh (tiêu đề hiện phía trên) ---- */
      function fillViewer(i){
        $('lcln-ls-v-chip').textContent = pad(i+1) + ' / ' + pad(N);
        $('lcln-ls-v-title').textContent = lclnData[i].title;
        $('lcln-ls-v-text').textContent = lclnData[i].text;
        $('lcln-ls-v-count').textContent = (i+1) + ' / ' + N;
        vImg.src = lclnData[i].img; vImg.alt = lclnData[i].title;
        $('lcln-ls-v-prev').disabled = i===0; $('lcln-ls-v-next').disabled = i===N-1;
      }
      var viewerHome = null, viewerNext = null;
      function openViewer(i){
        vIdx = i; fillViewer(i);
        if(viewer.parentNode!==document.body){ viewerHome = viewer.parentNode; viewerNext = viewer.nextSibling; document.body.appendChild(viewer); }
        viewer.classList.add('lcln-ls-open'); viewer.setAttribute('aria-hidden','false');
        sec.classList.add('lcln-ls-hold');
        document.documentElement.style.overflow = 'hidden';
      }
      function closeViewer(){
        viewer.classList.remove('lcln-ls-open'); viewer.setAttribute('aria-hidden','true');
        sec.classList.remove('lcln-ls-hold');
        document.documentElement.style.overflow = '';
        setTimeout(function(){
          if(!viewer.classList.contains('lcln-ls-open') && viewerHome && viewer.parentNode===document.body){
            viewerHome.insertBefore(viewer, viewerNext && viewerNext.parentNode===viewerHome ? viewerNext : null);
          }
        },450);
        if(vIdx!==cur){ lock=false; go(vIdx); }                /* đồng bộ slider với ảnh vừa xem */
      }
      function vStep(d){
        var n = vIdx+d; if(n<0||n>=N) return;
        vImg.classList.add('lcln-ls-swap');
        setTimeout(function(){ vIdx=n; fillViewer(n); vImg.classList.remove('lcln-ls-swap'); },160);
      }
      slidesBox.addEventListener('click',function(e){
        if(moved) return;
        var p = e.target.closest('.lcln-ls-photo'); if(p) openViewer(+p.dataset.i);
      });
      $('lcln-ls-close').onclick = closeViewer;
      $('lcln-ls-v-prev').onclick = function(){vStep(-1)};
      $('lcln-ls-v-next').onclick = function(){vStep(1)};
      $('lcln-ls-v-body').addEventListener('click',function(e){ if(e.target!==vImg) closeViewer(); });
    
      var vx=0, vy=0;
      viewer.addEventListener('touchstart',function(e){vx=e.touches[0].clientX; vy=e.touches[0].clientY},{passive:true});
      viewer.addEventListener('touchend',function(e){
        var dx=e.changedTouches[0].clientX-vx, dy=e.changedTouches[0].clientY-vy;
        if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)) vStep(dx<0?1:-1);
        else if(dy>90 && Math.abs(dy)>Math.abs(dx)) closeViewer();
      },{passive:true});
    
      document.addEventListener('keydown',function(e){
        var open = viewer.classList.contains('lcln-ls-open');
        if(e.key==='Escape') return closeViewer();
        if(e.key==='ArrowRight') open ? vStep(1) : go(cur+1);
        if(e.key==='ArrowLeft')  open ? vStep(-1) : go(cur-1);
      });
    
      /* ---- Tạm dừng khi ra khỏi màn hình hoặc tab ẩn ---- */
      function setAway(a){ sec.classList.toggle('lcln-ls-away', a); }
      if('IntersectionObserver' in window){
        new IntersectionObserver(function(en){ setAway(!en[0].isIntersecting); },{threshold:.25}).observe(sec);
      }
      document.addEventListener('visibilitychange',function(){ if(document.hidden) setAway(true); });
    })();
    
    // ==========================================
    // HAI TRANG: NHÀ TRAI / NHÀ GÁI (cùng giao diện, khác ngày giờ + địa chỉ)
    // Dữ liệu từng nhà nằm trong <script id="lcln-sides"> của index.html
    // ==========================================
    (function () {
      const cfgEl = document.getElementById("lcln-sides");
      const nav = document.getElementById("lcln-side-nav");
      const intro = document.getElementById("lcln-in-weddingIntro");
      const PATH = { trai: "/", gai: "/nha-gai" };
      const $ = (s) => document.querySelector(s);
      const readCfg = () => { try { return JSON.parse(cfgEl.textContent); } catch (e) { return {}; } };
      const fromPath = () => {
        const p = location.pathname.replace(/\/+$/, "");
        return (p === PATH.gai || p === "/nha-gai") ? "gai" : (p === PATH.trai || p === "/nha-trai" || p === "/") ? "trai" : null;
      };
      let current = fromPath() || "trai";
    
      function apply(side) {
        current = side;
        const c = readCfg()[side] || {};
        renderWeddingCalendarImage(c.calendarImage);
        const lp = $(".date-top>p:last-child");
        if (lp && c.lunar != null) lp.textContent = c.lunar;
        const ad = $(".address");
        if (ad && c.address != null) ad.textContent = "📍 " + c.address;
        const btn = $(".section_five .wedding-btn-group a"), fr = $(".map_iframe");
        if (btn && c.map) btn.href = c.map;
        if (fr) {
          const e = c.embed || (c.map && c.map.includes("/embed") ? c.map : "") ||
            (c.address ? `https://maps.google.com/maps?q=${encodeURIComponent(c.address)}&output=embed` : "");
          if (e && fr.getAttribute("src") !== e) fr.src = e;
        }
        if (nav) nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.side === side));
        applyWeddingTexts(c.texts);
        applyWeddingTextStyles(c.textStyles);
        applyCustomImages(c.images);
        applyImagePositions(c.imagePositions);
        applySliderImages(c.sliderImages);
        applyStoryItems(c.story);
        applySectionOrder(c.sectionOrder);
        applyCustomBlocks(c.customBlocks, editableTextSelectors);
        applyVenueVideo(c.videoUrl);
        applyElementPositions(c.elementPositions);
        applyAudioSettings(c.audio);
        applyWidgetSettings(c.widget);
        applyGiftSettings(c.gifts);
        if (c.date) {
          renderWeddingDate(c.date, c.time || "00:00");
          const weekdayText = $(".thu-gio > span:first-child");
          const timeText = $(".thu-gio > span:last-child");
          if (typeof c.texts?.weekdayText === "string" && weekdayText) {
            weekdayText.textContent = c.texts.weekdayText;
          }
          if (typeof c.texts?.timeText === "string" && timeText) {
            timeText.textContent = c.texts.timeText;
          }
        }
        document.documentElement.dataset.side = side;
      }
      window.lclnApplySide = apply; // trang admin dùng để xem trước từng nhà
    
      // Chuyển nhà không tải lại trang => nhạc vẫn phát, không phải xem lại intro
      function go(side) {
        if (fromPath() !== side) history.pushState({}, "", PATH[side]);
        apply(side);
      }
      window.addEventListener("popstate", () => apply(fromPath() || current));
    
      // Intro: nút chọn nhà nằm trong thẻ thiệp (xem intro). Vào thẳng /nha-trai hoặc /nha-gai thì nút của nhà đó được tô nổi bật
      window.lclnGoSide = go;
      if (intro) {
        const cur = fromPath();
        if (cur) intro.querySelectorAll(".lcln-in-side-btn").forEach((b) => b.classList.toggle("is-current", b.dataset.side === cur));
      } else document.body.classList.add("lcln-ready");
    
      // Thanh menu: lướt lên thì hiện, lướt xuống thì ẩn
      if (nav) {
        nav.addEventListener("click", (e) => {
          const a = e.target.closest("a[data-side]");
          if (!a) return;
          e.preventDefault();
          go(a.dataset.side);
        });
        let lastDirectionY = window.scrollY;
        window.addEventListener("scroll", () => {
          const y = window.scrollY, dy = y - lastDirectionY;
          if (dy < -4) {
            nav.classList.add("show");
            lastDirectionY = y;
          } else if (dy > 4) {
            nav.classList.remove("show");
            lastDirectionY = y;
          }
        }, { passive: true });
      }
      apply(current);
    })();
    
    // Nội dung website chỉ tải khi mở hoặc tải lại trang; không polling và không ép refresh.
    
    // ==========================================
    // HIỆU ỨNG HIỆN DẦN KHI CUỘN (rồng, phượng, mây, chữ, ảnh...)
    // Chỉ chạy một lần khi phần tử xuất hiện, tránh lặp animation khi cuộn qua lại.
    // Mặc định theo RULES bên dưới; từng đối tượng có thể chọn kiểu riêng trong admin
    // (lưu thành data-fx="up|down|left|right|zoom|swoop-l|swoop-r|fade|none", data-fx-speed="fast|slow").
    // ==========================================
    (function () {
      const RULES = [
        [".bg_right,.baner_bg-right", "swoop-r"],
        [".bg_left,.baner_bg-left", "swoop-l"],
        [".bg-sml_1,.bg-sml_2,.img_benner-may,.img_benner-may-1,.img_benner-hi,.content_dau-re .icon_hi img", "zoom"],
        [".title-big,.headig_text,.titel_thong-bao,.text_message,.date-top>p,.date-top .thu-gio,.date-top .ngay,.address,.rsvp-text,.countdown-title", "up"],
        [".item_cha-me:first-child,.content_dau-re .content_item:first-child", "left"],
        [".item_cha-me:last-child,.content_dau-re .content_item:last-child", "right"],
        [".gallery-grid__item,.img_khung,.img_avt,.img_benner,.content_map,.countdown-card,.calendar-card,.wedding-btn-group", "zoom"],
      ];
      const SKIP = ".lcln-ls-section,.wedding-wall,.wedding-widget,[class*=modal]";
      const SEC = "main>section:not(.intro_thu)";
      let started = false;
      window.lclnReveal = {
        start() {
          if (started || isPreview) return;
          started = true;
          if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
          const io = new IntersectionObserver(
            (es) => es.forEach((e) => {
              if (!e.isIntersecting) return;
              e.target.classList.add("lcln-seen");
              io.unobserve(e.target);
            }),
            { threshold: 0, rootMargin: "-6% 0px -6% 0px" },
          );
          const perParent = new Map(), done = new Set();
          const add = (el, fx) => {
            if (done.has(el) || el.closest(SKIP)) return;
            done.add(el);
            if (fx === "none") return;
            const n = perParent.get(el.parentNode) || 0;
            perParent.set(el.parentNode, n + 1);
            el.classList.add("lcln-rv", "lcln-rv-" + fx);
            if (el.dataset.fxSpeed) el.classList.add("lcln-rv-" + el.dataset.fxSpeed);
            if (n) el.classList.add("lcln-rv-d" + Math.min(n, 4)); // so le nhẹ cho các phần tử cùng nhóm
            io.observe(el);
          };
          document.querySelectorAll(`${SEC}[data-fx],${SEC} [data-fx]`).forEach((el) => add(el, el.dataset.fx)); // chọn riêng từ admin
          RULES.forEach(([sel, fx]) =>
            document.querySelectorAll(sel.split(",").map((s) => `${SEC} ${s.trim()}`).join(",")).forEach((el) => add(el, fx)));
        },
      };
      if (!document.getElementById("lcln-in-weddingIntro")) window.lclnReveal.start(); // mở thẳng, không có intro
    })();
    
    window.closeGift = closeGift; window.copy = copy; window.dl = dl;
    document.querySelector('#qrModal button')?.addEventListener('click', closeGift);
    document.querySelectorAll('#qrModal button').forEach((button) => { if (button.textContent.trim() === 'Copy STK') button.addEventListener('click', () => copy(button.closest('.qr-card')?.querySelector('[id^=stk]')?.id, button)); });
    document.querySelectorAll('#qrModal .qr-card').forEach((card, index) => {
      card.querySelector('button.primary')?.addEventListener('click', (event) => dl(index === 0 ? 'qr1' : 'qr2', index === 0 ? 'chu-re' : 'co-dau', event.currentTarget));
    });

    // ==========================================
    // TỰ ĐỘNG CUỘN TRANG KHI ĐÓNG INTRO (CLIENT)
    // ==========================================
    window.lclnAutoScroll = {
      start() {
        if (!isPreview) {
          document.body.classList.add("lcln-auto-scrolling");
          autoScrollRef.current.start();
        }
      },
      stop() {
        document.body.classList.remove("lcln-auto-scrolling");
        autoScrollRef.current.stop();
      },
    };
    if (!isPreview && !document.getElementById("lcln-in-weddingIntro")) {
      window.lclnAutoScroll.start();
    }
  }, []);
  return !isPreview && autoScroll.isPausedByUser && (autoScroll.canScrollUp || autoScroll.canScrollDown) ? (
    <div className="lcln-scroll-controls" role="group" aria-label="Điều khiển cuộn trang">
      {autoScroll.canScrollUp && (
        <div className="lcln-scroll-control-item">
          <button type="button" onClick={() => autoScroll.scrollInDirection(-1)} aria-label="Cuộn lên">
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      )}
      {autoScroll.canScrollDown && (
        <div className="lcln-scroll-control-item">
          <button type="button" onClick={() => {
            document.getElementById("lcln-side-nav")?.classList.remove("show");
            autoScroll.scrollInDirection(1);
          }} aria-label="Cuộn xuống">
            <span aria-hidden="true">↓</span>
          </button>
        </div>
      )}
    </div>
  ) : null;
}

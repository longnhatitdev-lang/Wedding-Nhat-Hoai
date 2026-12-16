"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPublicWeddingSettings, saveSide, uploadAlbumImage, uploadAudioFile } from "@/action/admin";
import type { AlbumImage, Side, SideSettings } from "@/lib/admin/settings";
import { renderWeddingDate } from "./wedding-calendar";
import { applyGiftSettings, defaultGiftSettings, type GiftRecipient } from "./gift-settings";
import {
  applyWeddingTexts,
  applyWeddingTextStyles,
  editableTextSelectors,
  type TextStyleConfig,
  type WeddingTextKey,
  type WeddingTexts,
} from "./editable-text";
import {
  applyAudioSettings,
  applyCustomImages,
  applyElementPositions,
  applySliderImages,
  applyStoryItems,
  applyVenueVideo,
  applyWidgetSettings,
  defaultAudioSettings,
  defaultWidgetSettings,
  editableImageSelectors,
  type SliderImageItem,
  type StoryItem,
  type WeddingImageKey,
  type WidgetSettings,
} from "./wedding-customizer";
import { story as defaultStory } from "./wedding-data";
import "./PreviewControls.css";

type SideWindow = Window & { lclnApplySide?: (side: Side) => void };

type ActiveModal =
  | null
  | { type: "text-style"; key: string }
  | { type: "image"; key: WeddingImageKey; currentSrc: string }
  | { type: "slider" }
  | { type: "story" }
  | { type: "datetime" }
  | { type: "map" }
  | { type: "video" }
  | { type: "gift" }
  | { type: "audio" }
  | { type: "widget" };

type UndoSnapshot = {
  settings: SideSettings;
  texts: WeddingTexts;
  address: string;
  lunar: string;
};

const FONT_OPTIONS = [
  { label: "Mặc định (Thư pháp)", value: "" },
  { label: "Thư pháp (Dancing Script)", value: "var(--font-dancing-script), cursive, serif" },
  { label: "Thư pháp bay bổng (Great Vibes)", value: "var(--font-great-vibes), var(--font-dancing-script), cursive" },
  { label: "Thư pháp cổ điển (Charm)", value: "var(--font-charm), Georgia, serif" },
  { label: "Playfair Display", value: "var(--font-playfair-display), Georgia, serif" },
  { label: "Be Vietnam Pro", value: "var(--font-be-vietnam-pro), Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Times New Roman", value: "'Times New Roman', serif" },
];

const DEFAULT_SLIDES: SliderImageItem[] = [
  { src: "/asset/img/mau1.webp", alt: "Slider 1" },
  { src: "/asset/img/nhathoai.jpg", alt: "Slider 2" },
  { src: "/asset/img/mau2.webp", alt: "Slider 3" },
  { src: "/asset/img/nhathoai.jpg", alt: "Slider 4" },
  { src: "/asset/img/mau1.webp", alt: "Slider 5" },
  { src: "/asset/img/mau2.webp", alt: "Slider 6" },
  { src: "/asset/img/nhathoai.jpg", alt: "Slider 7" },
];

const SITE_ASSETS = [
  "/asset/img/aaa.PNG",
  "/asset/img/mau1.webp",
  "/asset/img/mau2.webp",
  "/asset/img/nhathoai.jpg",
  "/asset/img_backgroud/IMG_3758.WEBP",
  "/asset/icon/double-happiness.webp",
  "/asset/icon/audio.png",
  "/asset/icon/con_dau_trong_suot.png",
];

function extractIframeSrc(input: string): string {
  const trimmed = input.trim();
  if (!trimmed.startsWith("<")) return trimmed;
  const match = /src=["']([^"']+)["']/i.exec(trimmed);
  return match ? match[1] : trimmed;
}

export function PreviewControls({ side, initial }: { side: Side; initial: SideSettings }) {
  const [settings, setSettings] = useState<SideSettings>({
    ...initial,
    gifts: initial.gifts ?? defaultGiftSettings,
    textStyles: initial.textStyles ?? {},
    images: initial.images ?? {},
    sliderImages: initial.sliderImages,
    story: initial.story,
    elementPositions: initial.elementPositions ?? {},
    audio: initial.audio ?? defaultAudioSettings,
    widget: initial.widget ?? defaultWidgetSettings,
  });
  const [modal, setModal] = useState<ActiveModal>(null);
  const [imageTab, setImageTab] = useState<"current" | "album">("current");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [storyPickIdx, setStoryPickIdx] = useState<number | null>(null);
  const [albumList, setAlbumList] = useState<AlbumImage[]>([]);
  const [siteImages, setSiteImages] = useState<string[]>(SITE_ASSETS);
  const [toastMsg, setToastMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [dotsTarget, setDotsTarget] = useState<{ key: string; top: number; left: number } | null>(null);

  const edits = useRef<WeddingTexts>({ ...initial.texts });
  const address = useRef(initial.address);
  const lunar = useRef(initial.lunar);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const suppressNextClick = useRef(false);
  const [history, setHistory] = useState<UndoSnapshot[]>([]);
  const lastTextPushRef = useRef(0);

  useEffect(() => {
    window.parent?.postMessage({ type: "lcln-admin-undo-state", canUndo: history.length > 0 }, "*");
  }, [history.length]);

  const pushHistory = useCallback(() => {
    const snap: UndoSnapshot = {
      settings: structuredClone(settingsRef.current),
      texts: { ...edits.current },
      address: address.current,
      lunar: lunar.current,
    };
    setHistory((prev) => [...prev.slice(-29), snap]);
  }, []);

  const updateSettingsWithHistory = (updater: (prev: SideSettings) => SideSettings) => {
    setHistory((prev) => [
      ...prev.slice(-29),
      {
        settings: structuredClone(settings),
        texts: { ...edits.current },
        address: address.current,
        lunar: lunar.current,
      },
    ]);
    setSettings(updater);
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const performUndo = useCallback(() => {
    setHistory((stack) => {
      if (stack.length === 0) {
        showToast("Không có thao tác nào để hoàn tác.");
        return stack;
      }
      const prev = stack[stack.length - 1];
      edits.current = { ...prev.texts };
      address.current = prev.address;
      lunar.current = prev.lunar;
      setSettings(prev.settings);
      applyWeddingTexts(prev.texts);
      const ad = document.querySelector<HTMLElement>(".section_five .address");
      if (ad) ad.textContent = `📍 ${prev.address}`;
      const lp = document.querySelector<HTMLElement>(".date-top > p:last-child");
      if (lp) lp.textContent = prev.lunar;
      if (prev.settings.sliderImages) applySliderImages(prev.settings.sliderImages);
      if (prev.settings.story) applyStoryItems(prev.settings.story);
      applyElementPositions(prev.settings.elementPositions ?? {});
      showToast("Đã hoàn tác thao tác trước đó.");
      return stack.slice(0, -1);
    });
  }, [showToast]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const collectSiteImages = useCallback(() => {
    const urls = new Set<string>(SITE_ASSETS);
    document.querySelectorAll<HTMLImageElement>("main img").forEach((img) => {
      const src = img.getAttribute("src");
      if (src && !src.startsWith("data:")) urls.add(src);
    });
    setSiteImages(Array.from(urls));
  }, []);

  useEffect(() => {
    void getPublicWeddingSettings()
      .then((res) => {
        if (Array.isArray(res.album)) setAlbumList(res.album);
      })
      .catch(() => {});
  }, []);

  const save = useCallback(async () => {
    setBusy(true);
    try {
      const cur = settingsRef.current;
      const value: SideSettings = {
        ...cur,
        address: address.current,
        lunar: lunar.current,
        texts: edits.current,
      };
      await saveSide(side, value);
      setSettings(value);
      showToast("Đã lưu thay đổi thành công!");
      window.parent?.postMessage({ type: "lcln-admin-save-result", ok: true, message: "Đã lưu thay đổi!" }, "*");
    } catch {
      showToast("Không thể lưu. Vui lòng kiểm tra lại dữ liệu.");
      window.parent?.postMessage({ type: "lcln-admin-save-result", ok: false, message: "Lỗi khi lưu!" }, "*");
    } finally {
      setBusy(false);
    }
  }, [side, showToast]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "lcln-admin-save") {
        void save();
      } else if (event.data?.type === "lcln-admin-undo") {
        performUndo();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [save, performUndo]);

  useEffect(() => {
    document.body.classList.add("wedding-preview");
    const markedText: HTMLElement[] = [];
    const markedDrag: HTMLElement[] = [];

    const frame = requestAnimationFrame(() => {
      (window as SideWindow).lclnApplySide?.(side);

      // 1. Mark editable text elements
      const targets: Array<[string, string]> = [
        ...Object.entries(editableTextSelectors),
        ["address", ".section_five .address"],
        ["lunar", ".date-top > p:last-child"],
      ];
      for (const [key, selector] of targets) {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) continue;
        element.contentEditable = "plaintext-only";
        element.dataset.editKey = key;
        element.dataset.dragKey = `text:${key}`;
        element.dataset.placeholder = key === "lunar" ? "Nhấn để thêm ngày âm lịch" : "Nhấn để nhập nội dung";
        element.setAttribute("role", "textbox");
        element.setAttribute("spellcheck", "false");
        markedText.push(element);
        markedDrag.push(element);
      }

      // 2. Mark editable images
      for (const [key, selector] of Object.entries(editableImageSelectors)) {
        const img = document.querySelector<HTMLImageElement>(selector);
        if (!img) continue;
        img.dataset.editImg = key;
        img.dataset.dragKey = `img:${key}`;
        markedDrag.push(img);
      }

      // 3. Mark other draggable sections/cards
      const extraDrags: Array<[string, string]> = [
        ["card:calendar", ".calendar-card"],
        ["card:countdown", ".countdown-card"],
        ["card:map", ".content_map"],
        ["card:mapBtn", ".section_five .wedding-btn-group"],
        ["card:slider", "#weddingSlider"],
        ["card:gift", ".gift-sec"],
        ["card:audio", "#audio_play"],
        ["card:widget", "#js-wedding-widget"],
      ];
      for (const [key, selector] of extraDrags) {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) continue;
        el.dataset.dragKey = key;
        markedDrag.push(el);
      }

      if (settingsRef.current.elementPositions) {
        applyElementPositions(settingsRef.current.elementPositions);
      }
    });

    const onInput = (event: Event) => {
      const element = event.target as HTMLElement;
      const key = element.dataset.editKey;
      if (!key) return;
      const now = Date.now();
      if (now - lastTextPushRef.current > 1500) {
        pushHistory();
      }
      lastTextPushRef.current = now;
      const value = element.innerText;
      if (key === "address") address.current = value.replace(/^\s*📍\s*/, "").trim();
      else if (key === "lunar") lunar.current = value.trim();
      else edits.current[key as WeddingTextKey] = value;
    };

    const updateDotsPosition = (el: HTMLElement) => {
      const key = el.dataset.editKey;
      if (!key) return;
      const rect = el.getBoundingClientRect();
      setDotsTarget({
        key,
        top: Math.max(8, Math.min(window.innerHeight - 36, rect.top - 6)),
        left: Math.min(window.innerWidth - 36, rect.right + 6),
      });
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-edit-key]");
      if (target) updateDotsPosition(target);
    };

    const onDblClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("#js-open-rsvp")) {
        event.preventDefault();
        event.stopPropagation();
        document.getElementById("js-modal-rsvp")?.classList.remove("is-hidden");
      }
    };

    const onClickCapture = (event: MouseEvent) => {
      if (suppressNextClick.current) {
        suppressNextClick.current = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const target = event.target as HTMLElement;
      if (target.closest(".lcln-admin-modal-backdrop, .lcln-admin-dots-btn, .lcln-admin-toast")) return;

      // Audio icon
      if (target.closest("#audio_play")) {
        event.preventDefault();
        event.stopPropagation();
        collectSiteImages();
        setModal({ type: "audio" });
        return;
      }

      // Heart share/contact widget
      if (target.closest("#js-widget-toggle, #js-wedding-widget")) {
        event.preventDefault();
        event.stopPropagation();
        setModal({ type: "widget" });
        return;
      }

      // Gift box
      if (target.closest("#giftBox, #hintId, .gift-sec, #qrModal")) {
        if (target.closest("#qrModal button")) return;
        event.preventDefault();
        event.stopPropagation();
        collectSiteImages();
        setModal({ type: "gift" });
        return;
      }

      // Map or direction button
      if (target.closest(".content_map, .section_five .wedding-btn")) {
        event.preventDefault();
        event.stopPropagation();
        setModal({ type: "map" });
        return;
      }

      // Venue video frame
      if (target.closest(".content_video")) {
        event.preventDefault();
        event.stopPropagation();
        setModal({ type: "video" });
        return;
      }

      // Calendar or Countdown (except editable text inside)
      const editTextEl = target.closest<HTMLElement>("[data-edit-key]");
      if (target.closest(".calendar-card, .countdown-card, .date-top") && !editTextEl) {
        event.preventDefault();
        event.stopPropagation();
        setModal({ type: "datetime" });
        return;
      }

      // 3D Slider
      if (target.closest("#weddingSlider") && !target.closest("#prev, #next, .dot")) {
        event.preventDefault();
        event.stopPropagation();
        collectSiteImages();
        setImageTab("current");
        setModal({ type: "slider" });
        return;
      }

      // Love Story (#lcln-ls-stage)
      if (target.closest("#lcln-ls-stage")) {
        event.preventDefault();
        event.stopPropagation();
        collectSiteImages();
        setStoryPickIdx(null);
        setModal({ type: "story" });
        return;
      }

      // Editable image
      const imgEl = target.closest<HTMLImageElement>("img[data-edit-img]");
      if (imgEl && imgEl.dataset.editImg) {
        event.preventDefault();
        event.stopPropagation();
        collectSiteImages();
        setImageTab("current");
        setModal({
          type: "image",
          key: imgEl.dataset.editImg as WeddingImageKey,
          currentSrc: imgEl.getAttribute("src") || "",
        });
        return;
      }

      // Editable text
      if (editTextEl) {
        event.stopPropagation();
        updateDotsPosition(editTextEl);
      } else {
        setDotsTarget(null);
      }
    };

    // Press-and-hold free drag
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let dragEl: HTMLElement | null = null;
    let dragKey = "";
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;

    const clearHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest(".lcln-admin-modal-backdrop, .lcln-admin-dots-btn")) return;
      const candidate = target.closest<HTMLElement>("[data-drag-key]");
      if (!candidate) return;

      startX = event.clientX;
      startY = event.clientY;
      dragEl = candidate;
      dragKey = candidate.dataset.dragKey || "";
      dragging = false;

      clearHold();
      holdTimer = setTimeout(() => {
        if (!dragEl) return;
        dragging = true;
        const pos = settingsRef.current.elementPositions?.[dragKey] ?? { x: 0, y: 0 };
        baseX = pos.x;
        baseY = pos.y;
        dragEl.dataset.dragActive = "true";
        showToast("Đang kéo di chuyển tự do — thả tay để đặt vị trí");
      }, 340);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragEl) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) > 6) {
          clearHold();
          dragEl = null;
        }
        return;
      }
      event.preventDefault();
      dragEl.style.translate = `${baseX + dx}px ${baseY + dy}px`;
    };

    const onPointerUp = (event: PointerEvent) => {
      clearHold();
      if (!dragEl) return;
      if (dragging) {
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        const nextPos = { x: Math.round(baseX + dx), y: Math.round(baseY + dy) };
        delete dragEl.dataset.dragActive;
        suppressNextClick.current = true;
        pushHistory();
        setSettings((prev) => ({
          ...prev,
          elementPositions: { ...(prev.elementPositions ?? {}), [dragKey]: nextPos },
        }));
      }
      dragEl = null;
      dragging = false;
    };

    document.addEventListener("input", onInput);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("dblclick", onDblClick, true);
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerUp);

    return () => {
      cancelAnimationFrame(frame);
      clearHold();
      document.body.classList.remove("wedding-preview");
      document.removeEventListener("input", onInput);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("dblclick", onDblClick, true);
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerUp);
      markedText.forEach((el) => {
        el.removeAttribute("contenteditable");
        delete el.dataset.editKey;
      });
      markedDrag.forEach((el) => {
        delete el.dataset.dragKey;
        delete el.dataset.editImg;
      });
    };
  }, [side, collectSiteImages, showToast, pushHistory]);

  useEffect(() => {
    renderWeddingDate(settings.date, settings.time);
  }, [settings.date, settings.time]);

  useEffect(() => {
    applyGiftSettings(settings.gifts);
  }, [settings.gifts]);

  useEffect(() => {
    applyWeddingTextStyles(settings.textStyles);
  }, [settings.textStyles]);

  useEffect(() => {
    applyCustomImages(settings.images);
  }, [settings.images]);

  useEffect(() => {
    applyAudioSettings(settings.audio);
  }, [settings.audio]);

  useEffect(() => {
    applyWidgetSettings(settings.widget);
  }, [settings.widget]);

  useEffect(() => {
    applyVenueVideo(settings.videoUrl);
  }, [settings.videoUrl]);

  const updateTextStyle = (key: string, patch: Partial<TextStyleConfig>) => {
    updateSettingsWithHistory((prev) => {
      const current = prev.textStyles?.[key] ?? {};
      return {
        ...prev,
        textStyles: { ...(prev.textStyles ?? {}), [key]: { ...current, ...patch } },
      };
    });
  };

  const replaceImage = (key: WeddingImageKey, url: string) => {
    updateSettingsWithHistory((prev) => ({
      ...prev,
      images: { ...(prev.images ?? {}), [key]: url },
    }));
    setModal((prev) => (prev?.type === "image" ? { ...prev, currentSrc: url } : prev));
    showToast("Đã cập nhật ảnh. Nhấn Lưu trong menu để xuất bản.");
  };

  const updateSlides = (nextSlides: SliderImageItem[]) => {
    updateSettingsWithHistory((prev) => ({ ...prev, sliderImages: nextSlides }));
    applySliderImages(nextSlides);
  };

  const updateStory = (nextStory: StoryItem[]) => {
    updateSettingsWithHistory((prev) => ({ ...prev, story: nextStory }));
    applyStoryItems(nextStory);
  };

  const handleUploadImage = async (file: File, onSuccess: (url: string) => void) => {
    setBusy(true);
    try {
      const res = await uploadAlbumImage(file);
      if (res.url) onSuccess(res.url);
      else showToast(res.error || "Không thể tải ảnh lên.");
    } catch {
      showToast("Lỗi khi tải ảnh lên (tối đa 4MB, JPEG/PNG/WebP).");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAudio = async (file: File) => {
    setBusy(true);
    try {
      const res = await uploadAudioFile(file);
      if (res.url) {
        setSettings((prev) => ({ ...prev, audio: { ...(prev.audio ?? {}), audioUrl: res.url } }));
        showToast("Đã tải tệp MP3 lên.");
      } else {
        showToast(res.error || "Không thể tải nhạc MP3.");
      }
    } catch {
      showToast("Lỗi khi tải nhạc MP3.");
    } finally {
      setBusy(false);
    }
  };

  const changeGift = (role: "groom" | "bride", field: keyof GiftRecipient, value: string) => {
    setSettings((prev) => {
      const gifts = prev.gifts ?? defaultGiftSettings;
      return { ...prev, gifts: { ...gifts, [role]: { ...gifts[role], [field]: value } } };
    });
  };

  const activeSlides = settings.sliderImages && settings.sliderImages.length > 0 ? settings.sliderImages : DEFAULT_SLIDES;
  const activeStory = settings.story && settings.story.length > 0 ? settings.story : defaultStory;
  const allPickableImages = Array.from(new Set([...albumList.map((a) => a.url), ...siteImages])).filter(Boolean);

  function reorderList<T>(list: T[], from: number, to: number): T[] {
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  }

  return (
    <>
      {dotsTarget && (
        <button
          type="button"
          className="lcln-admin-dots-btn"
          style={{ top: dotsTarget.top, left: dotsTarget.left }}
          title="Tuỳ chỉnh kiểu chữ"
          onClick={(e) => {
            e.stopPropagation();
            setModal({ type: "text-style", key: dotsTarget.key });
          }}
        >
          ⋮
        </button>
      )}

      {toastMsg && <div className="lcln-admin-toast" role="status">{toastMsg}</div>}

      {modal && (
        <div
          className="lcln-admin-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="lcln-admin-modal" role="dialog" aria-modal="true">
            {/* TEXT STYLE MODAL */}
            {modal.type === "text-style" && (() => {
              const st = settings.textStyles?.[modal.key] ?? {};
              const sizeNum = parseInt(st.fontSize || "16", 10) || 16;
              return (
                <>
                  <div className="lcln-admin-modal__head">
                    <h3>Tuỳ chỉnh chữ</h3>
                    <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                  </div>
                  <div className="lcln-admin-grid-2">
                    <label className="lcln-admin-field">
                      Cỡ chữ ({sizeNum}px)
                      <input
                        type="range"
                        min={10}
                        max={72}
                        value={sizeNum}
                        onChange={(e) => updateTextStyle(modal.key, { fontSize: `${e.target.value}px` })}
                      />
                    </label>
                    <label className="lcln-admin-field">
                      Màu chữ
                      <input
                        type="color"
                        value={st.color || "#ffffff"}
                        onChange={(e) => updateTextStyle(modal.key, { color: e.target.value })}
                        style={{ height: 40, padding: 4 }}
                      />
                    </label>
                  </div>
                  <label className="lcln-admin-field">
                    Font chữ
                    <select
                      value={st.fontFamily || ""}
                      onChange={(e) => updateTextStyle(modal.key, { fontFamily: e.target.value })}
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.label} value={f.value}>{f.label}</option>
                      ))}
                    </select>
                  </label>
                  <div className="lcln-admin-btn-row">
                    <button
                      type="button"
                      className={`lcln-admin-btn ${st.fontWeight === "700" ? "is-active" : ""}`}
                      onClick={() => updateTextStyle(modal.key, { fontWeight: st.fontWeight === "700" ? "" : "700" })}
                    >
                      <b>B</b> In đậm
                    </button>
                    <button
                      type="button"
                      className={`lcln-admin-btn ${st.fontStyle === "italic" ? "is-active" : ""}`}
                      onClick={() => updateTextStyle(modal.key, { fontStyle: st.fontStyle === "italic" ? "" : "italic" })}
                    >
                      <i>I</i> In nghiêng
                    </button>
                    <button
                      type="button"
                      className={`lcln-admin-btn ${st.textDecoration === "underline" ? "is-active" : ""}`}
                      onClick={() => updateTextStyle(modal.key, { textDecoration: st.textDecoration === "underline" ? "" : "underline" })}
                    >
                      <u>U</u> Gạch chân
                    </button>
                    <button
                      type="button"
                      className="lcln-admin-btn lcln-admin-btn--danger"
                      onClick={() =>
                        updateTextStyle(modal.key, {
                          fontSize: "",
                          fontFamily: "",
                          color: "",
                          fontWeight: "",
                          fontStyle: "",
                          textDecoration: "",
                        })
                      }
                    >
                      Đặt lại mặc định
                    </button>
                  </div>
                </>
              );
            })()}

            {/* IMAGE MODAL */}
            {modal.type === "image" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa ảnh</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <div className="lcln-admin-tabs">
                  <button
                    type="button"
                    className={`lcln-admin-tab ${imageTab === "current" ? "is-active" : ""}`}
                    onClick={() => setImageTab("current")}
                  >
                    Ảnh hiện tại
                  </button>
                  <button
                    type="button"
                    className={`lcln-admin-tab ${imageTab === "album" ? "is-active" : ""}`}
                    onClick={() => setImageTab("album")}
                  >
                    Album ảnh
                  </button>
                </div>
                {imageTab === "current" ? (
                  <>
                    {modal.currentSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={modal.currentSrc}
                        alt=""
                        style={{ width: "100%", maxHeight: 200, objectFit: "contain", borderRadius: 8, background: "#f0e6e0", marginBottom: 12 }}
                      />
                    )}
                    <label className="lcln-admin-field">
                      Đường dẫn ảnh (URL)
                      <input
                        value={modal.currentSrc}
                        onChange={(e) => replaceImage(modal.key, e.target.value)}
                        placeholder="/asset/img/… hoặc https://…"
                      />
                    </label>
                    <label className="lcln-admin-field">
                      Tải ảnh mới lên
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void handleUploadImage(file, (url) => replaceImage(modal.key, url));
                        }}
                      />
                    </label>
                    <div className="lcln-admin-btn-row">
                      <button
                        type="button"
                        className="lcln-admin-btn lcln-admin-btn--danger"
                        onClick={() => {
                          const el = document.querySelector<HTMLImageElement>(editableImageSelectors[modal.key]);
                          if (el) el.style.display = "none";
                          setModal(null);
                        }}
                      >
                        Ẩn / Xoá ảnh
                      </button>
                      <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                        Xong
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p style={{ fontSize: 13, margin: "0 0 8px", color: "#51343b" }}>Chọn từ Album & tất cả ảnh trong trang web:</p>
                    <div className="lcln-admin-img-grid">
                      {allPickableImages.map((url) => (
                        <button
                          key={url}
                          type="button"
                          className="lcln-admin-img-pick"
                          onClick={() => replaceImage(modal.key, url)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {/* SLIDER MODAL */}
            {modal.type === "slider" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Slider ảnh</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <div className="lcln-admin-tabs">
                  <button
                    type="button"
                    className={`lcln-admin-tab ${imageTab === "current" ? "is-active" : ""}`}
                    onClick={() => setImageTab("current")}
                  >
                    Ảnh hiện tại ({activeSlides.length})
                  </button>
                  <button
                    type="button"
                    className={`lcln-admin-tab ${imageTab === "album" ? "is-active" : ""}`}
                    onClick={() => setImageTab("album")}
                  >
                    Album ảnh
                  </button>
                </div>
                {imageTab === "current" ? (
                  <>
                    <p style={{ fontSize: 12, margin: "0 0 8px", color: "#846c70" }}>Kéo thả để đổi vị trí các ảnh trong Slider:</p>
                    {activeSlides.map((slide, idx) => (
                      <div
                        key={idx}
                        className="lcln-admin-slider-row"
                        draggable
                        data-drag-over={dragOverIdx === idx && dragIdx !== idx ? "true" : undefined}
                        onDragStart={() => {
                          setDragIdx(idx);
                          setDragOverIdx(idx);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverIdx(idx);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIdx !== null && dragIdx !== idx) {
                            updateSlides(reorderList(activeSlides, dragIdx, idx));
                            showToast("Đã đổi vị trí ảnh Slider");
                          }
                          setDragIdx(null);
                          setDragOverIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragIdx(null);
                          setDragOverIdx(null);
                        }}
                      >
                        <span className="lcln-admin-drag-handle" title="Kéo để đổi vị trí">⠿</span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={slide.src} alt="" />
                        <input
                          value={slide.src}
                          style={{ flex: 1, padding: "7px 10px", borderRadius: 6, border: "1px solid #dfd0ca" }}
                          onChange={(e) => {
                            const next = activeSlides.map((s, i) => (i === idx ? { ...s, src: e.target.value } : s));
                            updateSlides(next);
                          }}
                        />
                        <button
                          type="button"
                          className="lcln-admin-btn lcln-admin-btn--danger"
                          disabled={activeSlides.length <= 1}
                          onClick={() => updateSlides(activeSlides.filter((_, i) => i !== idx))}
                        >
                          Xoá
                        </button>
                      </div>
                    ))}
                    <label className="lcln-admin-field" style={{ marginTop: 10 }}>
                      Thêm ảnh mới vào Slider
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) {
                            void handleUploadImage(file, (url) => {
                              updateSlides([...activeSlides, { src: url, alt: `Slider ${activeSlides.length + 1}` }]);
                            });
                          }
                        }}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <p style={{ fontSize: 13, margin: "0 0 8px", color: "#51343b" }}>Nhấn ảnh để thêm vào Slider:</p>
                    <div className="lcln-admin-img-grid">
                      {allPickableImages.map((url) => (
                        <button
                          key={url}
                          type="button"
                          className="lcln-admin-img-pick"
                          onClick={() => {
                            updateSlides([...activeSlides, { src: url, alt: `Slider ${activeSlides.length + 1}` }]);
                            showToast("Đã thêm ảnh vào Slider");
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {/* LOVE STORY MODAL */}
            {modal.type === "story" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Câu Chuyện Tình Yêu</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <p style={{ fontSize: 12, margin: "0 0 10px", color: "#846c70" }}>
                  Kéo thả từng thẻ để đổi vị trí. Nhập tiêu đề, nội dung và ảnh cho mỗi khoảnh khắc.
                </p>
                {activeStory.map((item, idx) => (
                  <div
                    key={idx}
                    className="lcln-admin-card"
                    draggable
                    data-drag-over={dragOverIdx === idx && dragIdx !== idx ? "true" : undefined}
                    onDragStart={() => {
                      setDragIdx(idx);
                      setDragOverIdx(idx);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null && dragIdx !== idx) {
                        updateStory(reorderList(activeStory, dragIdx, idx));
                        showToast("Đã đổi vị trí khoảnh khắc");
                      }
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <span className="lcln-admin-drag-handle" title="Kéo để đổi vị trí">⠿</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.img} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }} />
                      <div style={{ flex: 1, display: "flex", flexWrap: "wrap", gap: 6 }}>
                        <label className="lcln-admin-btn" style={{ margin: 0 }}>
                          Tải ảnh
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            disabled={busy}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                void handleUploadImage(file, (url) => {
                                  updateStory(activeStory.map((s, i) => (i === idx ? { ...s, img: url } : s)));
                                });
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="lcln-admin-btn"
                          onClick={() => setStoryPickIdx((cur) => (cur === idx ? null : idx))}
                        >
                          Chọn từ Album
                        </button>
                        <button
                          type="button"
                          className="lcln-admin-btn lcln-admin-btn--danger"
                          disabled={activeStory.length <= 1}
                          onClick={() => updateStory(activeStory.filter((_, i) => i !== idx))}
                        >
                          Xoá
                        </button>
                      </div>
                    </div>
                    {storyPickIdx === idx && (
                      <div className="lcln-admin-img-grid" style={{ marginBottom: 10, maxHeight: 160 }}>
                        {allPickableImages.map((url) => (
                          <button
                            key={url}
                            type="button"
                            className="lcln-admin-img-pick"
                            onClick={() => {
                              updateStory(activeStory.map((s, i) => (i === idx ? { ...s, img: url } : s)));
                              setStoryPickIdx(null);
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" />
                          </button>
                        ))}
                      </div>
                    )}
                    <label className="lcln-admin-field">
                      Đường dẫn ảnh
                      <input
                        value={item.img}
                        onChange={(e) => updateStory(activeStory.map((s, i) => (i === idx ? { ...s, img: e.target.value } : s)))}
                      />
                    </label>
                    <label className="lcln-admin-field">
                      Tiêu đề
                      <input
                        value={item.title}
                        onChange={(e) => updateStory(activeStory.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)))}
                      />
                    </label>
                    <label className="lcln-admin-field" style={{ marginBottom: 0 }}>
                      Nội dung
                      <textarea
                        rows={2}
                        value={item.text}
                        onChange={(e) => updateStory(activeStory.map((s, i) => (i === idx ? { ...s, text: e.target.value } : s)))}
                      />
                    </label>
                  </div>
                ))}
                <div className="lcln-admin-btn-row">
                  <button
                    type="button"
                    className="lcln-admin-btn lcln-admin-btn--primary"
                    onClick={() =>
                      updateStory([
                        ...activeStory,
                        { title: "Khoảnh khắc mới", text: "Viết câu chuyện của hai bạn…", img: "/asset/img/mau1.webp" },
                      ])
                    }
                  >
                    + Thêm khoảnh khắc mới
                  </button>
                  <button type="button" className="lcln-admin-btn" onClick={() => setModal(null)}>
                    Xong
                  </button>
                </div>
              </>
            )}

            {/* DATE & TIME MODAL */}
            {modal.type === "datetime" && (() => {
              const [y = "2026", m = "12", d = "28"] = settings.date.split("-");
              const [hh = "10", mm = "00"] = settings.time.split(":");
              const setDatePart = (ny: string, nm: string, nd: string) => {
                const maxDays = new Date(Number(ny), Number(nm), 0).getDate();
                const clampedDay = String(Math.min(Number(nd), maxDays)).padStart(2, "0");
                const nextDate = `${ny}-${nm.padStart(2, "0")}-${clampedDay}`;
                delete edits.current.weekdayText;
                updateSettingsWithHistory((p) => ({ ...p, date: nextDate }));
                renderWeddingDate(nextDate, settings.time);
              };
              const setTimePart = (nh: string, nmin: string) => {
                const nextTime = `${nh.padStart(2, "0")}:${nmin.padStart(2, "0")}`;
                delete edits.current.timeText;
                updateSettingsWithHistory((p) => ({ ...p, time: nextTime }));
                renderWeddingDate(settings.date, nextTime);
              };
              return (
                <>
                  <div className="lcln-admin-modal__head">
                    <h3>Chỉnh sửa Ngày & Giờ (Lịch / Đếm ngược)</h3>
                    <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                  </div>
                  <div className="lcln-admin-grid-3">
                    <label className="lcln-admin-field">
                      Ngày
                      <select value={Number(d)} onChange={(e) => setDatePart(y, m, e.target.value)}>
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                    </label>
                    <label className="lcln-admin-field">
                      Tháng
                      <select value={Number(m)} onChange={(e) => setDatePart(y, e.target.value, d)}>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
                          <option key={month} value={month}>Tháng {month}</option>
                        ))}
                      </select>
                    </label>
                    <label className="lcln-admin-field">
                      Năm
                      <select value={Number(y)} onChange={(e) => setDatePart(e.target.value, m, d)}>
                        {Array.from({ length: 12 }, (_, i) => 2024 + i).map((year) => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="lcln-admin-grid-2">
                    <label className="lcln-admin-field">
                      Giờ
                      <select value={Number(hh)} onChange={(e) => setTimePart(e.target.value, mm)}>
                        {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                          <option key={h} value={h}>{String(h).padStart(2, "0")} giờ</option>
                        ))}
                      </select>
                    </label>
                    <label className="lcln-admin-field">
                      Phút
                      <select value={Number(mm)} onChange={(e) => setTimePart(hh, e.target.value)}>
                        {Array.from({ length: 60 }, (_, i) => i).map((min) => (
                          <option key={min} value={min}>{String(min).padStart(2, "0")} phút</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="lcln-admin-btn-row">
                    <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                      Áp dụng
                    </button>
                  </div>
                </>
              );
            })()}

            {/* MAP MODAL */}
            {modal.type === "map" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Bản đồ & Chỉ đường</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <label className="lcln-admin-field">
                  Link nút Chỉ Đường (Google Maps URL)
                  <input
                    type="url"
                    value={settings.map}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((p) => ({ ...p, map: val }));
                      const btn = document.querySelector<HTMLAnchorElement>(".section_five .wedding-btn-group a");
                      if (btn && val) btn.href = val;
                    }}
                    placeholder="https://www.google.com/maps?..."
                  />
                </label>
                <label className="lcln-admin-field">
                  Link nhúng hoặc mã &lt;iframe&gt;
                  <textarea
                    rows={3}
                    value={settings.embed}
                    onChange={(e) => {
                      const src = extractIframeSrc(e.target.value);
                      setSettings((p) => ({ ...p, embed: src }));
                      const fr = document.querySelector<HTMLIFrameElement>(".map_iframe");
                      if (fr && src) fr.src = src;
                    }}
                    placeholder='https://www.google.com/maps/embed?... hoặc dán cả thẻ <iframe src="..."></iframe>'
                  />
                </label>
                <div className="lcln-admin-btn-row">
                  <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                    Xong
                  </button>
                </div>
              </>
            )}

            {/* VIDEO MODAL */}
            {modal.type === "video" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Video</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <label className="lcln-admin-field">
                  Link video (YouTube, Vimeo, Google Drive, MP4 hoặc thẻ &lt;iframe&gt;)
                  <textarea
                    rows={3}
                    value={settings.videoUrl || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateSettingsWithHistory((p) => ({ ...p, videoUrl: val }));
                    }}
                    placeholder="https://www.youtube.com/watch?v=... hoặc https://.../video.mp4"
                  />
                </label>
                <div className="lcln-admin-btn-row">
                  <button
                    type="button"
                    className="lcln-admin-btn lcln-admin-btn--danger"
                    onClick={() => {
                      updateSettingsWithHistory((p) => ({ ...p, videoUrl: "" }));
                      showToast("Đã xoá video. Nhấn Lưu trong menu để xuất bản.");
                      setModal(null);
                    }}
                  >
                    Xoá video
                  </button>
                  <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                    Xong
                  </button>
                </div>
              </>
            )}

            {/* GIFT BOX MODAL */}
            {modal.type === "gift" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Hộp Quà Mừng</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                {(["groom", "bride"] as const).map((role) => {
                  const gift = (settings.gifts ?? defaultGiftSettings)[role];
                  return (
                    <div key={role} className="lcln-admin-card">
                      <h4>{role === "groom" ? "Chú rể" : "Cô dâu"}</h4>
                      <div className="lcln-admin-grid-2">
                        <label className="lcln-admin-field">
                          Chủ tài khoản
                          <input value={gift.owner} onChange={(e) => changeGift(role, "owner", e.target.value)} />
                        </label>
                        <label className="lcln-admin-field">
                          Ngân hàng
                          <input value={gift.bank} onChange={(e) => changeGift(role, "bank", e.target.value)} />
                        </label>
                        <label className="lcln-admin-field">
                          Số tài khoản (STK)
                          <input value={gift.account} onChange={(e) => changeGift(role, "account", e.target.value)} />
                        </label>
                        <label className="lcln-admin-field">
                          Đường dẫn ảnh QR
                          <input value={gift.qrUrl} onChange={(e) => changeGift(role, "qrUrl", e.target.value)} />
                        </label>
                      </div>
                      <label className="lcln-admin-field">
                        Tải ảnh QR mới
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={busy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void handleUploadImage(file, (url) => changeGift(role, "qrUrl", url));
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
                <div className="lcln-admin-btn-row">
                  <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                    Xong
                  </button>
                </div>
              </>
            )}

            {/* AUDIO MODAL */}
            {modal.type === "audio" && (
              <>
                <div className="lcln-admin-modal__head">
                  <h3>Chỉnh sửa Icon & Nhạc nền MP3</h3>
                  <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                </div>
                <label className="lcln-admin-field">
                  Đường dẫn Icon nhạc
                  <input
                    value={settings.audio?.iconUrl ?? defaultAudioSettings.iconUrl}
                    onChange={(e) => setSettings((p) => ({ ...p, audio: { ...(p.audio ?? {}), iconUrl: e.target.value } }))}
                  />
                </label>
                <label className="lcln-admin-field">
                  Tải Icon nhạc mới
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) {
                        void handleUploadImage(file, (url) => {
                          setSettings((p) => ({ ...p, audio: { ...(p.audio ?? {}), iconUrl: url } }));
                        });
                      }
                    }}
                  />
                </label>
                <label className="lcln-admin-field">
                  Đường dẫn nhạc MP3
                  <input
                    value={settings.audio?.audioUrl ?? defaultAudioSettings.audioUrl}
                    onChange={(e) => setSettings((p) => ({ ...p, audio: { ...(p.audio ?? {}), audioUrl: e.target.value } }))}
                  />
                </label>
                <label className="lcln-admin-field">
                  Tải file nhạc MP3 lên (tối đa 10 MB)
                  <input
                    type="file"
                    accept="audio/mpeg,.mp3"
                    disabled={busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void handleUploadAudio(file);
                    }}
                  />
                </label>
                <div className="lcln-admin-btn-row">
                  <button
                    type="button"
                    className="lcln-admin-btn"
                    onClick={() => {
                      const player = document.getElementById("my_audio") as HTMLAudioElement | null;
                      if (!player) return;
                      if (player.paused) void player.play().catch(() => {});
                      else player.pause();
                    }}
                  >
                    Nghe thử / Tạm dừng
                  </button>
                  <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                    Xong
                  </button>
                </div>
              </>
            )}

            {/* HEART WIDGET SHARE & CONTACT MODAL */}
            {modal.type === "widget" && (() => {
              const w = { ...defaultWidgetSettings, ...(settings.widget ?? {}) };
              const updateW = (field: keyof WidgetSettings, val: string) => {
                setSettings((p) => ({ ...p, widget: { ...(p.widget ?? defaultWidgetSettings), [field]: val } }));
              };
              return (
                <>
                  <div className="lcln-admin-modal__head">
                    <h3>Cấu hình Share & Liên hệ</h3>
                    <button type="button" className="lcln-admin-modal__close" onClick={() => setModal(null)}>×</button>
                  </div>
                  <div className="lcln-admin-card">
                    <h4>Chia sẻ (Share)</h4>
                    <label className="lcln-admin-field">
                      Link Share Messenger
                      <input value={w.messengerShare} onChange={(e) => updateW("messengerShare", e.target.value)} />
                    </label>
                    <label className="lcln-admin-field">
                      Link Share Facebook
                      <input value={w.facebookShare} onChange={(e) => updateW("facebookShare", e.target.value)} />
                    </label>
                    <label className="lcln-admin-field">
                      Link Sao chép (để trống sẽ lấy link trang hiện tại)
                      <input value={w.copyLink} onChange={(e) => updateW("copyLink", e.target.value)} placeholder="https://..." />
                    </label>
                  </div>
                  <div className="lcln-admin-card">
                    <h4>Liên hệ</h4>
                    <label className="lcln-admin-field">
                      Số điện thoại gọi điện
                      <input value={w.phone} onChange={(e) => updateW("phone", e.target.value)} />
                    </label>
                    <label className="lcln-admin-field">
                      Link nhắn tin Messenger
                      <input value={w.messengerContact} onChange={(e) => updateW("messengerContact", e.target.value)} />
                    </label>
                  </div>
                  <div className="lcln-admin-btn-row">
                    <button type="button" className="lcln-admin-btn lcln-admin-btn--primary" onClick={() => setModal(null)}>
                      Xong
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}

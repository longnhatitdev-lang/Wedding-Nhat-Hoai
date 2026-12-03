export const editableImageSelectors = {
  bannerBg: ".content_one .img_benner",
  bannerHi: ".content_one .img_benner-hi",
  avatarFrame: ".content_one .img_khung",
  avatarMain: ".content_one .img_avt",
  groomAvatar: ".content_dau-re .content_item:first-child .avt",
  brideAvatar: ".content_dau-re .content_item:last-child .avt",
  centerHiIcon: ".content_dau-re .icon_hi img",
  gallery1: ".section_three .gallery-grid__item:nth-child(1) img",
  gallery2: ".section_three .gallery-grid__item:nth-child(2) img",
  gallery3: ".section_three .gallery-grid__item:nth-child(3) img",
} as const;

export type WeddingImageKey = keyof typeof editableImageSelectors;
export type WeddingImages = Partial<Record<WeddingImageKey, string>>;
export type SliderImageItem = { src: string; alt?: string };
export type StoryItem = { title: string; text: string; img: string };
export type ElementPosition = { x: number; y: number };
export type ElementPositions = Record<string, ElementPosition>;
export type AudioSettings = { iconUrl?: string; audioUrl?: string };
export type WidgetSettings = {
  phone?: string;
  messengerContact?: string;
  facebookShare?: string;
  messengerShare?: string;
  copyLink?: string;
};

export const defaultAudioSettings: Required<AudioSettings> = {
  iconUrl: "/asset/icon/audio.png",
  audioUrl: "/asset/audio/le-duong.mp3",
};

export const defaultWidgetSettings: Required<WidgetSettings> = {
  phone: "0900000000",
  messengerContact: "https://m.me/your_profile",
  facebookShare: "https://www.facebook.com/sharer/sharer.php",
  messengerShare: "fb-messenger://share",
  copyLink: "",
};

export function applyCustomImages(images: WeddingImages = {}) {
  for (const [key, selector] of Object.entries(editableImageSelectors)) {
    const img = document.querySelector<HTMLImageElement>(selector);
    const src = images[key as WeddingImageKey];
    if (img && src) {
      img.src = src;
    }
  }
}

export function applySliderImages(slides?: SliderImageItem[]) {
  if (!slides || slides.length === 0) return;
  const stage = document.getElementById("stage");
  if (!stage) return;
  stage.innerHTML = "";
  slides.forEach((slide, index) => {
    const el = document.createElement("div");
    el.className = "slide";
    el.dataset.index = String(index);
    const img = document.createElement("img");
    img.src = slide.src;
    img.alt = slide.alt || `Slider ${index + 1}`;
    img.decoding = "async";
    el.appendChild(img);
    stage.appendChild(el);
  });
  window.dispatchEvent(new CustomEvent("lcln-slider-updated", { detail: slides }));
}

export function applyStoryItems(story?: StoryItem[]) {
  if (!story || story.length === 0) return;
  const node = document.getElementById("lcln-story-data");
  if (node) node.textContent = JSON.stringify(story);
  window.dispatchEvent(new CustomEvent("lcln-story-updated", { detail: story }));
}

export function applyElementPositions(positions: ElementPositions = {}) {
  for (const [key, pos] of Object.entries(positions)) {
    const el = document.querySelector<HTMLElement>(`[data-drag-key="${CSS.escape(key)}"]`);
    if (!el || !pos) continue;
    el.style.translate = `${pos.x}px ${pos.y}px`;
  }
}

export function applyAudioSettings(audio?: AudioSettings) {
  const icon = document.getElementById("audio_icon") as HTMLImageElement | null;
  const player = document.getElementById("my_audio") as HTMLAudioElement | null;
  if (icon) icon.src = audio?.iconUrl || defaultAudioSettings.iconUrl;
  if (player) {
    const nextSrc = audio?.audioUrl || defaultAudioSettings.audioUrl;
    if (player.getAttribute("src") !== nextSrc) {
      const wasPlaying = !player.paused;
      player.src = nextSrc;
      if (wasPlaying) void player.play().catch(() => {});
    }
  }
}

export function applyWidgetSettings(widget?: WidgetSettings) {
  const cfg = { ...defaultWidgetSettings, ...widget };
  const phoneEl = document.querySelector<HTMLAnchorElement>('[data-widget-item="phone-groom"]');
  const msgEl = document.querySelector<HTMLAnchorElement>('[data-widget-item="msg-groom"]');
  const fbEl = document.querySelector<HTMLAnchorElement>('[data-widget-item="facebook"]');
  const msgerShareEl = document.querySelector<HTMLAnchorElement>('[data-widget-item="messenger"]');
  const copyEl = document.querySelector<HTMLElement>('[data-widget-item="copy-link"]');
  if (phoneEl) phoneEl.href = `tel:${cfg.phone.replace(/\s+/g, "")}`;
  if (msgEl) msgEl.href = cfg.messengerContact || defaultWidgetSettings.messengerContact;
  if (fbEl) fbEl.href = cfg.facebookShare || defaultWidgetSettings.facebookShare;
  if (msgerShareEl) msgerShareEl.href = cfg.messengerShare || defaultWidgetSettings.messengerShare;
  if (copyEl) copyEl.dataset.copyUrl = cfg.copyLink || "";
}

export function resolveVideoEmbed(rawInput: string): { kind: "iframe" | "video"; src: string } | null {
  let raw = rawInput.trim();
  if (!raw) return null;
  if (raw.startsWith("<")) {
    const match = /src=["']([^"']+)["']/i.exec(raw);
    if (match) raw = match[1].trim();
  }
  if (!raw) return null;

  // YouTube watch / share / shorts / embed
  const ytMatch =
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i.exec(raw);
  if (ytMatch) {
    return { kind: "iframe", src: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }

  // Vimeo
  const vimeoMatch = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(raw);
  if (vimeoMatch) {
    return { kind: "iframe", src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  // Google Drive
  const driveMatch = /drive\.google\.com\/file\/d\/([^/]+)/i.exec(raw);
  if (driveMatch) {
    return { kind: "iframe", src: `https://drive.google.com/file/d/${driveMatch[1]}/preview` };
  }

  // Direct video files
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(raw) || raw.startsWith("/asset/") || raw.startsWith("/api/")) {
    return { kind: "video", src: raw };
  }

  // Other https embed URL
  if (/^https?:\/\//i.test(raw)) {
    return { kind: "iframe", src: raw };
  }
  return null;
}

export function applyVenueVideo(videoUrl?: string) {
  const container = document.getElementById("lcln-venue-video");
  if (!container) return;
  const resolved = videoUrl ? resolveVideoEmbed(videoUrl) : null;
  container.innerHTML = "";
  if (!resolved) {
    container.dataset.empty = "true";
    const placeholder = document.createElement("div");
    placeholder.className = "content_video__empty";
    placeholder.textContent = "🎬 Chưa có video — Nhấn để thêm link video";
    container.appendChild(placeholder);
    return;
  }
  delete container.dataset.empty;
  if (resolved.kind === "video") {
    const video = document.createElement("video");
    video.src = resolved.src;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    container.appendChild(video);
  } else {
    const iframe = document.createElement("iframe");
    iframe.src = resolved.src;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.loading = "lazy";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    container.appendChild(iframe);
  }
}

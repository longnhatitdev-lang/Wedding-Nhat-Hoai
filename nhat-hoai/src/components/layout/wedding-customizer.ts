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

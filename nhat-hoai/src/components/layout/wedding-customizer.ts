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
export type WeddingSectionSource =
  | "header"
  | "opening"
  | "invitation"
  | "families"
  | "details"
  | "venue"
  | "wall"
  | "gallery"
  | "gift"
  | "story";
type CustomBlockPlacement = {
  id: string;
  sectionId: WeddingSectionSource;
  afterKey: string;
  saveScope: "current" | "both";
};
export type CustomWeddingBlock =
  | (CustomBlockPlacement & { type: "heading"; text: string })
  | (CustomBlockPlacement & { type: "text"; text: string })
  | (CustomBlockPlacement & { type: "image"; src: string; alt?: string })
  | (CustomBlockPlacement & { type: "slider"; images: SliderImageItem[] })
  | (CustomBlockPlacement & { type: "section"; title: string; text: string });
export const weddingSectionSources: WeddingSectionSource[] = [
  "header",
  "opening",
  "invitation",
  "families",
  "details",
  "venue",
  "wall",
  "gallery",
  "gift",
  "story",
];
export const DEFAULT_PAGE_SECTION_ORDER: WeddingSectionSource[] = [
  "invitation",
  "families",
  "details",
  "venue",
  "wall",
  "gallery",
  "gift",
  "story",
];
export const builderFunctionSelectors: Record<string, string> = {
  calendar: ".calendar-card",
  countdown: ".countdown-card",
  map: ".content_map",
  mapButtons: ".section_five .wedding-btn-group",
  venueVideo: ".content_video",
  slider: "#weddingSlider",
  gift: ".gift-sec",
  audio: "#audio_play",
  widget: "#js-wedding-widget",
  loveStory: ".lcln-ls-section",
  wall: ".wedding-wall",
};
export type ElementPosition = { x: number; y: number };
export type ElementPositions = Record<string, ElementPosition>;
export type ImagePosition = { x: number; y: number };
export type ImagePositions = Partial<Record<WeddingImageKey, ImagePosition>>;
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

export function applySectionOrder(order: WeddingSectionSource[] = DEFAULT_PAGE_SECTION_ORDER) {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return;
  const sections = new Map(
    Array.from(main.querySelectorAll<HTMLElement>(":scope > section[data-section-id]"))
      .map((section) => [section.dataset.sectionId!, section]),
  );
  const footer = main.querySelector<HTMLElement>(":scope > footer");
  order.forEach((sectionId) => {
    const section = sections.get(sectionId);
    if (section) main.insertBefore(section, footer);
  });
}

export function applyCustomImages(images: WeddingImages = {}) {
  for (const [key, selector] of Object.entries(editableImageSelectors)) {
    const img = document.querySelector<HTMLImageElement>(selector);
    const src = images[key as WeddingImageKey];
    if (img && src) {
      img.src = src;
    }
  }
}

export function applyImagePositions(positions: ImagePositions = {}) {
  for (const [key, selector] of Object.entries(editableImageSelectors)) {
    const img = document.querySelector<HTMLImageElement>(selector);
    if (!img) continue;
    const position = positions[key as WeddingImageKey];
    if (!position) {
      img.style.removeProperty("object-position");
      img.style.removeProperty("object-fit");
      continue;
    }
    const x = Number.isFinite(position.x) ? Math.min(100, Math.max(0, position.x)) : 50;
    const y = Number.isFinite(position.y) ? Math.min(100, Math.max(0, position.y)) : 50;
    img.style.objectFit = "cover";
    img.style.objectPosition = `${x}% ${y}%`;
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

export function applyCustomBlocks(blocks: CustomWeddingBlock[] = [], textSelectors: Record<string, string> = {}) {
  document.querySelectorAll<HTMLElement>("main > [data-section-id]").forEach((section) => {
    const sectionId = section.dataset.sectionId;
    if (sectionId) {
      section.dataset.builderAnchor = `section:${sectionId}`;
      section.dataset.builderSection = sectionId;
    }
  });
  const allTextSelectors = {
    ...textSelectors,
    address: ".section_five .address",
    lunar: ".date-top > p:last-child",
  };
  Object.entries(allTextSelectors).forEach(([key, selector]) => {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) return;
    element.dataset.builderAnchor = `text:${key}`;
    element.dataset.builderSection = element.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId || "";
  });
  Object.entries(editableImageSelectors).forEach(([key, selector]) => {
    const image = document.querySelector<HTMLImageElement>(selector);
    const anchor = image?.closest<HTMLElement>(".gallery-grid__item") ?? image;
    if (!anchor) return;
    anchor.dataset.builderAnchor = `image:${key}`;
    anchor.dataset.builderSection = anchor.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId || "";
  });
  Object.entries(builderFunctionSelectors).forEach(([key, selector]) => {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) return;
    element.dataset.builderAnchor = `element:${key}`;
    element.dataset.builderSection = element.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId || "";
  });

  document.querySelectorAll<HTMLElement>("[data-custom-builder-block='true']").forEach((block) => block.remove());
  const cursors = new Map<string, HTMLElement>();

  blocks.forEach((block) => {
    const target = document.querySelector<HTMLElement>(
      `[data-builder-anchor="${CSS.escape(block.afterKey)}"]`,
    );
    const anchor = target ?? document.querySelector<HTMLElement>(
      `[data-section-id="${CSS.escape(block.sectionId)}"]`,
    );
    if (!anchor) return;

    const placementAnchor = block.afterKey.startsWith("image:")
      ? anchor.closest<HTMLElement>(".gallery-grid") ?? anchor
      : anchor;
    const cursor = cursors.get(block.afterKey) ?? placementAnchor;
    const element = createCustomBlockElement(block);
    if (
      (block.afterKey.startsWith("section:") || !target || anchor.classList.contains("lcln-builder-section")) &&
      cursor === placementAnchor
    ) {
      anchor.appendChild(element);
    } else {
      cursor.insertAdjacentElement("afterend", element);
    }
    cursors.set(block.afterKey, element);
  });
}

function createCustomBlockElement(block: CustomWeddingBlock): HTMLElement {
  let element: HTMLElement;

  if (block.type === "heading") {
    element = document.createElement("h2");
    element.className = "title-big lcln-builder-block lcln-builder-heading";
    const span = document.createElement("span");
    span.textContent = block.text;
    element.appendChild(span);
  } else if (block.type === "text") {
    element = document.createElement("p");
    element.className = "lcln-builder-block lcln-builder-text";
    element.textContent = block.text;
  } else if (block.type === "image") {
    element = createBuilderImageGroup([block]);
    element.classList.add("lcln-builder-block");
  } else if (block.type === "slider") {
    const slider = document.createElement("div");
    slider.className = "lcln-builder-block lcln-builder-slider";
    const track = document.createElement("div");
    track.className = "gallery-grid lcln-builder-slider__track";
    track.dataset.lightbox = "";
    block.images.forEach((image, index) => track.appendChild(createBuilderImage(image, index)));
    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "lcln-builder-slider__arrow";
    previous.setAttribute("aria-label", "Cuộn ảnh sang trái");
    previous.textContent = "‹";
    previous.addEventListener("click", () => {
      track.scrollBy({ left: -Math.max(240, track.clientWidth * 0.8), behavior: "smooth" });
    });
    const next = document.createElement("button");
    next.type = "button";
    next.className = "lcln-builder-slider__arrow";
    next.setAttribute("aria-label", "Cuộn ảnh sang phải");
    next.textContent = "›";
    next.addEventListener("click", () => {
      track.scrollBy({ left: Math.max(240, track.clientWidth * 0.8), behavior: "smooth" });
    });
    slider.append(previous, track, next);
    element = slider;
  } else {
    const section = document.createElement("div");
    section.className = "lcln-builder-block lcln-builder-section";
    const heading = document.createElement("h2");
    heading.className = "title-big";
    heading.textContent = block.title;
    const text = document.createElement("p");
    text.className = "lcln-builder-text";
    text.textContent = block.text;
    section.append(heading, text);
    element = section;
  }

  element.dataset.customBuilderBlock = "true";
  element.dataset.customBlockId = block.id;
  element.dataset.builderAnchor = `block:${block.id}`;
  element.dataset.builderSection = block.sectionId;
  element.dataset.dragKey = `custom:${block.id}`;
  return element;
}

function createBuilderImageGroup(images: Array<{ src: string; alt?: string }>): HTMLElement {
  const group = document.createElement("div");
  group.className = "gallery-grid lcln-builder-image";
  group.dataset.lightbox = "";
  images.forEach((image, index) => group.appendChild(createBuilderImage(image, index)));
  return group;
}

function createBuilderImage(image: { src: string; alt?: string }, index: number): HTMLElement {
  const item = document.createElement("div");
  item.className = "gallery-grid__item";
  const img = document.createElement("img");
  img.className = "gallery-grid__image";
  img.src = image.src;
  img.alt = image.alt || `Ảnh ${index + 1}`;
  img.loading = "lazy";
  img.decoding = "async";
  item.appendChild(img);
  return item;
}

export function applyElementPositions(positions: ElementPositions = {}) {
  for (const [key, pos] of Object.entries(positions)) {
    if (key.startsWith("img:")) continue;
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

let videoCleanup: (() => void) | null = null;

function emitVideoState(playing: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("lcln-video-state", { detail: { playing } }));
}

export function resolveVideoEmbed(rawInput: string): { kind: "iframe" | "video"; provider?: "youtube" | "vimeo" | "other"; src: string } | null {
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
    const originParam = typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
    return {
      kind: "iframe",
      provider: "youtube",
      src: `https://www.youtube.com/embed/${ytMatch[1]}?enablejsapi=1&playsinline=1&rel=0${originParam}`,
    };
  }

  // Vimeo
  const vimeoMatch = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(raw);
  if (vimeoMatch) {
    return {
      kind: "iframe",
      provider: "vimeo",
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}?api=1&playsinline=1`,
    };
  }

  // Google Drive
  const driveMatch = /drive\.google\.com\/file\/d\/([^/]+)/i.exec(raw);
  if (driveMatch) {
    return { kind: "iframe", provider: "other", src: `https://drive.google.com/file/d/${driveMatch[1]}/preview` };
  }

  // Direct video files
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(raw) || raw.startsWith("/asset/") || raw.startsWith("/api/")) {
    return { kind: "video", src: raw };
  }

  // Other https embed URL
  if (/^https?:\/\//i.test(raw)) {
    return { kind: "iframe", provider: "other", src: raw };
  }
  return null;
}

export function applyVenueVideo(videoUrl?: string) {
  const container = document.getElementById("lcln-venue-video");
  if (!container) return;
  if (videoCleanup) {
    videoCleanup();
    videoCleanup = null;
  }
  emitVideoState(false);
  container.classList.remove("is-interactive");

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
    video.style.touchAction = "pan-y";
    const onPlay = () => emitVideoState(true);
    const onStop = () => emitVideoState(false);
    video.addEventListener("play", onPlay);
    video.addEventListener("playing", onPlay);
    video.addEventListener("pause", onStop);
    video.addEventListener("ended", onStop);
    videoCleanup = () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("playing", onPlay);
      video.removeEventListener("pause", onStop);
      video.removeEventListener("ended", onStop);
    };
    container.appendChild(video);
  } else {
    const iframe = document.createElement("iframe");
    iframe.src = resolved.src;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.loading = "lazy";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    if (resolved.provider) iframe.dataset.videoProvider = resolved.provider;
    container.appendChild(iframe);

    const shield = document.createElement("div");
    shield.className = "lcln-embed-shield";
    shield.dataset.shield = "video";
    shield.setAttribute("aria-label", "Chạm để phát hoặc tương tác video");
    const hint = document.createElement("span");
    hint.className = "lcln-embed-shield__hint";
    hint.textContent = "Chạm để xem video";
    shield.appendChild(hint);
    container.appendChild(shield);

    const playerId = "lcln-yt-player";
    let ytAck = false;
    let ytInterval: number | null = null;

    const sendYtHandshake = () => {
      if (ytAck || !iframe.contentWindow) return;
      try {
        iframe.contentWindow.postMessage(
          JSON.stringify({ event: "listening", id: playerId, channel: "widget" }),
          "*",
        );
      } catch { /* ignore */ }
    };

    const onLoad = () => {
      if (resolved.provider === "youtube") {
        sendYtHandshake();
        ytInterval = window.setInterval(sendYtHandshake, 600);
        window.setTimeout(() => {
          if (ytInterval !== null) {
            window.clearInterval(ytInterval);
            ytInterval = null;
          }
        }, 6000);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      let data: unknown = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || typeof data !== "object") return;
      const msg = data as Record<string, unknown>;

      if (resolved.provider === "youtube") {
        ytAck = true;
        if (ytInterval !== null) {
          window.clearInterval(ytInterval);
          ytInterval = null;
        }
        let state: number | null = null;
        if (msg.event === "infoDelivery" && msg.info && typeof msg.info === "object") {
          const ps = (msg.info as Record<string, unknown>).playerState;
          if (typeof ps === "number") state = ps;
        } else if (msg.event === "onStateChange" && typeof msg.info === "number") {
          state = msg.info;
        }
        if (state === 1) {
          emitVideoState(true);
        } else if (state === 0 || state === 2) {
          emitVideoState(false);
        }
      } else if (resolved.provider === "vimeo") {
        if (msg.event === "ready") {
          try {
            iframe.contentWindow?.postMessage(JSON.stringify({ method: "addEventListener", value: "play" }), "*");
            iframe.contentWindow?.postMessage(JSON.stringify({ method: "addEventListener", value: "pause" }), "*");
            iframe.contentWindow?.postMessage(JSON.stringify({ method: "addEventListener", value: "finish" }), "*");
          } catch { /* ignore */ }
        } else if (msg.event === "play") {
          emitVideoState(true);
        } else if (msg.event === "pause" || msg.event === "finish") {
          emitVideoState(false);
        }
      }
    };

    iframe.addEventListener("load", onLoad);
    window.addEventListener("message", onMessage);
    videoCleanup = () => {
      iframe.removeEventListener("load", onLoad);
      window.removeEventListener("message", onMessage);
      if (ytInterval !== null) {
        window.clearInterval(ytInterval);
        ytInterval = null;
      }
    };
  }
}

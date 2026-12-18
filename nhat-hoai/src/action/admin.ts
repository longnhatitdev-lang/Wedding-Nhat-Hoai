"use server";

import { db } from "@/lib/db";
import { weddingAlbumFiles, weddingSettings } from "@/lib/db/schema/wedding";
import { v2 as cloudinary } from "cloudinary";
import { isR2Configured, putR2Object } from "@/lib/r2";
import { requireAdmin } from "@/lib/admin/session";
import { getAlbum, getSideSettings, type AlbumImage, type Side, type SideSettings } from "@/lib/admin/settings";
import { editableTextSelectors, type WeddingTexts, type WeddingTextStyles } from "@/components/layout/editable-text";
import type { GiftSettings } from "@/components/layout/gift-settings";
import { DEFAULT_PAGE_SECTION_ORDER, builderFunctionSelectors, editableImageSelectors, weddingSectionSources, type AudioSettings, type CustomWeddingBlock, type ElementPositions, type ImagePositions, type SliderImageItem, type StoryItem, type WeddingImageKey, type WeddingImages, type WeddingSectionSource, type WidgetSettings } from "@/components/layout/wedding-customizer";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { DEFAULT_CALENDAR_IMAGE } from "@/components/layout/wedding-calendar";

export async function getPublicWeddingSettings() {
  const [trai, gai, album] = await Promise.all([getSideSettings("trai"), getSideSettings("gai"), getAlbum()]);
  return { trai, gai, album };
}

async function save(key: string, value: unknown) {
  await db.insert(weddingSettings).values({ key, value }).onConflictDoUpdate({ target: weddingSettings.key, set: { value, updatedAt: new Date() } });
}
const validUrl = (value: string) => { if (!value) return true; try { return new URL(value).protocol === "https:"; } catch { return false; } };
const validCustomBlockImage = (src: string) =>
  (src.startsWith("/asset/") && !src.includes("..")) ||
  (src.startsWith("/uploads/") && !src.includes("..")) ||
  /^\/api\/album-file\/[0-9a-f-]{36}$/i.test(src) ||
  (src.startsWith("https://") && validUrl(src));

function sanitizeCustomBlocks(input: unknown): CustomWeddingBlock[] {
  if (!Array.isArray(input) || input.length > 100) throw new Error("Danh sách thành phần mới không hợp lệ.");
  const seenIds = new Set<string>();
  const textKeys = new Set([...Object.keys(editableTextSelectors), "address", "lunar"]);
  const imageKeys = new Set(Object.keys(editableImageSelectors));

  return input.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Thành phần mới không hợp lệ.");
    const block = item as Record<string, unknown>;
    const { id, type, sectionId, afterKey, saveScope } = block;
    if (
      typeof id !== "string" ||
      !/^block-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
      seenIds.has(id) ||
      typeof sectionId !== "string" ||
      !weddingSectionSources.includes(sectionId as WeddingSectionSource) ||
      typeof afterKey !== "string" ||
      (saveScope !== "current" && saveScope !== "both")
    ) {
      throw new Error("Thông tin thành phần mới không hợp lệ.");
    }
    seenIds.add(id);

    const isValidAnchor =
      afterKey === `section:${sectionId}` ||
      (afterKey.startsWith("text:") && textKeys.has(afterKey.slice(5))) ||
      (afterKey.startsWith("image:") && imageKeys.has(afterKey.slice(6))) ||
      (afterKey.startsWith("element:") && Object.hasOwn(builderFunctionSelectors, afterKey.slice(8))) ||
      (afterKey.startsWith("block:") && /^block-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(afterKey.slice(6)));
    if (!isValidAnchor) throw new Error("Vị trí chèn thành phần không hợp lệ.");

    if (type === "heading" || type === "text") {
      if (typeof block.text !== "string" || !block.text.trim() || block.text.length > 3000) throw new Error("Nội dung thành phần không hợp lệ.");
      return { id, type, sectionId: sectionId as WeddingSectionSource, afterKey, saveScope, text: block.text.trim() };
    }

    if (type === "section") {
      if (
        typeof block.title !== "string" || !block.title.trim() || block.title.length > 120 ||
        typeof block.text !== "string" || block.text.length > 3000
      ) {
        throw new Error("Nội dung section mới không hợp lệ.");
      }
      return { id, type, sectionId: sectionId as WeddingSectionSource, afterKey, saveScope, title: block.title.trim(), text: block.text.trim() };
    }

    if (type === "image") {
      if (
        typeof block.src !== "string" || block.src.length > 2000 || !validCustomBlockImage(block.src) ||
        (block.alt !== undefined && (typeof block.alt !== "string" || block.alt.length > 200))
      ) {
        throw new Error("Ảnh thành phần không hợp lệ.");
      }
      return {
        id, type, sectionId: sectionId as WeddingSectionSource, afterKey, saveScope,
        src: block.src, ...(typeof block.alt === "string" ? { alt: block.alt.trim() } : {}),
      };
    }

    if (type === "slider") {
      if (!Array.isArray(block.images) || block.images.length < 1 || block.images.length > 30) {
        throw new Error("Slider cần có từ 1 đến 30 ảnh.");
      }
      const images = block.images.map((image) => {
        if (!image || typeof image !== "object" || Array.isArray(image)) throw new Error("Ảnh slider không hợp lệ.");
        const { src, alt } = image as Record<string, unknown>;
        if (
          typeof src !== "string" || src.length > 2000 || !validCustomBlockImage(src) ||
          (alt !== undefined && (typeof alt !== "string" || alt.length > 200))
        ) {
          throw new Error("Ảnh slider không hợp lệ.");
        }
        return { src, ...(typeof alt === "string" ? { alt: alt.trim() } : {}) };
      });
      return { id, type, sectionId: sectionId as WeddingSectionSource, afterKey, saveScope, images };
    }

    throw new Error("Loại thành phần không được hỗ trợ.");
  });
}

function sanitizeSectionOrder(input: unknown): WeddingSectionSource[] {
  if (!Array.isArray(input) || input.length !== DEFAULT_PAGE_SECTION_ORDER.length) {
    throw new Error("Thứ tự section không hợp lệ.");
  }
  const order = input as unknown[];
  if (
    order.some((section) => typeof section !== "string" || !DEFAULT_PAGE_SECTION_ORDER.includes(section as WeddingSectionSource)) ||
    new Set(order).size !== DEFAULT_PAGE_SECTION_ORDER.length
  ) {
    throw new Error("Thứ tự section không hợp lệ.");
  }
  return order as WeddingSectionSource[];
}

export async function saveSide(side: Side, data: SideSettings) {
  await requireAdmin();
  if (side !== "trai" && side !== "gai") throw new Error("Phía gia đình không hợp lệ.");
  const fields = ["date", "time", "address", "map", "embed", "lunar"] as const;
  if (!data || fields.some((field) => typeof data[field] !== "string" || data[field].length > 2000)) throw new Error("Thông tin không hợp lệ.");
  const value: SideSettings = {
    date: data.date.trim(), time: data.time.trim(), address: data.address.trim(),
    map: data.map.trim(), embed: data.embed.trim(), lunar: data.lunar.trim(),
  };
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(value.date) ? new Date(`${value.date}T00:00:00Z`) : new Date(NaN);
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time) || !value.address || !validUrl(value.map) || !validUrl(value.embed)) throw new Error("Vui lòng kiểm tra ngày, giờ, địa chỉ và đường dẫn HTTPS.");
  const existing = await getSideSettings(side);
  const calendarImage = data.calendarImage ?? existing.calendarImage ?? DEFAULT_CALENDAR_IMAGE;
  if (
    typeof calendarImage !== "string" ||
    calendarImage.length > 2000 ||
    (calendarImage !== "" && !validCustomBlockImage(calendarImage))
  ) {
    throw new Error("Ảnh đánh dấu ngày cưới không hợp lệ.");
  }
  value.calendarImage = calendarImage;
  if (data.texts !== undefined) {
    if (!data.texts || typeof data.texts !== "object" || Array.isArray(data.texts)) throw new Error("Nội dung không hợp lệ.");
    const entries = Object.entries(data.texts);
    if (entries.some(([key, text]) => !Object.hasOwn(editableTextSelectors, key) || typeof text !== "string" || text.length > 2000)) throw new Error("Nội dung không hợp lệ.");
    value.texts = Object.fromEntries(entries) as WeddingTexts;
  } else {
    value.texts = existing.texts;
  }
  if (data.gifts !== undefined) {
    const gifts = data.gifts;
    if (!gifts || typeof gifts !== "object") throw new Error("Thông tin mừng cưới không hợp lệ.");
    const clean = {} as GiftSettings;
    for (const role of ["groom", "bride"] as const) {
      const gift = gifts[role];
      if (!gift || [gift.owner, gift.bank, gift.account, gift.qrUrl].some((field) => typeof field !== "string" || field.length > 2000)) throw new Error("Thông tin mừng cưới không hợp lệ.");
      const { owner, bank, account, qrUrl } = gift;
      const qr = qrUrl.trim();
      if (!owner.trim() || !bank.trim() || !account.trim() || !(qr.startsWith("/asset/") || /^\/api\/album-file\/[0-9a-f-]{36}$/i.test(qr) || (qr.startsWith("https://") && validUrl(qr)))) throw new Error("Vui lòng kiểm tra thông tin và mã QR.");
      clean[role] = { owner: owner.trim(), bank: bank.trim(), account: account.trim(), qrUrl: qr };
    }
    value.gifts = clean;
  } else {
    value.gifts = existing.gifts;
  }
  value.textStyles = data.textStyles && typeof data.textStyles === "object" && !Array.isArray(data.textStyles) ? data.textStyles as WeddingTextStyles : existing.textStyles;
  value.images = data.images && typeof data.images === "object" && !Array.isArray(data.images) ? data.images as WeddingImages : existing.images;
  if (data.imagePositions !== undefined) {
    if (!data.imagePositions || typeof data.imagePositions !== "object" || Array.isArray(data.imagePositions)) {
      throw new Error("Vị trí căn ảnh không hợp lệ.");
    }
    const clean: ImagePositions = {};
    for (const [key, position] of Object.entries(data.imagePositions)) {
      const point = position as { x?: unknown; y?: unknown } | null;
      if (
        !Object.hasOwn(editableImageSelectors, key) ||
        !point ||
        typeof point.x !== "number" ||
        !Number.isFinite(point.x) ||
        typeof point.y !== "number" ||
        !Number.isFinite(point.y)
      ) {
        throw new Error("Vị trí căn ảnh không hợp lệ.");
      }
      clean[key as WeddingImageKey] = {
        x: Math.min(100, Math.max(0, point.x)),
        y: Math.min(100, Math.max(0, point.y)),
      };
    }
    value.imagePositions = clean;
  } else {
    value.imagePositions = existing.imagePositions;
  }
  value.sliderImages = Array.isArray(data.sliderImages) ? data.sliderImages.slice(0, 50) as SliderImageItem[] : existing.sliderImages;
  value.story = Array.isArray(data.story) ? data.story.slice(0, 50) as StoryItem[] : existing.story;
  value.sectionOrder = data.sectionOrder === undefined ? existing.sectionOrder : sanitizeSectionOrder(data.sectionOrder);
  value.customBlocks = data.customBlocks === undefined ? existing.customBlocks : sanitizeCustomBlocks(data.customBlocks);
  value.videoUrl = typeof data.videoUrl === "string" ? data.videoUrl.trim().slice(0, 2000) : existing.videoUrl;
  value.elementPositions = data.elementPositions && typeof data.elementPositions === "object" && !Array.isArray(data.elementPositions) ? data.elementPositions as ElementPositions : existing.elementPositions;
  value.audio = data.audio && typeof data.audio === "object" ? data.audio as AudioSettings : existing.audio;
  value.widget = data.widget && typeof data.widget === "object" ? data.widget as WidgetSettings : existing.widget;

  await save(`side:${side}`, value);
  revalidatePath("/"); revalidatePath("/nha-gai");
  return { success: true };
}
export async function saveAlbum(images: AlbumImage[]) {
  await requireAdmin();
  if (!Array.isArray(images) || images.length > 200) throw new Error("Danh sách ảnh không hợp lệ.");
  const clean: AlbumImage[] = images.map((image) => ({
    url: typeof image?.url === "string" ? image.url.trim() : "",
    caption: typeof image?.caption === "string" ? image.caption.trim() : "",
    ...(typeof image?.width === "number" && Number.isFinite(image.width) && image.width >= 60 && image.width <= 1200 ? { width: Math.round(image.width) } : {}),
    ...(typeof image?.height === "number" && Number.isFinite(image.height) && image.height >= 60 && image.height <= 1600 ? { height: Math.round(image.height) } : {}),
  }));
  if (clean.some(({ url, caption }) => url.length > 2000 || caption.length > 180 || !(url.startsWith("/asset/") || url.startsWith("/uploads/") || /^\/api\/album-file\/[0-9a-f-]{36}$/.test(url) || (url.startsWith("https://") && validUrl(url))))) throw new Error("Đường dẫn ảnh không hợp lệ.");
  await save("album", clean);
  revalidatePath("/album");
  return { success: true };
}

export async function uploadAlbumImage(file: File): Promise<{ url: string; error?: never } | { error: string; url?: never }> {
  await requireAdmin();
  if (!file || typeof file.arrayBuffer !== "function" || file.size < 12 || file.size > 4 * 1024 * 1024) throw new Error("Chọn ảnh không quá 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp = bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  const mimeType = jpeg ? "image/jpeg" : png ? "image/png" : webp ? "image/webp" : "";
  if (!mimeType) throw new Error("Chỉ hỗ trợ ảnh JPEG, PNG và WebP.");
  if (isR2Configured()) {
    try {
      const ext = mimeType === "image/jpeg" ? "jpg" : mimeType === "image/png" ? "png" : "webp";
      return { url: await putR2Object(`album/${crypto.randomUUID()}.${ext}`, bytes, mimeType) };
    } catch {
      return { error: "Không thể tải ảnh lên Cloudflare R2. Kiểm tra khóa truy cập và tên bucket." };
    }
  }
  if (!process.env.CLOUDINARY_URL) {
    const id = crypto.randomUUID();
    await db.insert(weddingAlbumFiles).values({ id, mimeType, data: bytes.toString("base64") });
    return { url: `/api/album-file/${id}` };
  }
  return await new Promise<{ url: string; error?: never } | { error: string; url?: never }>((resolve) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "wedding-nhat-hoai", resource_type: "image" },
      (error, result) => {
        if (error?.http_code === 403) resolve({ error: "Cloudinary từ chối tải ảnh. Kiểm tra quyền tạo ảnh của API key và thư mục." });
        else if (error || !result?.secure_url) resolve({ error: "Không thể tải ảnh lên Cloudinary. Vui lòng thử lại." });
        else resolve({ url: result.secure_url });
      },
    );
    stream.on("error", () => resolve({ error: "Không thể tải ảnh lên Cloudinary. Vui lòng thử lại." }));
    stream.end(bytes);
  });
}

export async function uploadAudioFile(file: File): Promise<{ url: string; error?: never } | { error: string; url?: never }> {
  await requireAdmin();
  if (!file || typeof file.arrayBuffer !== "function" || file.size < 128 || file.size > 10 * 1024 * 1024) {
    return { error: "Chọn tệp MP3 không quá 10 MB." };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const isId3 = bytes.toString("ascii", 0, 3) === "ID3";
  const isMpegFrame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  if (!isId3 && !isMpegFrame && !file.type.includes("mpeg") && !file.name.toLowerCase().endsWith(".mp3")) {
    return { error: "Chỉ hỗ trợ tệp âm thanh MP3." };
  }
  if (isR2Configured()) {
    try {
      return { url: await putR2Object(`audio/${crypto.randomUUID()}.mp3`, bytes, "audio/mpeg") };
    } catch {
      return { error: "Không thể tải tệp lên Cloudflare R2. Kiểm tra khóa truy cập và tên bucket." };
    }
  }
  const id = crypto.randomUUID();
  await db.insert(weddingAlbumFiles).values({ id, mimeType: "audio/mpeg", data: bytes.toString("base64") });
  return { url: `/api/album-file/${id}` };
}

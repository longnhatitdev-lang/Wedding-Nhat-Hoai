"use server";

import { db } from "@/lib/db";
import { weddingAlbumFiles, weddingSettings } from "@/lib/db/schema/wedding";
import { v2 as cloudinary } from "cloudinary";
import { isR2Configured, putR2Object } from "@/lib/r2";
import { requireAdmin } from "@/lib/admin/session";
import { getAlbum, getSideSettings, type AlbumImage, type Side, type SideSettings } from "@/lib/admin/settings";
import { editableTextSelectors, type WeddingTexts, type WeddingTextStyles } from "@/components/layout/editable-text";
import type { GiftSettings } from "@/components/layout/gift-settings";
import type { AudioSettings, ElementPositions, SliderImageItem, StoryItem, WeddingImages, WidgetSettings } from "@/components/layout/wedding-customizer";
import { revalidatePath } from "next/cache";
import crypto from "crypto";

export async function getPublicWeddingSettings() {
  const [trai, gai, album] = await Promise.all([getSideSettings("trai"), getSideSettings("gai"), getAlbum()]);
  return { trai, gai, album };
}

async function save(key: string, value: unknown) {
  await db.insert(weddingSettings).values({ key, value }).onConflictDoUpdate({ target: weddingSettings.key, set: { value, updatedAt: new Date() } });
}
const validUrl = (value: string) => { if (!value) return true; try { return new URL(value).protocol === "https:"; } catch { return false; } };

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
  value.sliderImages = Array.isArray(data.sliderImages) ? data.sliderImages.slice(0, 50) as SliderImageItem[] : existing.sliderImages;
  value.story = Array.isArray(data.story) ? data.story.slice(0, 50) as StoryItem[] : existing.story;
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

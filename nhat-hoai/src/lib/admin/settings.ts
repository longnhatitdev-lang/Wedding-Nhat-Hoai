import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { weddingSettings } from "@/lib/db/schema/wedding";
import type { GiftSettings } from "@/components/layout/gift-settings";
import type { WeddingTextStyles, WeddingTexts } from "@/components/layout/editable-text";
import type { AudioSettings, CustomWeddingBlock, ElementPositions, ImagePositions, SliderImageItem, StoryItem, WeddingImages, WeddingSectionSource, WidgetSettings } from "@/components/layout/wedding-customizer";
import { sides } from "@/components/layout/wedding-data";

export type Side = "trai" | "gai";
export type SideSettings = {
  date: string;
  time: string;
  address: string;
  map: string;
  embed: string;
  videoUrl?: string;
  lunar: string;
  calendarImage?: string;
  texts?: WeddingTexts;
  textStyles?: WeddingTextStyles;
  gifts?: GiftSettings;
  images?: WeddingImages;
  imagePositions?: ImagePositions;
  sliderImages?: SliderImageItem[];
  story?: StoryItem[];
  sectionOrder?: WeddingSectionSource[];
  customBlocks?: CustomWeddingBlock[];
  elementPositions?: ElementPositions;
  audio?: AudioSettings;
  widget?: WidgetSettings;
};
export type AlbumImage = { url: string; caption: string; width?: number; height?: number };
export const defaultAlbum: AlbumImage[] = ["/asset/img/aaa.PNG", "/asset/img/aaa.PNG", "/asset/img/nhathoai.jpg", "/asset/img/aaa.PNG"].map((url) => ({ url, caption: "" }));

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db.select().from(weddingSettings).where(eq(weddingSettings.key, key)).limit(1);
  return row ? row.value as T : fallback;
}
export async function getSideSettings(side: Side) { return readSetting<SideSettings>(`side:${side}`, sides[side]); }
export async function getAlbum() { return readSetting<AlbumImage[]>("album", defaultAlbum); }

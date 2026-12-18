import type { Metadata } from "next";
import { AlbumPageContent } from "./AlbumPageContent";

export const metadata: Metadata = { title: "Album ảnh cưới | Nhật & Hoài" };
export default function AlbumPage() {
  return <AlbumPageContent />;
}

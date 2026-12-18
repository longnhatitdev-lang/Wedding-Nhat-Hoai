"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AlbumLink() {
  const pathname = usePathname();
  const from = pathname || "/";

  return (
    <Link href={`/album?from=${encodeURIComponent(from)}`} className="lcln-album-link">
      XEM ALBUM ẢNH
    </Link>
  );
}

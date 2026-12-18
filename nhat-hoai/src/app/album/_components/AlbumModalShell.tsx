"use client";

import { useEffect, type ReactNode } from "react";

export function AlbumModalShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.body.classList.add("lcln-album-modal-open");
    return () => document.body.classList.remove("lcln-album-modal-open");
  }, []);

  return (
    <div className="album-route-modal" role="dialog" aria-modal="true" aria-label="Album ảnh cưới">
      {children}
    </div>
  );
}

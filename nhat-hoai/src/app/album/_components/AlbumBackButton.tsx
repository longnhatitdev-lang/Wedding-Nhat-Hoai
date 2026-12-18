"use client";

import { useRouter } from "next/navigation";

export function AlbumBackButton({ modal = false }: { modal?: boolean }) {
  const router = useRouter();

  return (
    <button
      type="button"
      className="back"
      aria-label="Quay lại thiệp cưới"
      onClick={() => {
        if (modal || window.history.length > 1) {
          router.back();
          return;
        }
        const from = new URLSearchParams(window.location.search).get("from");
        const weddingPath =
          from === "/nha-gai" || from === "/nha-trai" ? from : "/";
        router.replace(weddingPath);
      }}
    >
      ←
    </button>
  );
}

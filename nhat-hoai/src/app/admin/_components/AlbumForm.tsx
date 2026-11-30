"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAlbum, uploadAlbumImage } from "@/action/admin";
import type { AlbumImage } from "@/lib/admin/settings";
import "@/app/album/_components/AlbumGallery.css";

export function AlbumForm({ initial }: { initial: AlbumImage[] }) {
  const [images, setImages] = useState<AlbumImage[]>(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newUrl, setNewUrl] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  const suppressClick = useRef(false);
  const historyRef = useRef<AlbumImage[][]>([]);

  const notifyUndoState = useCallback(() => {
    window.postMessage({ type: "lcln-admin-undo-state", canUndo: historyRef.current.length > 0 }, "*");
  }, []);

  const updateImagesWithHistory = useCallback(
    (updater: (prev: AlbumImage[]) => AlbumImage[]) => {
      historyRef.current = [...historyRef.current.slice(-29), structuredClone(imagesRef.current)];
      notifyUndoState();
      setImages(updater);
    },
    [notifyUndoState],
  );

  const showStatus = useCallback((msg: string) => {
    setStatus(msg);
  }, []);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 3500);
    return () => clearTimeout(t);
  }, [status]);

  const handleSave = useCallback(async () => {
    setBusy(true);
    try {
      await saveAlbum(imagesRef.current);
      showStatus("Đã lưu album thành công!");
      window.postMessage({ type: "lcln-admin-save-result", ok: true, message: "Đã lưu album!" }, "*");
    } catch {
      showStatus("Không thể lưu album. Kiểm tra đường dẫn ảnh.");
      window.postMessage({ type: "lcln-admin-save-result", ok: false, message: "Lỗi khi lưu album!" }, "*");
    } finally {
      setBusy(false);
    }
  }, [showStatus]);

  useEffect(() => {
    const onSaveEvent = () => {
      void handleSave();
    };
    const onUndoEvent = () => {
      const prev = historyRef.current.pop();
      notifyUndoState();
      if (!prev) {
        showStatus("Không có thao tác nào để hoàn tác.");
        return;
      }
      setImages(prev);
      setSelected(null);
      showStatus("Đã hoàn tác thao tác trước đó.");
    };
    window.addEventListener("lcln-admin-save", onSaveEvent);
    window.addEventListener("lcln-admin-undo", onUndoEvent);
    return () => {
      window.removeEventListener("lcln-admin-save", onSaveEvent);
      window.removeEventListener("lcln-admin-undo", onUndoEvent);
    };
  }, [handleSave, notifyUndoState, showStatus]);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadAlbumImage(file);
      if (!result.url) {
        showStatus(result.error || "Không thể tải ảnh lên.");
        return;
      }
      updateImagesWithHistory((prev) => [...prev, { url: result.url, caption: "" }]);
      setAddModalOpen(false);
      showStatus("Đã thêm ảnh mới. Nhấn Lưu để xuất bản.");
    } catch {
      showStatus("Lỗi tải ảnh (JPEG/PNG/WebP tối đa 4 MB).");
    } finally {
      setBusy(false);
    }
  }

  function handleAddUrl() {
    const url = newUrl.trim();
    if (!url) return;
    updateImagesWithHistory((prev) => [...prev, { url, caption: "" }]);
    setNewUrl("");
    setAddModalOpen(false);
    showStatus("Đã thêm ảnh mới. Nhấn Lưu để xuất bản.");
  }

  // Press-and-hold on a tile to drag & swap positions
  function startTileHold(index: number, event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-album-action]")) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;
    let targetIdx: number | null = index;

    const timer = setTimeout(() => {
      active = true;
      suppressClick.current = true;
      setDragFrom(index);
      setDragOver(index);
      showStatus("Kéo tới ảnh muốn đổi vị trí và thả tay");
    }, 320);

    const onMove = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
          clearTimeout(timer);
          cleanup();
        }
        return;
      }
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-album-idx]");
      if (el?.dataset.albumIdx != null) {
        targetIdx = Number(el.dataset.albumIdx);
        setDragOver(targetIdx);
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    const onUp = () => {
      clearTimeout(timer);
      cleanup();
      if (active && targetIdx !== null && targetIdx !== index) {
        const swapTo = targetIdx;
        updateImagesWithHistory((prev) => {
          const next = [...prev];
          [next[index], next[swapTo]] = [next[swapTo], next[index]];
          return next;
        });
        setSelected(swapTo);
        showStatus("Đã đổi vị trí ảnh");
      }
      setDragFrom(null);
      setDragOver(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // Press-and-hold on bottom-right arrow handle to resize freely
  function startResizeHold(index: number, event: React.PointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    event.preventDefault();
    const tileEl = event.currentTarget.closest<HTMLElement>("[data-album-idx]");
    if (!tileEl) return;

    const rect = tileEl.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const initW = rect.width;
    const initH = rect.height;
    historyRef.current = [...historyRef.current.slice(-29), structuredClone(imagesRef.current)];
    notifyUndoState();

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.round(Math.max(100, Math.min(900, initW + (ev.clientX - startX))));
      const nextH = Math.round(Math.max(100, Math.min(1200, initH + (ev.clientY - startY))));
      setImages((prev) =>
        prev.map((item, i) => (i === index ? { ...item, width: nextW, height: nextH } : item)),
      );
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      showStatus("Đã thay đổi kích thước ảnh");
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <>
      <header className="top pl-16">
        <div className="brand">
          LCLN <span>ALBUM ADMIN</span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => setAddModalOpen(true)}
            className="cursor-pointer rounded-lg border border-[#d9b779] bg-[#2c1119] px-3.5 py-2 text-xs font-bold text-[#f6eee4] transition hover:bg-[#3d1723]"
          >
            + Thêm ảnh mới
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave()}
            className="cursor-pointer rounded-lg border-0 bg-[#d9b779] px-4 py-2 text-xs font-bold text-[#210b12] transition hover:bg-[#e7c98f] disabled:opacity-60"
          >
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </header>

      {status && (
        <div className="fixed right-4 bottom-5 z-50 rounded-lg border border-[#d9b779] bg-[#210b12] px-4 py-2.5 text-xs font-semibold text-[#f6eee4] shadow-xl">
          {status}
        </div>
      )}

      <main className="wrap">
        <div className="eyebrow">QUẢN LÝ ALBUM</div>
        <h1>Album ảnh cưới</h1>
        <p className="intro">
          Nhấn 1 lần vào ảnh để hiện nút xoá / kéo giãn kích thước. Nhấn giữ vào ảnh để kéo đổi vị trí cho nhau.
        </p>

        <div className="rule">
          <span />
          <b>{images.length} TÁC PHẨM</b>
          <span />
        </div>

        <section className="gallery" aria-label="Thư viện ảnh">
          {images.map((image, i) => {
            const isSelected = selected === i;
            const isDragging = dragFrom === i;
            const isDropTarget = dragOver === i && dragFrom !== null && dragFrom !== i;
            return (
              <div
                key={`${image.url}-${i}`}
                data-album-idx={i}
                onPointerDown={(e) => startTileHold(i, e)}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  setSelected((cur) => (cur === i ? null : i));
                }}
                className="tile"
                style={{
                  cursor: isDragging ? "grabbing" : "pointer",
                  outline: isDropTarget
                    ? "3px dashed #ffd700"
                    : isSelected
                      ? "2px solid #d9b779"
                      : undefined,
                  opacity: isDragging ? 0.6 : 1,
                  width: image.width ? `${image.width}px` : undefined,
                  maxWidth: "100%",
                  height: image.height ? `${image.height}px` : undefined,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={image.caption || `Khoảnh khắc cưới ${i + 1}`}
                  draggable={false}
                  style={
                    image.height
                      ? { height: "100%", width: "100%", aspectRatio: "auto", objectFit: "cover" }
                      : undefined
                  }
                />

                {isSelected && (
                  <>
                    <button
                      type="button"
                      data-album-action="delete"
                      aria-label="Xoá ảnh"
                      title="Xoá ảnh"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateImagesWithHistory((prev) => prev.filter((_, idx) => idx !== i));
                        setSelected(null);
                        showStatus("Đã xoá ảnh. Nhấn Lưu để xuất bản.");
                      }}
                      className="absolute top-2 right-2 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-[#9b1b26] text-white shadow-lg hover:bg-[#b91c1c]"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      data-album-action="resize"
                      aria-label="Kéo giãn kích thước ảnh"
                      title="Nhấn giữ kéo giãn kích thước"
                      onPointerDown={(e) => startResizeHold(i, e)}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-2 bottom-2 z-10 flex h-9 w-9 cursor-nwse-resize items-center justify-center rounded-full border border-[#d9b779] bg-[#210b12]/90 text-[#d9b779] shadow-lg hover:bg-[#381420]"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </section>

        {images.length === 0 && <p className="empty">Chưa có ảnh trong album. Hãy nhấn &ldquo;+ Thêm ảnh mới&rdquo;.</p>}
      </main>

      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#d9b779]/50 bg-[#260b12] p-5 text-[#f6eee4] shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="m-0 text-base font-bold text-[#d9b779]">Thêm ảnh mới vào Album</h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-white/10 text-lg text-white"
              >
                ×
              </button>
            </div>
            <label className="mb-4 grid gap-2 text-xs font-semibold text-[#e9d8bc]">
              Tải ảnh từ thiết bị (JPEG, PNG, WebP tối đa 4 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => void handleUpload(e)}
                className="rounded-lg border border-[#d9b779]/40 bg-[#17070b] p-2 text-xs"
              />
            </label>
            <div className="grid gap-2 text-xs font-semibold text-[#e9d8bc]">
              Hoặc dán đường dẫn ảnh (URL)
              <input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="/asset/img/… hoặc https://…"
                className="rounded-lg border border-[#d9b779]/40 bg-[#17070b] px-3 py-2 text-sm text-white"
              />
              <button
                type="button"
                onClick={handleAddUrl}
                className="mt-1 cursor-pointer rounded-lg border-0 bg-[#d9b779] px-4 py-2.5 text-xs font-bold text-[#210b12]"
              >
                Thêm đường dẫn
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

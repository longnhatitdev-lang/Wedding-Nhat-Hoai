"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/auth-client";

const links = [
  ["/admin/nha-trai", "Nhà trai"],
  ["/admin/nha-gai", "Nhà gái"],
  ["/admin/album", "Album ảnh"],
] as const;

export function AdminMenuDrawer({ userName }: { userName: string }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [canUndoPath, setCanUndoPath] = useState<string | null>(null);
  const canUndo = canUndoPath === path;

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "lcln-admin-save-result") {
        setSaving(false);
        setStatus(event.data.message || (event.data.ok ? "Đã lưu!" : "Lỗi khi lưu!"));
        setTimeout(() => setStatus(""), 3000);
      } else if (event.data?.type === "lcln-admin-undo-state") {
        setCanUndoPath(event.data.canUndo ? path : null);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [path]);

  function triggerUndo() {
    const iframe = document.querySelector<HTMLIFrameElement>("iframe[data-admin-preview]");
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage({ type: "lcln-admin-undo" }, "*");
    } else {
      window.dispatchEvent(new CustomEvent("lcln-admin-undo"));
    }
  }

  function triggerSave() {
    setSaving(true);
    setStatus("Đang lưu...");
    const iframe = document.querySelector<HTMLIFrameElement>("iframe[data-admin-preview]");
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage({ type: "lcln-admin-save" }, "*");
    } else {
      window.dispatchEvent(new CustomEvent("lcln-admin-save"));
    }
    setOpen(false);
  }

  async function logout() {
    await authClient.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  const viewHref = path === "/admin/nha-gai" ? "/nha-gai" : path === "/admin/album" ? "/album" : "/";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Mở menu quản trị"
        className="fixed top-3.5 left-3.5 z-[60] flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[#d9b779]/60 bg-[#32121b]/95 text-[#f9efea] shadow-[0_6px_20px_rgba(0,0,0,0.35)] backdrop-blur transition hover:bg-[#511323]"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      <button
        type="button"
        onClick={triggerUndo}
        aria-label="Hoàn tác thao tác"
        title="Hoàn tác thao tác trước đó"
        className={`fixed top-16 left-3.5 z-[60] flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[#d9b779]/60 bg-[#32121b]/95 text-[#f9efea] shadow-[0_6px_20px_rgba(0,0,0,0.35)] backdrop-blur transition hover:bg-[#511323] ${canUndo ? "opacity-100" : "opacity-60"}`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      </button>

      {status && (
        <div className="fixed top-4 left-16 z-[60] rounded-lg border border-[#d9b779] bg-[#32121b] px-3.5 py-2 text-xs font-semibold text-[#f9efea] shadow-lg">
          {status}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] transition-opacity"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <aside
            className="flex h-full w-[275px] max-w-[82vw] flex-col bg-[#32121b] p-6 text-[#f9efea] shadow-[8px_0_32px_rgba(0,0,0,0.45)]"
            role="dialog"
            aria-modal="true"
            aria-label="Menu quản trị"
          >
            <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
              <div className="font-[Georgia,serif] text-xl tracking-[0.12em] text-[#f5e4d5]">
                NHẬT & HOÀI
                <small className="mt-1 block font-[Arial,sans-serif] text-[10px] tracking-[0.22em] text-[#cda985]">
                  {userName || "WEDDING ADMIN"}
                </small>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng menu"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-white/10 text-lg text-[#f9efea] hover:bg-white/20"
              >
                ×
              </button>
            </div>

            <nav className="grid gap-2" aria-label="Quản trị">
              {links.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  data-active={path === href}
                  className="rounded-lg px-3.5 py-3 text-[15px] font-semibold text-[#dccbd0] no-underline transition hover:bg-white/10 hover:text-white data-[active=true]:bg-white/15 data-[active=true]:text-white"
                >
                  {label}
                </Link>
              ))}

              <a
                href={viewHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3.5 py-3 text-[15px] font-semibold text-[#f5e4d5] no-underline transition hover:bg-white/10 hover:text-white"
              >
                Xem thiệp ↗
              </a>

              <button
                type="button"
                disabled={saving}
                onClick={triggerSave}
                className="mt-2 cursor-pointer rounded-lg border border-[#d9b779]/60 bg-[#6c1d2e] px-3.5 py-3 text-left text-[15px] font-bold text-white transition hover:bg-[#822439] disabled:opacity-60"
              >
                {saving ? "Đang lưu…" : "Lưu"}
              </button>
            </nav>

            <div className="mt-auto border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={logout}
                className="w-full cursor-pointer rounded-lg border-0 bg-[#f4ebe6] px-4 py-3 text-[14px] font-bold text-[#6c2936] transition hover:bg-white"
              >
                Đăng xuất
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

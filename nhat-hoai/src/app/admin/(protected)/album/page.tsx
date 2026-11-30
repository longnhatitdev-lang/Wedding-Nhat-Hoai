import { Suspense } from "react";
import { getAlbum } from "@/lib/admin/settings";
import { requireAdmin } from "@/lib/admin/session";
import { AlbumForm } from "../../_components/AlbumForm";

async function Editor() {
  await requireAdmin();
  const images = await getAlbum();
  return <AlbumForm initial={images} />;
}

export default function AlbumAdminPage() {
  return (
    <Suspense fallback={<p className="p-6 text-white">Đang tải album…</p>}>
      <Editor />
    </Suspense>
  );
}

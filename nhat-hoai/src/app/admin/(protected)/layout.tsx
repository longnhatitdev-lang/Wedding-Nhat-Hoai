import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { AdminMenuDrawer } from "../_components/AdminNav";

async function Protected({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <div className="min-h-screen bg-[#180208] font-[Arial,sans-serif] text-[15px] text-[#2c1820]">
      <AdminMenuDrawer userName={session.user.name} />
      <main className="min-h-screen w-full">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-white">Đang kiểm tra đăng nhập…</div>}>
      <Protected>{children}</Protected>
    </Suspense>
  );
}

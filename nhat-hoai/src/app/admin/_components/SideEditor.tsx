import type { Side } from "@/lib/admin/settings";

export function SideEditor({ side }: { side: Side }) {
  const label = side === "trai" ? "Nhà trai" : "Nhà gái";
  return (
    <iframe
      data-admin-preview={side}
      title={`Chỉnh sửa thiệp ${label.toLowerCase()}`}
      src={`/admin-preview/${side}`}
      className="block h-screen w-full border-0 bg-[#a90404]"
    />
  );
}

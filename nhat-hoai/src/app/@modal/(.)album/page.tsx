import { AlbumPageContent } from "../../album/AlbumPageContent";
import { AlbumModalShell } from "../../album/_components/AlbumModalShell";

export default function InterceptedAlbumPage() {
  return (
    <AlbumModalShell>
      <AlbumPageContent modal />
    </AlbumModalShell>
  );
}

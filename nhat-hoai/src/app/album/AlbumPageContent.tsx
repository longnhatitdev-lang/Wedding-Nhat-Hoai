import { AlbumBackButton } from "./_components/AlbumBackButton";
import { AlbumGallery } from "./_components/AlbumGallery";
import "./_components/AlbumGallery.css";

export function AlbumPageContent({ modal = false }: { modal?: boolean }) {
  return (
    <div className="album-route">
      <header className="top">
        <AlbumBackButton modal={modal} />
        <div className="brand">
          LCLN <span>WEDDING ARCHIVE</span>
        </div>
      </header>
      <main className="wrap">
        <div className="eyebrow">OUR MEMORIES</div>
        <h1>Album ảnh cưới</h1>
        <p className="intro">Những khoảnh khắc đẹp được lưu giữ theo thời gian.</p>
        <AlbumGallery />
      </main>
    </div>
  );
}

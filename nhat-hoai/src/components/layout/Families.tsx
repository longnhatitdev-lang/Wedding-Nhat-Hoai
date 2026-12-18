/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @next/next/no-img-element */
export function Families() {
  return (
<section className="section_three" data-section-id="families">
  <div className="gallery-grid" data-lightbox>
    <div className="gallery-grid__item">
      <img decoding="async" loading="lazy" className="gallery-grid__image" src="/asset/img/aaa.PNG" alt="Ảnh Gallery 1" />
    </div>
    <div className="gallery-grid__item">
      <img decoding="async" loading="lazy" className="gallery-grid__image" src="/asset/img/aaa.PNG" alt="Ảnh Gallery 2" />
    </div>
    <div className="gallery-grid__item">
      <img decoding="async" loading="lazy" className="gallery-grid__image" src="/asset/img/nhathoai.jpg" alt="Ảnh Gallery 3" />
    </div>
  </div>
  <p className="text_message">
    " Hôm nay kết nghĩa tơ hồng <br />
    Trăm năm tình nghĩa mặn nồng từ đây <br />
    Cùng nhau chung một mái nhà <br />
    Vượt qua giông bão thiết tha nghĩa tình "
  </p>
</section>

  );
}

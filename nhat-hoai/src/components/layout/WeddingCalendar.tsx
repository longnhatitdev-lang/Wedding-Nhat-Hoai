"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CALENDAR_IMAGE, getWeddingCalendar, weekdayLabels } from "./wedding-calendar";
import { sides } from "./wedding-data";

export function WeddingCalendar({ date, image }: { date: string; image?: string }) {
  const [currentDate, setCurrentDate] = useState(date);
  const [imageOverride, setImageOverride] = useState<string | null>(null);
  useEffect(() => {
    function update(event: Event) {
      const nextDate = (event as CustomEvent<string>).detail;
      if (getWeddingCalendar(nextDate)) setCurrentDate(nextDate);
    }
    function updateImage(event: Event) {
      const nextImage = (event as CustomEvent<string>).detail;
      if (typeof nextImage === "string") setImageOverride(nextImage || DEFAULT_CALENDAR_IMAGE);
    }
    window.addEventListener("wedding-date-change", update);
    window.addEventListener("wedding-calendar-image-change", updateImage);
    return () => {
      window.removeEventListener("wedding-date-change", update);
      window.removeEventListener("wedding-calendar-image-change", updateImage);
    };
  }, []);

  const currentImage = imageOverride || image || DEFAULT_CALENDAR_IMAGE;
  const calendar = getWeddingCalendar(currentDate) ?? getWeddingCalendar(sides.trai.date)!;
  return <div className="calendar-card" data-month={String(calendar.month).padStart(2, "0")} data-year={calendar.year} data-wedding-day={String(calendar.day).padStart(2, "0")}>
    <div className="calendar-header">
      <span className="month">Tháng {calendar.month}</span>
      <span className="year">{calendar.year}</span>
    </div>
    <div className="calendar-grid">
      {weekdayLabels.map((label, index) => <span key={label} className={`day-name${index === calendar.weekdayIndex ? " wedding-day" : ""}`}>{label}</span>)}
      {Array.from({ length: calendar.offset }, (_, index) => <span key={`empty-${index}`} className="day-item empty" aria-hidden="true" />)}
      {Array.from({ length: calendar.days }, (_, index) => index + 1 === calendar.day
        ? <span key={index + 1} className="day-item wedding-day" aria-label={`Ngày cưới ${calendar.day}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="calendar-heart-image" src={currentImage} alt="" />
        </span>
        : <span key={index + 1} className="day-item">{index + 1}</span>)}
    </div>
  </div>;
}

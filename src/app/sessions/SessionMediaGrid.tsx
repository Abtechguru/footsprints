"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Play, Maximize2, X, ChevronLeft, ChevronRight } from "lucide-react";

function isVideoItem(item: any): boolean {
  if (item?.type === "video") return true;
  const clean = (item?.url || "").split("?")[0].toLowerCase();
  return /\.(mp4|mov|webm|m4v|avi|mkv|ogg)$/.test(clean);
}

function isConfiguredNextImageHost(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.endsWith(".supabase.co") ||
      parsed.hostname === "images.unsplash.com"
    );
  } catch {
    return false;
  }
}

export default function SessionMediaGrid({
  title,
  media,
}: {
  title: string;
  media: any[];
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const normalized = media.map((m) => ({
    url: m?.url || "",
    type: isVideoItem(m) ? ("video" as const) : ("image" as const),
  }));

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((i) => (i !== null ? (i + 1) % normalized.length : null));
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((i) =>
          i !== null ? (i - 1 + normalized.length) % normalized.length : null
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, normalized.length]);

  if (normalized.length === 0) {
    return (
      <div className="h-full min-h-[200px] flex items-center justify-center border border-dashed border-[#1D1D1D]/10 rounded-xl bg-[#F7F3E6]/20 text-sm text-[#1D1D1D]/50 font-medium">
        No media attached to this session.
      </div>
    );
  }

  const activeItem = activeIndex !== null ? normalized[activeIndex] : null;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {normalized.map((item, idx) => {
          const isVideo = item.type === "video";
          const isHeroSingle = normalized.length === 1;
          const isFeaturedFirst = normalized.length === 3 && idx === 0;

          return (
            <div
              key={idx}
              onClick={() => setActiveIndex(idx)}
              className={`group relative overflow-hidden bg-[#1D1D1D] border border-[#1D1D1D]/10 rounded-xl aspect-video cursor-pointer ${
                isHeroSingle || isFeaturedFirst ? "sm:col-span-2 aspect-[16/9]" : ""
              }`}
            >
              {isVideo ? (
                <div className="w-full h-full relative">
                  <video
                    src={item.url}
                    muted
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const vid = e.currentTarget;
                      if (vid.currentTime === 0) vid.currentTime = 0.1;
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/95 text-[#FD630A] flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                      <Play size={18} fill="currentColor" className="ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute top-3 left-3 bg-black/65 backdrop-blur-md text-white text-[9px] font-bold tracking-widest px-2.5 py-1 rounded-full uppercase pointer-events-none z-10 flex items-center space-x-1">
                    <Play size={8} fill="white" />
                    <span>Video Clip</span>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full relative">
                  <Image
                    src={item.url}
                    alt={`${title} — media ${idx + 1}`}
                    fill
                    unoptimized={!isConfiguredNextImageHost(item.url)}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover group-hover:scale-105 transition-all duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-black/5 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-white/95 text-[#1D1D1D] opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100 transition-all flex items-center justify-center shadow-lg">
                      <Maximize2 size={18} />
                    </div>
                  </div>
                  <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md text-[#1D1D1D] text-[9px] font-bold tracking-widest px-2.5 py-1 rounded-full uppercase pointer-events-none">
                    Photo
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {activeIndex !== null && activeItem && (
        <div
          className="fixed inset-0 z-[220] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="w-full max-w-6xl flex items-center justify-between text-white mb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h4 className="text-sm sm:text-base font-bold">{title}</h4>
              <p className="text-xs text-white/60">
                Media {activeIndex + 1} of {normalized.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X size={22} />
            </button>
          </div>

          <div
            className="relative w-full max-w-6xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {activeItem.type === "video" ? (
              <video
                key={activeItem.url}
                src={activeItem.url}
                controls
                autoPlay
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <Image
                src={activeItem.url}
                alt={`${title} — fullscreen`}
                fill
                unoptimized={!isConfiguredNextImageHost(activeItem.url)}
                className="object-contain bg-black"
              />
            )}

            {normalized.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (activeIndex - 1 + normalized.length) % normalized.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-[#FD630A] text-white transition-colors"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((activeIndex + 1) % normalized.length)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-[#FD630A] text-white transition-colors"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

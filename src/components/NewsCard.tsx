"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Maximize2, Play, ChevronLeft, ChevronRight, Film } from "lucide-react";

function isVideoMedia(url?: string, explicitType?: string): boolean {
  if (explicitType === "video") return true;
  const clean = (url || "").split("?")[0].toLowerCase();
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

export default function NewsCard({
  session,
  previewUrl,
  previewType,
}: {
  session: any;
  previewUrl: string;
  previewType?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const rawMedia = Array.isArray(session.media_urls) ? session.media_urls : [];
  const galleryItems: Array<{ url: string; type: "image" | "video" }> =
    rawMedia.length > 0
      ? rawMedia.map((m: any) => ({
          url: m?.url || previewUrl,
          type: isVideoMedia(m?.url, m?.type) ? "video" : "image",
        }))
      : [
          {
            url: previewUrl,
            type: isVideoMedia(previewUrl, previewType) ? "video" : "image",
          },
        ];

  const isCoverVideo = isVideoMedia(previewUrl, previewType || galleryItems[0]?.type);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((i) => (i !== null ? (i + 1) % galleryItems.length : null));
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((i) =>
          i !== null ? (i - 1 + galleryItems.length) % galleryItems.length : null
        );
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, galleryItems.length]);

  const formattedDate = (() => {
    const d = new Date(session.date);
    if (isNaN(d.getTime())) return session.date;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  })();

  const activeMedia = activeIndex !== null ? galleryItems[activeIndex] : null;

  return (
    <>
      <div className="bg-white border border-[#1D1D1D]/10 hover:border-[#FD630A]/30 hover:shadow-[0_20px_50px_rgba(253,99,10,0.1)] rounded-[2rem] transition-all duration-500 flex flex-col group overflow-hidden transform hover:-translate-y-2">
        {/* Visual Preview */}
        <div
          className="relative aspect-[16/10] overflow-hidden bg-[#1D1D1D] border-b border-[#1D1D1D]/5 cursor-pointer"
          onClick={() => setActiveIndex(0)}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent z-10 pointer-events-none transition-opacity duration-700 group-hover:opacity-0" />
          {isCoverVideo ? (
            <video
              src={previewUrl}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-700"
            />
          ) : (
            <Image
              src={previewUrl}
              alt={session.title}
              fill
              unoptimized={!isConfiguredNextImageHost(previewUrl)}
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover group-hover:scale-105 transition-transform duration-700"
            />
          )}

          {/* Overlay Icon */}
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center z-20">
            <div className="w-14 h-14 bg-white/95 backdrop-blur-md rounded-full flex items-center justify-center text-[#FD630A] transform scale-50 group-hover:scale-100 transition-transform duration-500 shadow-xl">
              {isCoverVideo ? (
                <Play size={22} fill="currentColor" className="ml-0.5" />
              ) : (
                <Maximize2 size={22} strokeWidth={2.5} />
              )}
            </div>
          </div>

          <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md px-4 py-1.5 text-[10px] font-bold text-[#1D1D1D] uppercase tracking-wider rounded-xl shadow-md z-20">
            {formattedDate}
          </div>

          {galleryItems.length > 1 && (
            <div className="absolute bottom-3 right-3 bg-black/65 backdrop-blur-md text-white px-2.5 py-1 text-[10px] font-bold rounded-lg z-20 flex items-center gap-1">
              <Film size={11} className="text-[#FD630A]" />
              <span>{galleryItems.length} Media</span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-8 flex-1 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h4 className="text-xl font-bold text-[#1D1D1D] group-hover:text-[#FD630A] transition-colors leading-snug line-clamp-2 uppercase">
              {session.title}
            </h4>
            <p className="text-base text-[#1D1D1D]/60 leading-relaxed line-clamp-3">
              {session.description}
            </p>
          </div>

          <div className="pt-4 border-t border-[#1D1D1D]/5">
            <Link
              href="/sessions"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FD630A] hover:text-[#1D1D1D] transition-colors"
            >
              <span>Read More &rarr;</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Modal Lightbox */}
      {activeIndex !== null && activeMedia && (
        <div
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center p-4 sm:p-8 bg-black/95 backdrop-blur-xl animate-fade-in"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="w-full max-w-6xl flex items-center justify-between text-white mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h5 className="text-sm sm:text-base font-bold">{session.title}</h5>
              {galleryItems.length > 1 && (
                <p className="text-xs text-white/60">
                  Attachment {activeIndex + 1} of {galleryItems.length}
                </p>
              )}
            </div>
            <button
              type="button"
              className="p-2.5 text-white/80 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md"
              onClick={() => setActiveIndex(null)}
            >
              <X size={22} />
            </button>
          </div>

          <div
            className="relative w-full max-w-6xl aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            {activeMedia.type === "video" ? (
              <video
                key={activeMedia.url}
                src={activeMedia.url}
                controls
                autoPlay
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <Image
                src={activeMedia.url}
                alt={session.title}
                fill
                unoptimized={!isConfiguredNextImageHost(activeMedia.url)}
                className="object-contain bg-black"
              />
            )}

            {galleryItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (activeIndex - 1 + galleryItems.length) % galleryItems.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-[#FD630A] text-white transition-colors"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((activeIndex + 1) % galleryItems.length)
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

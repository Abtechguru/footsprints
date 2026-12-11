"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Trash2,
  Film,
  Play,
  Edit3,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Search,
  Link2,
  Plus,
  Loader2,
  RotateCcw,
  Image as ImageIcon,
  Eye,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import {
  saveMediaSessionRecord,
  deleteMediaSession,
} from "@/app/actions";
import {
  uploadFileDirectWithProgress,
  formatFileSize,
} from "@/lib/direct-upload";

type MediaItemType = "image" | "video";

interface StagedMediaItem {
  uid: string;
  kind: "existing" | "local";
  type: MediaItemType;
  previewUrl: string;
  uploadedUrl?: string;
  file?: File;
  name: string;
  sizeBytes?: number;
  loadedBytes?: number;
  status: "uploading" | "uploaded" | "error";
  progress: number;
  errorMsg?: string;
}

function detectMediaType(urlOrName: string, mimeType?: string): MediaItemType {
  if (mimeType && mimeType.startsWith("video/")) return "video";
  const clean = (urlOrName || "").split("?")[0].toLowerCase();
  if (/\.(mp4|mov|webm|m4v|avi|mkv|ogg)$/.test(clean)) return "video";
  return "image";
}

function todayISO(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function SessionClient({ initialSessions }: { initialSessions: any[] }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inFlightPromisesRef = useRef<
    Map<string, Promise<{ publicUrl: string; mediaType: MediaItemType }>>
  >(new Map());

  const [sessions, setSessions] = useState<any[]>(initialSessions);
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [mediaItems, setMediaItems] = useState<StagedMediaItem[]>([]);

  // Optional direct URL input
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [customMediaUrl, setCustomMediaUrl] = useState("");

  // Drag & Submit state
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState("");

  // Persistent visible feedback (inline near button + floating toast)
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Lightbox preview modal
  const [lightbox, setLightbox] = useState<{
    title: string;
    items: Array<{ url: string; type: MediaItemType }>;
    index: number;
  } | null>(null);

  useEffect(() => {
    setSessions(initialSessions);
  }, [initialSessions]);

  // Clean up blob object URLs on unmount
  useEffect(() => {
    return () => {
      mediaItems.forEach((item) => {
        if (item.kind === "local" && item.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
        );
      }
      if (e.key === "ArrowLeft") {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
            : null
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightbox]);

  const showFeedback = (
    type: "success" | "error",
    titleText: string,
    message: string
  ) => {
    setNotice({ type, title: titleText, message });
    if (type === "success") {
      setTimeout(() => {
        setNotice((curr) => (curr?.message === message ? null : curr));
      }, 9000);
    }
  };

  // Start uploading an individual staged item immediately with live % updates
  const startBackgroundUpload = useCallback((uid: string, file: File) => {
    setMediaItems((prev) =>
      prev.map((m) =>
        m.uid === uid
          ? {
              ...m,
              status: "uploading",
              progress: 1,
              loadedBytes: 0,
              errorMsg: undefined,
            }
          : m
      )
    );

    const promise = uploadFileDirectWithProgress(
      file,
      ({ percent, loadedBytes }) => {
        setMediaItems((prev) =>
          prev.map((m) =>
            m.uid === uid
              ? {
                  ...m,
                  status: percent >= 100 ? "uploaded" : "uploading",
                  progress: percent,
                  loadedBytes,
                }
              : m
          )
        );
      },
      "sessions"
    )
      .then((res) => {
        setMediaItems((prev) =>
          prev.map((m) =>
            m.uid === uid
              ? {
                  ...m,
                  status: "uploaded",
                  progress: 100,
                  loadedBytes: file.size,
                  uploadedUrl: res.publicUrl,
                  type: res.mediaType,
                }
              : m
          )
        );
        inFlightPromisesRef.current.delete(uid);
        return res;
      })
      .catch((err: any) => {
        const errMsg = err?.message || "Upload failed";
        setMediaItems((prev) =>
          prev.map((m) =>
            m.uid === uid
              ? {
                  ...m,
                  status: "error",
                  progress: 0,
                  errorMsg: errMsg,
                }
              : m
          )
        );
        inFlightPromisesRef.current.delete(uid);
        throw err;
      });

    inFlightPromisesRef.current.set(uid, promise);
    return promise;
  }, []);

  const addFilesToQueue = useCallback(
    (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList).filter(
        (f) =>
          f.size > 0 &&
          (f.type.startsWith("image/") ||
            f.type.startsWith("video/") ||
            /\.(jpg|jpeg|png|webp|gif|avif|mp4|mov|webm|m4v)$/i.test(f.name))
      );

      if (incoming.length === 0) {
        showFeedback(
          "error",
          "Unsupported File Type",
          "Please select valid image or video files (JPG, PNG, WEBP, MP4, MOV, WEBM)."
        );
        return;
      }

      const newStaged: StagedMediaItem[] = incoming.map((file) => ({
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        kind: "local",
        type: detectMediaType(file.name, file.type),
        previewUrl: URL.createObjectURL(file),
        file,
        name: file.name,
        sizeBytes: file.size,
        loadedBytes: 0,
        status: "uploading",
        progress: 1,
      }));

      setMediaItems((prev) => [...prev, ...newStaged]);
      setNotice(null);

      // Immediately begin uploading each selected file with live % progress!
      newStaged.forEach((item) => {
        if (item.file) {
          startBackgroundUpload(item.uid, item.file).catch(() => {
            // Individual card displays error + Retry button
          });
        }
      });
    },
    [startBackgroundUpload]
  );

  const handleAddCustomUrl = () => {
    const trimmed = customMediaUrl.trim();
    if (!trimmed) return;
    try {
      new URL(trimmed);
    } catch {
      showFeedback(
        "error",
        "Invalid URL",
        "Please enter a valid full URL starting with https://"
      );
      return;
    }

    const mediaType = detectMediaType(trimmed);
    const fileName = trimmed.split("/").pop()?.split("?")[0] || "External Media";

    setMediaItems((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        kind: "existing",
        type: mediaType,
        previewUrl: trimmed,
        uploadedUrl: trimmed,
        name: fileName,
        status: "uploaded",
        progress: 100,
      },
    ]);
    setCustomMediaUrl("");
    setShowUrlInput(false);
  };

  const handleEdit = (session: any) => {
    mediaItems.forEach((item) => {
      if (item.kind === "local" && item.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    inFlightPromisesRef.current.clear();

    const rawMedia = Array.isArray(session.media_urls) ? session.media_urls : [];
    const mapped: StagedMediaItem[] = rawMedia.map((m: any, idx: number) => {
      const url = m?.url || "";
      const mType: MediaItemType =
        m?.type === "video" || detectMediaType(url) === "video" ? "video" : "image";
      return {
        uid: `existing-${session.id}-${idx}-${Date.now()}`,
        kind: "existing",
        type: mType,
        previewUrl: url,
        uploadedUrl: url,
        name: m?.name || url.split("/").pop()?.split("?")[0] || `Media ${idx + 1}`,
        status: "uploaded",
        progress: 100,
      };
    });

    setIsEditing(true);
    setEditId(session.id);
    setTitle(session.title || "");
    setDate(session.date || todayISO());
    setDescription(session.description || "");
    setMediaItems(mapped);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    mediaItems.forEach((item) => {
      if (item.kind === "local" && item.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    inFlightPromisesRef.current.clear();
    setIsEditing(false);
    setEditId("");
    setTitle("");
    setDate(todayISO());
    setDescription("");
    setMediaItems([]);
    setShowUrlInput(false);
    setCustomMediaUrl("");
    setSubmitPhase("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeMediaItem = (uid: string) => {
    inFlightPromisesRef.current.delete(uid);
    setMediaItems((prev) => {
      const target = prev.find((i) => i.uid === uid);
      if (target?.kind === "local" && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => i.uid !== uid);
    });
  };

  const setAsCover = (index: number) => {
    if (index <= 0) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      copy.unshift(chosen);
      return copy;
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setMediaItems((prev) => {
      const nextIdx = index + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[nextIdx];
      copy[nextIdx] = temp;
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!title.trim() || !date.trim()) {
      showFeedback(
        "error",
        "Missing Details",
        "Please enter both a Session Title and Date."
      );
      return;
    }

    if (mediaItems.length === 0) {
      showFeedback(
        "error",
        "No Media Attached",
        "Please select or drop at least one photo or video."
      );
      return;
    }

    setIsSubmitting(true);
    setNotice(null);

    try {
      const finalMedia: Array<{ url: string; type: MediaItemType }> = [];

      for (let i = 0; i < mediaItems.length; i++) {
        const item = mediaItems[i];

        if (item.uploadedUrl) {
          finalMedia.push({ url: item.uploadedUrl, type: item.type });
          continue;
        }

        const existingPromise = inFlightPromisesRef.current.get(item.uid);
        if (existingPromise) {
          setSubmitPhase(`Finishing upload for ${item.name}...`);
          const res = await existingPromise;
          finalMedia.push({ url: res.publicUrl, type: res.mediaType });
          continue;
        }

        if (item.file) {
          setSubmitPhase(`Uploading ${item.name}...`);
          const res = await startBackgroundUpload(item.uid, item.file);
          finalMedia.push({ url: res.publicUrl, type: res.mediaType });
        }
      }

      setSubmitPhase(
        isEditing ? "100% Uploaded — Saving changes..." : "100% Uploaded — Publishing session..."
      );

      const saveRes = await saveMediaSessionRecord({
        id: isEditing ? editId : undefined,
        title: title.trim(),
        date,
        description: description.trim(),
        media_urls: finalMedia,
      });

      if (!saveRes.success) {
        throw new Error(saveRes.error || "Could not save session to database.");
      }

      const savedSession = saveRes.session;
      if (savedSession) {
        if (isEditing) {
          setSessions((prev) =>
            prev.map((s) => (s.id === savedSession.id ? savedSession : s))
          );
        } else {
          setSessions((prev) => [savedSession, ...prev]);
        }
      }

      const publishedTitle = title.trim();
      const publishedCount = finalMedia.length;
      const wasEditing = isEditing;
      resetForm();
      showFeedback(
        "success",
        wasEditing ? "Session Updated (100%)" : "Session Published Successfully! (100%)",
        `"${publishedTitle}" is now live with ${publishedCount} ${
          publishedCount === 1 ? "media file" : "media files"
        }.`
      );
      router.refresh();
    } catch (err: any) {
      showFeedback(
        "error",
        "Upload or Save Failed",
        err?.message || "Something went wrong while publishing the session."
      );
    } finally {
      setIsSubmitting(false);
      setSubmitPhase("");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await deleteMediaSession(deleteTarget.id);
      if (res?.success) {
        const deletedTitle = deleteTarget.title;
        setSessions((prev) => prev.filter((s) => s.id !== deleteTarget.id));
        if (isEditing && editId === deleteTarget.id) {
          resetForm();
        }
        setDeleteTarget(null);
        showFeedback("success", "Session Deleted", `"${deletedTitle}" has been removed.`);
        router.refresh();
      } else {
        showFeedback("error", "Delete Failed", res?.error || "Could not delete session.");
      }
    } catch (err: any) {
      showFeedback("error", "Delete Failed", err?.message || "Error deleting session.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Live upload statistics across all staged local files
  const localMedia = mediaItems.filter((m) => m.kind === "local");
  const uploadingItems = mediaItems.filter((m) => m.status === "uploading");
  const failedItems = mediaItems.filter((m) => m.status === "error");
  const uploadedLocalCount = localMedia.filter((m) => m.status === "uploaded").length;
  const isAnyUploading = uploadingItems.length > 0;

  const totalBytes = localMedia.reduce((sum, m) => sum + (m.sizeBytes || 0), 0);
  const loadedBytes = localMedia.reduce(
    (sum, m) =>
      sum + (m.status === "uploaded" ? m.sizeBytes || 0 : m.loadedBytes || 0),
    0
  );

  const overallPercent =
    localMedia.length > 0
      ? totalBytes > 0
        ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
        : Math.round(
            localMedia.reduce((acc, m) => acc + m.progress, 0) / localMedia.length
          )
      : mediaItems.length > 0
      ? 100
      : 0;

  const filteredSessions = sessions.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (s.title || "").toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q) ||
      (s.date || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 relative">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Session Composer / Studio */}
        <div className="xl:col-span-5 xl:order-2 bg-white rounded-2xl border border-[#1D1D1D]/10 shadow-sm overflow-hidden">
          <div
            className={`px-6 py-5 border-b border-[#1D1D1D]/5 flex items-center justify-between ${
              isEditing ? "bg-[#FD630A]/5" : "bg-[#F7F3E6]/40"
            }`}
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#FD630A]">
                {isEditing ? "Editing Existing Session" : "Session Composer"}
              </span>
              <h2 className="text-lg font-bold text-[#1D1D1D]">
                {isEditing ? "Update Session & Media" : "Publish New Session"}
              </h2>
            </div>
            {isEditing && (
              <button
                type="button"
                onClick={resetForm}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D1D1D]/70 hover:text-[#FD630A] bg-white border border-[#1D1D1D]/10 px-3 py-1.5 rounded-xl transition-colors"
              >
                <RotateCcw size={13} />
                <span>Cancel</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Session Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#1D1D1D]/70">
                Session Title <span className="text-[#FD630A]">*</span>
              </label>
              <input
                type="text"
                required
                disabled={isSubmitting}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Grain Export Inspection — Lagos Port"
                className="w-full border border-[#1D1D1D]/15 rounded-xl px-4 py-2.5 text-sm font-medium text-[#1D1D1D] placeholder:text-[#1D1D1D]/35 focus:outline-none focus:border-[#FD630A] focus:ring-2 focus:ring-[#FD630A]/15 transition-all"
              />
            </div>

            {/* Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#1D1D1D]/70">
                Operation / Event Date <span className="text-[#FD630A]">*</span>
              </label>
              <input
                type="date"
                required
                disabled={isSubmitting}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-[#1D1D1D]/15 rounded-xl px-4 py-2.5 text-sm font-medium text-[#1D1D1D] focus:outline-none focus:border-[#FD630A] focus:ring-2 focus:ring-[#FD630A]/15 transition-all"
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#1D1D1D]/70">
                  Summary / Operation Log
                </label>
                <span className="text-[11px] text-[#1D1D1D]/40 font-medium">
                  {description.length} chars
                </span>
              </div>
              <textarea
                rows={4}
                disabled={isSubmitting}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe key milestones, cargo inspection details, or event highlights..."
                className="w-full border border-[#1D1D1D]/15 rounded-xl px-4 py-2.5 text-sm text-[#1D1D1D] placeholder:text-[#1D1D1D]/35 focus:outline-none focus:border-[#FD630A] focus:ring-2 focus:ring-[#FD630A]/15 leading-relaxed transition-all"
              />
            </div>

            {/* Drag & Drop Media Zone */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#1D1D1D]/70 flex items-center gap-1.5">
                  <ImageIcon size={14} className="text-[#FD630A]" />
                  <span>Photos &amp; Videos ({mediaItems.length})</span>
                </label>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowUrlInput((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FD630A] hover:underline"
                >
                  <Link2 size={12} />
                  <span>{showUrlInput ? "Hide URL Input" : "Paste Media URL"}</span>
                </button>
              </div>

              {showUrlInput && (
                <div className="flex gap-2 p-2.5 bg-[#F7F3E6]/50 rounded-xl border border-[#1D1D1D]/10">
                  <input
                    type="url"
                    value={customMediaUrl}
                    onChange={(e) => setCustomMediaUrl(e.target.value)}
                    placeholder="https://example.com/video-or-image.mp4"
                    className="flex-1 bg-white border border-[#1D1D1D]/15 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#FD630A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomUrl}
                    className="bg-[#1D1D1D] hover:bg-[#FD630A] text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors shrink-0 inline-flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>Add</span>
                  </button>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isSubmitting) setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!isSubmitting && e.dataTransfer.files?.length) {
                    addFilesToQueue(e.dataTransfer.files);
                  }
                }}
                onClick={() => {
                  if (!isSubmitting) fileInputRef.current?.click();
                }}
                className={`relative rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
                  isDragging
                    ? "border-[#FD630A] bg-[#FD630A]/10 scale-[1.01]"
                    : "border-[#1D1D1D]/15 bg-[#F7F3E6]/25 hover:border-[#FD630A]/60 hover:bg-[#F7F3E6]/50"
                } ${isSubmitting ? "opacity-60 pointer-events-none" : ""}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      addFilesToQueue(e.target.files);
                      e.target.value = "";
                    }
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-[#1D1D1D]/5 flex items-center justify-center mx-auto mb-3 text-[#FD630A]">
                  <UploadCloud size={24} />
                </div>
                <p className="text-sm font-bold text-[#1D1D1D]">
                  Drag &amp; drop photos or videos here, or{" "}
                  <span className="text-[#FD630A] underline">browse</span>
                </p>
                <p className="text-xs text-[#1D1D1D]/55 mt-1">
                  Uploads start immediately with live % progress • Supports JPG, PNG, WEBP, MP4, MOV &amp; WEBM
                </p>
              </div>

              {/* LIVE OVERALL UPLOAD PROGRESS TRACKER CARD */}
              {localMedia.length > 0 && (
                <div
                  className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                    failedItems.length > 0
                      ? "bg-red-50 border-red-200"
                      : isAnyUploading
                      ? "bg-[#FD630A]/5 border-[#FD630A]/30"
                      : "bg-emerald-50 border-emerald-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {failedItems.length > 0 ? (
                        <AlertCircle size={16} className="text-red-600 shrink-0" />
                      ) : isAnyUploading ? (
                        <Loader2 size={16} className="animate-spin text-[#FD630A] shrink-0" />
                      ) : (
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-[#1D1D1D] truncate">
                        {failedItems.length > 0
                          ? `${failedItems.length} file(s) failed — click Retry below`
                          : isAnyUploading
                          ? `Uploading media (${uploadedLocalCount}/${localMedia.length} complete)...`
                          : `Upload Successful! All ${localMedia.length} file(s) at 100%`}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-extrabold shrink-0 ${
                        failedItems.length > 0
                          ? "text-red-600"
                          : isAnyUploading
                          ? "text-[#FD630A]"
                          : "text-emerald-700"
                      }`}
                    >
                      {overallPercent}%
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-black/5">
                    <div
                      className={`h-full transition-all duration-200 rounded-full ${
                        failedItems.length > 0
                          ? "bg-red-500"
                          : isAnyUploading
                          ? "bg-[#FD630A]"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${overallPercent}%` }}
                    />
                  </div>

                  {totalBytes > 0 && (
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#1D1D1D]/60">
                      <span>
                        {formatFileSize(loadedBytes)} of {formatFileSize(totalBytes)} uploaded
                      </span>
                      <span>
                        {isAnyUploading ? "In progress..." : "Ready to publish"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Staged Media Preview Grid */}
              {mediaItems.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-[#1D1D1D]/55 font-medium">
                    <span>
                      First item is used as the <strong>Homepage Cover</strong>.
                    </span>
                    {!isSubmitting && mediaItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          mediaItems.forEach((item) => {
                            if (item.kind === "local" && item.previewUrl.startsWith("blob:")) {
                              URL.revokeObjectURL(item.previewUrl);
                            }
                          });
                          inFlightPromisesRef.current.clear();
                          setMediaItems([]);
                        }}
                        className="text-red-600 hover:underline font-semibold"
                      >
                        Clear all
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 max-h-[400px] overflow-y-auto pr-1">
                    {mediaItems.map((item, idx) => (
                      <div
                        key={item.uid}
                        className={`group relative rounded-xl border overflow-hidden bg-[#1D1D1D]/5 transition-all ${
                          idx === 0
                            ? "border-[#FD630A] ring-2 ring-[#FD630A]/20"
                            : item.status === "error"
                            ? "border-red-400 ring-2 ring-red-100"
                            : item.status === "uploaded"
                            ? "border-emerald-300"
                            : "border-[#1D1D1D]/10"
                        }`}
                      >
                        {/* Thumbnail Media */}
                        <div className="relative aspect-video bg-[#1D1D1D] overflow-hidden">
                          {item.type === "video" ? (
                            <video
                              src={item.previewUrl}
                              muted
                              playsInline
                              preload="metadata"
                              onLoadedMetadata={(e) => {
                                const vid = e.currentTarget;
                                if (vid.currentTime === 0) {
                                  vid.currentTime = 0.1;
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={item.previewUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          )}

                          {/* Top Badges */}
                          <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
                            {idx === 0 && (
                              <span className="inline-flex items-center gap-1 bg-[#FD630A] text-white text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md shadow">
                                <Star size={9} fill="white" />
                                Cover
                              </span>
                            )}
                            <span className="bg-black/70 backdrop-blur-sm text-white text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md">
                              {item.type === "video" ? "Video" : "Photo"}
                            </span>
                          </div>

                          {/* Delete Button */}
                          {!isSubmitting && (
                            <button
                              type="button"
                              onClick={() => removeMediaItem(item.uid)}
                              title="Remove file"
                              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors z-30"
                            >
                              <X size={13} />
                            </button>
                          )}

                          {/* LIVE UPLOADING % OVERLAY */}
                          {item.status === "uploading" && (
                            <div className="absolute inset-0 bg-black/70 backdrop-blur-[1px] flex flex-col items-center justify-center p-3 text-white z-20">
                              <Loader2 size={20} className="animate-spin text-[#FD630A] mb-1" />
                              <span className="text-sm font-extrabold tracking-tight">
                                Uploading {item.progress}%
                              </span>
                              {item.sizeBytes ? (
                                <span className="text-[10px] text-white/80 font-medium mt-0.5">
                                  {formatFileSize(item.loadedBytes)} / {formatFileSize(item.sizeBytes)}
                                </span>
                              ) : null}
                              <div className="w-full bg-white/25 h-2 rounded-full mt-2 overflow-hidden">
                                <div
                                  className="bg-[#FD630A] h-full transition-all duration-150 rounded-full"
                                  style={{ width: `${item.progress}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {/* UPLOADED 100% SUCCESS BADGE */}
                          {item.status === "uploaded" && (
                            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none z-10">
                              <span className="inline-flex items-center gap-1 bg-emerald-600/95 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow">
                                <CheckCircle2 size={11} />
                                <span>{item.kind === "local" ? "Uploaded 100%" : "Saved"}</span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Footer Meta & Controls */}
                        <div className="p-2 bg-white space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <p
                              className="text-[11px] font-semibold text-[#1D1D1D] truncate"
                              title={item.name}
                            >
                              {item.name}
                            </p>
                            {item.sizeBytes ? (
                              <span className="text-[10px] text-[#1D1D1D]/45 font-medium shrink-0">
                                {formatFileSize(item.sizeBytes)}
                              </span>
                            ) : null}
                          </div>

                          {item.status === "error" && (
                            <div className="flex items-center justify-between gap-1 pt-0.5">
                              <p className="text-[10px] text-red-600 font-semibold leading-tight truncate">
                                {item.errorMsg || "Upload failed"}
                              </p>
                              {item.file && (
                                <button
                                  type="button"
                                  onClick={() => startBackgroundUpload(item.uid, item.file!)}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-600 hover:bg-red-700 text-white px-2 py-0.5 rounded shrink-0"
                                >
                                  <RefreshCw size={10} />
                                  <span>Retry</span>
                                </button>
                              )}
                            </div>
                          )}

                          {!isSubmitting && mediaItems.length > 1 && (
                            <div className="flex items-center justify-between pt-1 border-t border-[#1D1D1D]/5">
                              {idx > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setAsCover(idx)}
                                  className="text-[10px] font-bold text-[#FD630A] hover:underline"
                                >
                                  Set as Cover
                                </button>
                              ) : (
                                <span className="text-[10px] font-semibold text-emerald-700">
                                  Featured
                                </span>
                              )}

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveItem(idx, -1)}
                                  className="p-1 rounded hover:bg-[#1D1D1D]/5 disabled:opacity-25 text-[#1D1D1D]"
                                  title="Move earlier"
                                >
                                  <ChevronLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === mediaItems.length - 1}
                                  onClick={() => moveItem(idx, 1)}
                                  className="p-1 rounded hover:bg-[#1D1D1D]/5 disabled:opacity-25 text-[#1D1D1D]"
                                  title="Move later"
                                >
                                  <ChevronRight size={13} />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* INLINE SUCCESS / ERROR BANNER RIGHT ABOVE THE SUBMIT BUTTON */}
            {notice && (
              <div
                className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                  notice.type === "success"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                    : "bg-red-50 border-red-300 text-red-950"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {notice.type === "success" ? (
                    <CheckCircle2 size={19} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={19} className="text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold uppercase tracking-wider">
                      {notice.title}
                    </p>
                    <p className="text-xs font-medium opacity-90 leading-relaxed">
                      {notice.message}
                    </p>
                    {notice.type === "success" && (
                      <Link
                        href="/sessions"
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline pt-0.5"
                      >
                        <span>View on Public Page</span>
                        <ExternalLink size={12} />
                      </Link>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="opacity-60 hover:opacity-100 p-1"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || failedItems.length > 0}
              className="w-full bg-[#FD630A] hover:bg-[#e05304] disabled:opacity-65 disabled:cursor-not-allowed text-white py-3.5 px-6 rounded-xl text-sm font-bold shadow-lg shadow-[#FD630A]/15 transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>
                    {submitPhase ||
                      (isAnyUploading
                        ? `Uploading ${overallPercent}% & Publishing...`
                        : "Publishing Session...")}
                  </span>
                </>
              ) : isAnyUploading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>
                    Uploading Media ({overallPercent}%) — Click to Publish When Done
                  </span>
                </>
              ) : (
                <span>
                  {isEditing
                    ? `Save Session Changes (${mediaItems.length} media)`
                    : `Publish Session (${mediaItems.length} media)`}
                </span>
              )}
            </button>
          </form>
        </div>

        {/* Left: Existing Sessions Feed */}
        <div className="xl:col-span-7 xl:order-1 space-y-4">
          <div className="bg-white rounded-2xl border border-[#1D1D1D]/10 p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#1D1D1D]">
                  Published Sessions ({sessions.length})
                </h2>
                <p className="text-xs text-[#1D1D1D]/55 mt-0.5">
                  Click any thumbnail to preview media, or click Edit to modify details and attachments.
                </p>
              </div>

              {sessions.length > 0 && (
                <div className="relative w-full sm:w-60">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1D1D1D]/40"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search sessions..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium border border-[#1D1D1D]/15 rounded-xl focus:outline-none focus:border-[#FD630A]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-4">
              {filteredSessions.map((session) => {
                const rawMedia = Array.isArray(session.media_urls) ? session.media_urls : [];
                const media: Array<{ url: string; type: MediaItemType }> = rawMedia.map(
                  (m: any) => ({
                    url: m?.url || "",
                    type:
                      m?.type === "video" || detectMediaType(m?.url || "") === "video"
                        ? "video"
                        : "image",
                  })
                );
                const isActiveEdit = isEditing && editId === session.id;

                return (
                  <div
                    key={session.id}
                    className={`p-5 rounded-2xl border transition-all ${
                      isActiveEdit
                        ? "border-[#FD630A] bg-[#FD630A]/[0.03] ring-2 ring-[#FD630A]/15"
                        : "border-[#1D1D1D]/10 hover:border-[#1D1D1D]/20 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D1D1D]/70 bg-[#F7F3E6] px-3 py-1 rounded-full">
                            <Calendar size={12} className="text-[#FD630A]" />
                            <span>{session.date}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1D]/60 bg-[#1D1D1D]/5 px-3 py-1 rounded-full">
                            <Film size={12} className="text-[#FD630A]" />
                            <span>
                              {media.length} {media.length === 1 ? "media item" : "media items"}
                            </span>
                          </span>
                          {isActiveEdit && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FD630A] bg-[#FD630A]/10 px-2.5 py-1 rounded-full">
                              Currently Editing
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-lg text-[#1D1D1D] leading-snug">
                          {session.title}
                        </h3>

                        {session.description && (
                          <p className="text-sm text-[#1D1D1D]/70 line-clamp-2 leading-relaxed whitespace-pre-line">
                            {session.description}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-row items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(session)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D1D1D] hover:text-[#FD630A] bg-[#F7F3E6]/70 hover:bg-[#FD630A]/10 px-3.5 py-2 rounded-xl border border-[#1D1D1D]/10 hover:border-[#FD630A]/30 transition-colors"
                        >
                          <Edit3 size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(session)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-white bg-red-50 hover:bg-red-600 px-3 py-2 rounded-xl border border-red-100 transition-colors"
                          title="Delete Session"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Rich Media Thumbnail Strip */}
                    {media.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 pt-4 mt-4 border-t border-[#1D1D1D]/5">
                        {media.slice(0, 5).map((m, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={() =>
                              setLightbox({
                                title: session.title,
                                items: media,
                                index: idx,
                              })
                            }
                            className="group relative aspect-video rounded-xl bg-[#1D1D1D] border border-[#1D1D1D]/10 overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#FD630A]"
                          >
                            {m.type === "video" ? (
                              <>
                                <video
                                  src={m.url}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  onLoadedMetadata={(e) => {
                                    const vid = e.currentTarget;
                                    if (vid.currentTime === 0) vid.currentTime = 0.1;
                                  }}
                                  className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                                  <span className="w-7 h-7 rounded-full bg-white/90 text-[#FD630A] flex items-center justify-center shadow">
                                    <Play size={12} fill="currentColor" className="ml-0.5" />
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <img
                                  src={m.url}
                                  alt=""
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors">
                                  <Eye
                                    size={15}
                                    className="text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                  />
                                </div>
                              </>
                            )}

                            {idx === 0 && (
                              <span className="absolute top-1.5 left-1.5 bg-[#FD630A] text-white text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded">
                                Cover
                              </span>
                            )}

                            {idx === 4 && media.length > 5 && (
                              <div className="absolute inset-0 bg-black/70 text-white text-xs font-extrabold flex items-center justify-center">
                                +{media.length - 5} more
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredSessions.length === 0 && (
                <div className="text-center py-14 px-6 text-[#1D1D1D]/55 border-2 border-dashed border-[#1D1D1D]/10 rounded-2xl space-y-2">
                  <Film className="mx-auto text-[#FD630A]/60" size={32} />
                  <p className="font-bold text-[#1D1D1D]">
                    {searchQuery ? "No matching sessions found" : "No sessions published yet"}
                  </p>
                  <p className="text-xs">
                    {searchQuery
                      ? "Try clearing your search filter."
                      : "Use the Session Composer panel to upload photos or videos and publish your first session."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FLOATING BOTTOM-RIGHT UPLOAD PROGRESS & COMPLETION WIDGET (Always in viewport!) */}
      {(isAnyUploading || isSubmitting || notice) && (
        <div className="fixed bottom-6 right-6 z-[190] w-[calc(100vw-3rem)] max-w-sm bg-white rounded-2xl shadow-2xl border border-[#1D1D1D]/15 overflow-hidden">
          {isAnyUploading || isSubmitting ? (
            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Loader2 size={18} className="animate-spin text-[#FD630A] shrink-0" />
                  <span className="text-xs font-extrabold text-[#1D1D1D] truncate">
                    {submitPhase ||
                      `Uploading ${uploadedLocalCount + 1} of ${localMedia.length} file(s)...`}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-[#FD630A] shrink-0">
                  {overallPercent}%
                </span>
              </div>
              <div className="w-full h-2 bg-[#1D1D1D]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FD630A] transition-all duration-200 rounded-full"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
              {totalBytes > 0 && (
                <p className="text-[11px] text-[#1D1D1D]/55 font-medium">
                  {formatFileSize(loadedBytes)} / {formatFileSize(totalBytes)} transferred
                </p>
              )}
            </div>
          ) : notice ? (
            <div
              className={`p-4 flex items-start justify-between gap-3 ${
                notice.type === "success"
                  ? "bg-emerald-600 text-white"
                  : "bg-red-600 text-white"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {notice.type === "success" ? (
                  <CheckCircle2 size={20} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider">
                    {notice.title}
                  </p>
                  <p className="text-xs text-white/90 leading-snug">{notice.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-white/75 hover:text-white p-1"
              >
                <X size={16} />
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#1D1D1D]/10 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <Trash2 size={20} />
              </div>
              <h3 className="text-lg font-bold text-[#1D1D1D]">Delete Session?</h3>
              <p className="text-sm text-[#1D1D1D]/65 leading-relaxed">
                Are you sure you want to permanently delete{" "}
                <strong className="text-[#1D1D1D]">&ldquo;{deleteTarget.title}&rdquo;</strong>? This
                will remove it from both the homepage and the public sessions gallery.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#1D1D1D]/70 hover:bg-[#1D1D1D]/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors inline-flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete Session</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Media Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[210] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightbox(null)}
        >
          <div
            className="w-full max-w-5xl flex items-center justify-between text-white mb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold">{lightbox.title}</p>
              <p className="text-xs text-white/60">
                Item {lightbox.index + 1} of {lightbox.items.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div
            className="relative w-full max-w-5xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.items[lightbox.index]?.type === "video" ? (
              <video
                key={lightbox.items[lightbox.index].url}
                src={lightbox.items[lightbox.index].url}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            ) : (
              <img
                src={lightbox.items[lightbox.index]?.url}
                alt={lightbox.title}
                className="w-full h-full object-contain"
              />
            )}

            {lightbox.items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.items.length) % prev.items.length,
                          }
                        : null
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-[#FD630A] text-white transition-colors"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index + 1) % prev.items.length }
                        : null
                    )
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-[#FD630A] text-white transition-colors"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

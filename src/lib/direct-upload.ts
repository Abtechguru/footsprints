"use client";

import { createSessionMediaUploadUrl } from "@/app/actions";

export interface UploadProgressInfo {
  percent: number;
  loadedBytes: number;
  totalBytes: number;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Uploads a File directly from the browser to Supabase Storage using a signed URL
 * and reports real-time byte-level percentage progress (0 -> 100%).
 */
export async function uploadFileDirectWithProgress(
  file: File,
  onProgress: (info: UploadProgressInfo) => void,
  folder: string = "uploads"
): Promise<{ publicUrl: string; mediaType: "image" | "video" }> {
  onProgress({ percent: 1, loadedBytes: 0, totalBytes: file.size });

  const signed = await createSessionMediaUploadUrl(
    file.name,
    file.type || "application/octet-stream",
    folder
  );

  if (!signed.success || !signed.signedUrl || !signed.publicUrl) {
    throw new Error(signed.error || `Could not start upload for "${file.name}"`);
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signed.signedUrl!, true);
    xhr.setRequestHeader("x-upsert", "true");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
        onProgress({
          percent: pct,
          loadedBytes: event.loaded,
          totalBytes: event.total,
        });
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress({
          percent: 100,
          loadedBytes: file.size,
          totalBytes: file.size,
        });
        resolve();
      } else {
        let message = `Upload failed (HTTP ${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.message || parsed?.error) {
            message = parsed.message || parsed.error;
          }
        } catch {
          // ignore JSON parse failure
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error during upload. Please check your connection."));
    };

    const fd = new FormData();
    fd.append("cacheControl", "3600");
    fd.append("", file);
    xhr.send(fd);
  });

  return {
    publicUrl: signed.publicUrl,
    mediaType: signed.mediaType || "image",
  };
}

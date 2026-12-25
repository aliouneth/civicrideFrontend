import { ALL_SAFETY_QUESTIONS } from "./safetyChecklist";

export { ALL_SAFETY_QUESTIONS, SAFETY_CATEGORIES } from "./safetyChecklist";
export type { SafetyCategory, SafetyQuestion } from "./safetyChecklist";

export interface SafetyDefect {
  id: string;
  inspection_id: string;
  driver_id: number;
  question_id: string;
  question_text: string;
  failure_note: string | null;
  status: "OPEN" | "RESOLVED";
  review_status: string | null;
  resolution_photo_url: string | null;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string | null;
}

export interface SafetyStatus {
  hasPassedToday: boolean;
  openDefects: SafetyDefect[];
  requiresResolution: boolean;
  requiresInspection: boolean;
  blocked: boolean;
  passed_at: string | null;
  timezone: string;
  questions?: unknown[];
}

/** Shrink camera/file images before uploading to keep mobile data small. */
export async function compressImageFile(file: File, maxEdge = 1600, quality = 0.8): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/heic" || file.type === "image/heif") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function captureCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 },
    );
  });
}

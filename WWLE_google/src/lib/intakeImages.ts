import { deleteFile, existingFileUrl, uploadFile } from "@/lib/fileClient";
import { INTAKE_FOLDER } from "@/lib/storagePaths";

export const ACCEPTED_INTAKE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export function extensionFor(file: File): string | null {
  if (file.type === "image/png") return "png";
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/webp") return "webp";
  return null;
}

/** Uploads one intake image and returns its storage path (admin only, enforced by the /api/files route). */
export async function uploadIntakeFile(userId: string, file: File): Promise<string> {
  const extension = extensionFor(file);
  if (!extension) throw new Error("Only PNG, JPG or WebP images can be uploaded.");
  // The user id is "<role>:<name>" (or an email), and the server only accepts
  // letters, digits, dots, dashes and underscores in a storage path.
  const safeUser = userId.replace(/[^A-Za-z0-9._-]/g, "_") || "user";
  const path = `intake/${safeUser}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  await uploadFile(INTAKE_FOLDER, path, file);
  return path;
}

export async function signedIntakeUrl(path: string): Promise<string | null> {
  return existingFileUrl(INTAKE_FOLDER, path);
}

export async function deleteIntakeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await Promise.all(
    paths.map((p) =>
      deleteFile(INTAKE_FOLDER, p).catch((error) =>
        console.error("Failed to remove intake file", p, error),
      ),
    ),
  );
}

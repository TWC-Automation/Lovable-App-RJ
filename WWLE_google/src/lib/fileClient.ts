// Browser side of /api/files (see routes/api/files/$.ts).
import { idToken } from "@/integrations/firebase/client";
import { objectPath } from "@/lib/storagePaths";

const urlFor = (folder: string, path: string) =>
  `/api/files/${objectPath(folder, path).split("/").map(encodeURIComponent).join("/")}`;

/** URL an <img> or fetch() can use (the session token rides in ?t=). */
export async function fileUrl(folder: string, path: string): Promise<string> {
  const token = await idToken();
  if (!token) throw new Error("Your session expired — sign in again.");
  return `${urlFor(folder, path)}?t=${encodeURIComponent(token)}`;
}

/** Like fileUrl, but null when the file does not exist (or cannot be read). */
export async function existingFileUrl(folder: string, path: string): Promise<string | null> {
  try {
    const url = await fileUrl(folder, path);
    const res = await fetch(url, { method: "HEAD" });
    return res.ok ? url : null;
  } catch {
    return null;
  }
}

export async function uploadFile(folder: string, path: string, file: Blob): Promise<void> {
  const token = await idToken();
  if (!token) throw new Error("Your session expired — sign in again.");
  const res = await fetch(urlFor(folder, path), {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || "Upload failed.");
}

export async function deleteFile(folder: string, path: string): Promise<void> {
  const token = await idToken();
  if (!token) throw new Error("Your session expired — sign in again.");
  const res = await fetch(urlFor(folder, path), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || "Delete failed.");
}

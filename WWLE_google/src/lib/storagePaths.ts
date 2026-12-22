// Both former Supabase buckets now live as top-level folders in the project's
// default Cloud Storage for Firebase bucket. Database rows keep the same
// bucket-relative paths they always had; these helpers add the folder.
export const KPI_FOLDER = "kpi-images";
export const INTAKE_FOLDER = "initiative-intake";

export function objectPath(folder: string, path: string): string {
  return `${folder}/${path.replace(/^\/+/, "")}`;
}

/** Legacy Supabase public URL -> bucket-relative path ("" when not one). */
export function legacyStoragePath(url: string, folder: string): string | null {
  const marker = `/object/public/${folder}/`;
  const idx = url.indexOf(marker);
  if (idx !== -1) return url.slice(idx + marker.length);
  const signMarker = `/object/sign/${folder}/`;
  const sIdx = url.indexOf(signMarker);
  if (sIdx !== -1) return url.slice(sIdx + signMarker.length).split("?")[0];
  return null;
}

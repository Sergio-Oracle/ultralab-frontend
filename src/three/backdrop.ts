import type { LabId } from "../labs/kit";

/** Fond du laboratoire : réglable par l'utilisateur, mémorisé sur son poste. */
export type BackdropKind = "salle" | "uni" | "quadrille" | "image";

export interface Backdrop {
  kind: BackdropKind;
  /** Salle de TP choisie : un domaine, ou « auto » (la salle du dernier instrument posé). */
  room: LabId | "auto";
  /** Couleur du fond (uni, quadrillé), au format #rrggbb. */
  color: string;
  /** Image choisie par l'utilisateur (adresse de données), pour kind = "image". */
  image?: string;
}

export const DEFAULT_BACKDROP: Backdrop = { kind: "salle", room: "auto", color: "#eef3f7" };

const ROOMS: readonly string[] = ["auto", "robotique", "physique", "spatial", "chimie", "biologie", "archeologie", "informatique", "telecoms", "reseaux", "cybersecurite", "batiment"];

/** Couleurs proposées d'office : toutes claires, pour bien voir la main et le matériel. */
export const BACKDROP_COLORS: { name: string; color: string }[] = [
  { name: "Blanc", color: "#ffffff" },
  { name: "Gris clair", color: "#e6ebef" },
  { name: "Bleu pâle", color: "#dde8f2" },
  { name: "Vert d'eau", color: "#dcebe6" },
  { name: "Sable", color: "#efe8da" },
  { name: "Gris foncé", color: "#3a4650" },
];

const KEY = "ultralab.fond";
const OLD_KEY = "spatial.fond"; // ancien nom (avant UltraLab) : lu une fois pour garder le choix de l'utilisateur

export function loadBackdrop(): Backdrop {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (!raw) return DEFAULT_BACKDROP;
    const b = JSON.parse(raw) as Partial<Backdrop>;
    const kinds: BackdropKind[] = ["salle", "uni", "quadrille", "image"];
    if (!b.kind || !kinds.includes(b.kind)) return DEFAULT_BACKDROP;
    const color = typeof b.color === "string" && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : DEFAULT_BACKDROP.color;
    const image = typeof b.image === "string" && b.image.startsWith("data:image/") ? b.image : undefined;
    const room = (typeof b.room === "string" && ROOMS.includes(b.room) ? b.room : "auto") as Backdrop["room"];
    return { kind: b.kind === "image" && !image ? "salle" : b.kind, room, color, image };
  } catch {
    return DEFAULT_BACKDROP;
  }
}

export function saveBackdrop(b: Backdrop): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    // quota dépassé (image trop lourde) : le fond reste appliqué pour la session, sans être mémorisé
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...b, image: undefined, kind: b.kind === "image" ? "salle" : b.kind }));
    } catch {
      /* stockage indisponible */
    }
  }
}

/** Réduit une image choisie à 1920 px de large au plus (JPEG) : léger à mémoriser et à afficher. */
export async function imageToDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1920 / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.82);
}

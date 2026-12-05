/** Lentille mince, optique géométrique (rayons paraxiaux). Distances en cm ; f > 0 convergente, f < 0 divergente. */
export interface Image {
  /** Position de l'image par rapport à la lentille (> 0 : côté opposé à l'objet) ; null si l'image est rejetée à l'infini. */
  di: number | null;
  /** Grandissement transversal (< 0 : image renversée). */
  m: number | null;
  real: boolean;
}

/** 1/f = 1/do + 1/di (do : distance objet-lentille, positive pour un objet réel). */
export function image(f: number, d: number): Image {
  if (Math.abs(d - f) < 1e-9) return { di: null, m: null, real: false };
  const di = (f * d) / (d - f);
  return { di, m: -di / d, real: di > 0 };
}

/** Vergence en dioptries (f en cm). */
export const vergence = (f: number) => 100 / f;

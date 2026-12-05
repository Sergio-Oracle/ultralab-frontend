/** Vase / amphore définie par quelques rayons, avec mesure de la capacité (volume intérieur) et de la masse d'argile. Longueurs en cm. */
export interface AmphoraShape {
  height: number;
  base: number; // rayon au pied
  belly: number; // rayon maximal (panse)
  bellyAt: number; // hauteur relative de la panse, 0–1
  neck: number; // rayon au col
  lip: number; // rayon à la lèvre
  wall: number; // épaisseur de la paroi
}

/** Rayon extérieur à la hauteur y (cm), par interpolation cubique d'Hermite entre les cinq repères. */
export function radiusAt(s: AmphoraShape, y: number): number {
  const ys = [0, s.bellyAt * s.height, (s.bellyAt + (1 - s.bellyAt) * 0.7) * s.height, s.height];
  const rs = [s.base, s.belly, s.neck, s.lip];
  const yy = Math.max(0, Math.min(s.height, y));
  let i = 0;
  while (i < ys.length - 2 && yy > ys[i + 1]) i++;
  const slope = (k: number) => {
    const a = Math.max(0, k - 1);
    const b = Math.min(ys.length - 1, k + 1);
    return (rs[b] - rs[a]) / (ys[b] - ys[a] || 1);
  };
  const h = ys[i + 1] - ys[i] || 1;
  const t = (yy - ys[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const r =
    (2 * t3 - 3 * t2 + 1) * rs[i] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * rs[i + 1] + (t3 - t2) * h * slope(i + 1);
  return Math.max(0.2, r);
}

export interface AmphoraMeasures {
  capacityL: number;
  clayKg: number;
  maxDiameter: number;
}

const CLAY_G_CM3 = 1.9;
export function measureAmphora(s: AmphoraShape, steps = 400): AmphoraMeasures {
  const dy = s.height / steps;
  let inner = 0;
  let clay = 0;
  let rmax = 0;
  for (let i = 0; i < steps; i++) {
    const r = radiusAt(s, (i + 0.5) * dy);
    const ri = Math.max(0, r - s.wall);
    inner += Math.PI * ri * ri * dy;
    clay += Math.PI * (r * r - ri * ri) * dy;
    rmax = Math.max(rmax, r);
  }
  // le fond est plein sur une épaisseur de paroi
  clay += Math.PI * Math.pow(radiusAt(s, 0), 2) * s.wall;
  return { capacityL: inner / 1000, clayKg: (clay * CLAY_G_CM3) / 1000, maxDiameter: 2 * rmax };
}

/** Volume de liquide (litres) pour un remplissage jusqu'à la hauteur `level` (cm). */
export function volumeUpTo(s: AmphoraShape, level: number, steps = 400): number {
  const top = Math.max(0, Math.min(s.height, level));
  const dy = top / steps;
  let v = 0;
  for (let i = 0; i < steps; i++) {
    const ri = Math.max(0, radiusAt(s, (i + 0.5) * dy) - s.wall);
    v += Math.PI * ri * ri * dy;
  }
  return v / 1000;
}

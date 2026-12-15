/** Datation au carbone 14. */
export const HALF_LIFE = 5730; // années
export const fractionLeft = (ageYears: number) => Math.pow(0.5, ageYears / HALF_LIFE);
export const ageFromFraction = (f: number) => (f <= 0 ? Infinity : (-Math.log(f) / Math.LN2) * HALF_LIFE);
/** Incertitude de l'âge (années) pour une mesure de `counts` désintégrations comptées (loi de Poisson), fraction f. */
export const ageUncertainty = (counts: number) => (HALF_LIFE / Math.LN2) * (1 / Math.sqrt(Math.max(1, counts)));
/** Plus vieil âge mesurable : au-delà de 10 demi-vies, il reste moins de 0,1 % du carbone 14. */
export const limitAge = () => 10 * HALF_LIFE;

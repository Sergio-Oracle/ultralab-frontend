/**
 * File d'attente d'un routeur (vague E9) : arrivées de Poisson (taux λ), service exponentiel (taux μ), un seul serveur,
 * tampon de K paquets au plus (ou illimité). La théorie est exacte (M/M/1 et M/M/1/K) ; l'instrument fait tourner une
 * VRAIE simulation à événements discrets (graine choisie) : les mesures fluctuent autour de la théorie, d'autant plus
 * que la durée est courte, et le démarrage à vide biaise les mesures de courte durée.
 */
import { rng } from "./metrology";

/** Capacité du système (paquet en service compris). 0 = illimitée. */
export const CAPACITES = [5, 10, 20, 50, 0] as const;
export const capaciteNom = (k: number) => (k === 0 ? "Tampon illimité" : `Au plus ${k} paquets dans le routeur`);
export interface QSetup { lam: number; mu: number; K: number; T: number; graine: number }

export interface Theorie {
  /** Vrai si le régime permanent existe (toujours vrai avec un tampon fini). */
  stable: boolean;
  rho: number;
  /** Nombre moyen de paquets dans le routeur. */
  L: number;
  /** Temps moyen de séjour (s) d'un paquet accepté. */
  W: number;
  /** Probabilité que le routeur soit occupé. */
  util: number;
  /** Probabilité de perte d'un paquet qui arrive. */
  perte: number;
  /** Débit des paquets acceptés (paquets/s). */
  debit: number;
  /** Probabilité de n paquets dans le routeur, n = 0 … (tronquée). */
  pn: number[];
}

/** Régime permanent exact. `K` = 0 : tampon illimité (stable seulement si ρ < 1). */
export function theorie(lam: number, mu: number, K: number): Theorie {
  const rho = lam / mu;
  if (K === 0) {
    if (rho >= 1) return { stable: false, rho, L: NaN, W: NaN, util: 1, perte: 0, debit: mu, pn: [] };
    const pn = Array.from({ length: 40 }, (_, n) => (1 - rho) * rho ** n);
    return { stable: true, rho, L: rho / (1 - rho), W: 1 / (mu - lam), util: rho, perte: 0, debit: lam, pn };
  }
  const w = Array.from({ length: K + 1 }, (_, n) => rho ** n);
  const Z = w.reduce((a, b) => a + b, 0);
  const pn = w.map((x) => x / Z);
  const L = pn.reduce((a, p, n) => a + n * p, 0);
  const perte = pn[K];
  const debit = lam * (1 - perte);
  return { stable: true, rho, L, W: L / debit, util: 1 - pn[0], perte, debit, pn };
}

export interface Mesures {
  /** Durée simulée (s). */
  T: number;
  arrives: number;
  perdus: number;
  servis: number;
  /** Nombre moyen de paquets dans le routeur, moyenné sur le temps. */
  L: number;
  /** Temps de séjour moyen des paquets servis (s). */
  W: number;
  /** Fraction du temps où le routeur est occupé. */
  util: number;
  /** Fraction du temps passé avec n paquets dans le routeur. */
  hist: number[];
  /** Nombre de paquets présents à la fin. */
  restant: number;
  /** Les 20 premières secondes : instants et nombre de paquets dans le routeur après chaque événement. */
  trace: { t: number; n: number }[];
}

/** Graines voisines → suites sans rapport entre elles (mélange des bits). */
const melange = (g: number) => {
  let h = Math.imul(g ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

export function simuler(s: QSetup): Mesures {
  const rand = rng(melange(s.graine));
  const expo = (taux: number) => -Math.log(1 - rand()) / taux;
  const cap = s.K === 0 ? Infinity : s.K;
  const arrivees: number[] = []; // instants d'arrivée des paquets présents (file FIFO ; tête = paquet en service)
  let tete = 0;
  let t = 0, nPrec = 0, aire = 0, occ = 0;
  let nextA = expo(s.lam), nextD = Infinity;
  const hist: number[] = [];
  let arrives = 0, perdus = 0, servis = 0, sejour = 0;
  const trace: { t: number; n: number }[] = [{ t: 0, n: 0 }];
  const avancer = (to: number) => {
    const dt = to - t, n = arrivees.length - tete;
    aire += n * dt;
    if (n > 0) occ += dt;
    hist[n] = (hist[n] ?? 0) + dt;
    t = to;
  };
  while (true) {
    const ev = Math.min(nextA, nextD);
    if (ev > s.T) { avancer(s.T); break; }
    avancer(ev);
    if (nextA <= nextD) {
      arrives++;
      if (arrivees.length - tete >= cap) perdus++;
      else {
        arrivees.push(t);
        if (arrivees.length - tete === 1) nextD = t + expo(s.mu);
      }
      nextA = t + expo(s.lam);
    } else {
      sejour += t - arrivees[tete];
      tete++;
      servis++;
      nextD = arrivees.length - tete > 0 ? t + expo(s.mu) : Infinity;
    }
    nPrec = arrivees.length - tete;
    if (t <= 20) trace.push({ t, n: nPrec });
  }
  return {
    T: s.T, arrives, perdus, servis,
    L: aire / s.T, W: servis ? sejour / servis : 0, util: occ / s.T,
    hist: hist.map((x) => (x ?? 0) / s.T), restant: arrivees.length - tete, trace,
  };
}

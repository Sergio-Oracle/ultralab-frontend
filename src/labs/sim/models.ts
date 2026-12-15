import { addresses, Cache, PATTERNS } from "./cache";
import { filter, type Packet, type Rule } from "./firewall";
import { hamming } from "./sha256";
import { sha256 } from "./sha256";
import { caesar, vigenere } from "./classic";
import { solve, warren } from "./truss";
import { R as RGAS } from "./gas";
import { ageFromFraction, ageUncertainty, fractionLeft } from "./carbon";
import type { Stage } from "./rocket";

export const GENO = ["AA", "Aa", "aa"];

export const GENO_B = ["BB", "Bb", "bb"];

export const STAGE1 = { dry: 3000, fuel: 40000, isp: 290 };

export const STAGE2 = { dry: 800, fuel: 9000, isp: 345, thrust: 120e3 };

export const MESSAGES = ["bonjour", "Bonjour", "bonjour.", "ultralab", "mot de passe", "123456"];

export const PLAIN = "La cryptographie est l'art de proteger les messages en les rendant illisibles pour ceux qui ne possedent pas la cle de chiffrement utilisee par les deux correspondants";

export const RULES: Rule[] = [
  { action: "ACCEPT", proto: "tcp", src: "any", dst: "10.0.0.10", dport: 443, label: "HTTPS vers le serveur web" },
  { action: "ACCEPT", proto: "tcp", src: "192.168.1.0/24", dst: "10.0.0.10", dport: 22, label: "SSH depuis le réseau d'administration" },
  { action: "DROP", proto: "any", src: "203.0.113.0/24", dst: "any", dport: "any", label: "réseau hostile" },
  { action: "ACCEPT", proto: "icmp", src: "any", dst: "any", dport: "any", label: "ping autorisé" },
];

export const PACKETS: Packet[] = [
  { name: "Visiteur → site web (HTTPS)", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.10", dport: 443 },
  { name: "Administrateur → SSH", proto: "tcp", src: "192.168.1.20", dst: "10.0.0.10", dport: 22 },
  { name: "Inconnu → SSH", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.10", dport: 22 },
  { name: "Attaquant (réseau hostile) → HTTPS", proto: "tcp", src: "203.0.113.50", dst: "10.0.0.10", dport: 443 },
  { name: "Scan de la base de données", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.20", dport: 3306 },
  { name: "Ping depuis Internet", proto: "icmp", src: "198.51.100.7", dst: "10.0.0.10", dport: 0 },
  { name: "Réponse à une navigation sortante", proto: "tcp", src: "93.184.216.34", dst: "10.0.0.55", dport: 51234, established: true },
  { name: "Trafic UDP DNS vers le serveur", proto: "udp", src: "198.51.100.7", dst: "10.0.0.10", dport: 53 },
];

export const OBST = [{ x: 0.8, y: 0.3, r: 0.25 }, { x: -0.6, y: -0.5, r: 0.3 }, { x: 0.2, y: -1.1, r: 0.2 }];

export const HALF = 1.6;


export function kOf(v: Record<string, number>) {
  return 0.05 * Math.exp((-v.Ea * 1000 / RGAS) * (1 / v.T - 1 / 300));
}

export function measure(v: Record<string, number>) {
  const f = fractionLeft(v.age);
  const meas = f + (v.pol / 100) * (1 - f); // l'ajout de carbone récent remonte la fraction
  const ageM = meas < 0.001 ? Infinity : ageFromFraction(meas);
  return { f, meas, ageM, unc: ageUncertainty(v.counts) * (1 / Math.max(0.02, meas)) * 0.5 };
}

export function parents(v: Record<string, number>): [string, string] {
  return v.two === 1 ? [GENO[v.p1a] + GENO_B[v.p1b], GENO[v.p2a] + GENO_B[v.p2b]] : [GENO[v.p1a], GENO[v.p2a]];
}

export function rocketOf(v: Record<string, number>): Stage[] {
  const s1: Stage = { ...STAGE1, thrust: v.thrust * 1e3 };
  return v.stages === 0 ? [{ ...s1, fuel: s1.fuel + STAGE2.fuel + STAGE2.dry - 200, dry: s1.dry }] : [s1, STAGE2];
}

export function runCache(v: Record<string, number>) {
  const size = 2048 * 2 ** v.size;
  const block = 32 * 2 ** v.block;
  const ways = 2 ** v.ways;
  const cache = new Cache({ sizeBytes: size, blockBytes: block, ways });
  const adr = addresses(PATTERNS[v.pattern], 6000);
  const curve: number[] = [];
  adr.forEach((a, i) => {
    cache.access(a);
    if ((i + 1) % 100 === 0) curve.push(cache.hitRate);
  });
  return { cache, curve };
}

export function rulesOf(v: Record<string, number>): Rule[] {
  const r = RULES.filter((x) => x.proto !== "icmp" || v.icmp === 1);
  const hostile = r.find((x) => x.label === "réseau hostile")!;
  const rest = r.filter((x) => x !== hostile);
  return v.order === 0 ? [hostile, ...rest] : [...rest, hostile];
}

export function judge(v: Record<string, number>) {
  return PACKETS.map((p) => filter(rulesOf(v), v.policy === 0 ? "DROP" : "ACCEPT", p, v.state === 1));
}

export function hashes(v: Record<string, number>) {
  const bytes = new TextEncoder().encode(MESSAGES[v.msg]);
  const flip = Uint8Array.from(bytes);
  if (v.bit > 0 && Math.floor((v.bit - 1) / 8) < flip.length) flip[Math.floor((v.bit - 1) / 8)] ^= 1 << ((v.bit - 1) % 8);
  const a = sha256(bytes);
  const b = sha256(flip);
  return { a, b, diff: hamming(a, b) };
}

export function cipher(v: Record<string, number>) {
  return v.mode === 0 ? caesar(PLAIN, v.shift) : vigenere(PLAIN, "SECRET");
}

export function truss(v: Record<string, number>) {
  const t = warren(v.panels, 12, v.h);
  const nb = t.nodes.length;
  const loads = Array.from({ length: nb }, () => [0, 0] as [number, number]);
  // la charge est appliquée au nœud inférieur le plus proche de la position (0..10 → 0..panneaux)
  const node = Math.min(v.panels, Math.max(0, Math.round((v.pos / 10) * v.panels)));
  loads[node] = [0, -v.load * 1000];
  return { t, s: solve(t, loads), load: v.load, node };
}

import { gametes } from "./genetics";
/** Cases de l'échiquier de Punnett : une case par descendant, avec le caractère dominant ou non de chaque gène. */
export function punnettCells(v: Record<string, number>): { n: number; two: boolean; cells: { a: boolean; b: boolean }[] } {
  const [p1, p2] = parents(v);
  const g1 = gametes(p1);
  const g2 = gametes(p2);
  const cells: { a: boolean; b: boolean }[] = [];
  for (const y of g2) for (const x of g1) {
    const geneDom = (k: number) => x[k] === x[k].toUpperCase() || y[k] === y[k].toUpperCase();
    cells.push({ a: geneDom(0), b: p1.length > 2 ? geneDom(1) : true });
  }
  return { n: g1.length, two: p1.length > 2, cells };
}

/** Commutateur Ethernet : apprentissage des adresses MAC, inondation, VLAN. */
export interface Frame {
  src: number; // hôte émetteur (1..n)
  dst: number; // hôte destinataire, 0 = diffusion (FF:FF:FF:FF:FF:FF)
}

export interface Switch {
  /** Table d'adresses : hôte → port (ici l'hôte k est branché au port k). */
  table: Map<number, number>;
  /** VLAN de chaque port (indice = port - 1). */
  vlan: number[];
}

export type Action = "commutation" | "inondation" | "diffusion" | "filtrage";

export interface Result {
  action: Action;
  /** Ports qui reçoivent la trame. */
  out: number[];
  learned: boolean;
}

export const newSwitch = (nPorts: number, split: boolean): Switch => ({
  table: new Map(),
  vlan: Array.from({ length: nPorts }, (_, i) => (split && i >= nPorts / 2 ? 20 : 10)),
});

/** Traite une trame : apprend le port source, puis commute, inonde ou diffuse, sans jamais sortir du VLAN d'entrée. */
export function forward(sw: Switch, f: Frame): Result {
  const n = sw.vlan.length;
  const v = sw.vlan[f.src - 1];
  const learned = sw.table.get(f.src) !== f.src;
  sw.table.set(f.src, f.src);
  const sameVlan = (p: number) => p !== f.src && sw.vlan[p - 1] === v;
  const all = Array.from({ length: n }, (_, i) => i + 1).filter(sameVlan);
  if (f.dst === 0) return { action: "diffusion", out: all, learned };
  if (f.dst === f.src) return { action: "filtrage", out: [], learned };
  if (sw.vlan[f.dst - 1] !== v) {
    // destinataire dans un autre VLAN : sa trame inconnue est inondée dans le VLAN, jamais livrée
    return { action: sw.table.has(f.dst) ? "filtrage" : "inondation", out: sw.table.has(f.dst) ? [] : all, learned };
  }
  if (sw.table.has(f.dst)) return { action: "commutation", out: [f.dst], learned };
  return { action: "inondation", out: all, learned };
}

/** Pare-feu à règles ordonnées : la première règle qui correspond décide ; sinon la politique par défaut. */
export type Action = "ACCEPT" | "DROP";
export type Proto = "tcp" | "udp" | "icmp" | "any";
export interface Rule {
  action: Action;
  proto: Proto;
  src: string; // CIDR ou "any"
  dst: string;
  dport: number | "any";
  label: string;
}
export interface Packet {
  proto: Exclude<Proto, "any">;
  src: string;
  dst: string;
  dport: number;
  /** Réponse à une connexion sortante déjà établie. */
  established?: boolean;
  name: string;
}
const toInt = (ip: string) => ip.split(".").reduce((a, b) => (a << 8) + Number(b), 0) >>> 0;
export function inCidr(ip: string, cidr: string): boolean {
  if (cidr === "any") return true;
  const [base, bits = "32"] = cidr.split("/");
  const n = Number(bits);
  const mask = n === 0 ? 0 : (0xffffffff << (32 - n)) >>> 0;
  return ((toInt(ip) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
}
export interface Verdict {
  action: Action;
  rule: number | null; // indice de la règle, null = politique par défaut ou connexion établie
  why: string;
}
export function filter(rules: readonly Rule[], policy: Action, p: Packet, stateful: boolean): Verdict {
  if (stateful && p.established) return { action: "ACCEPT", rule: null, why: "réponse à une connexion établie" };
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if ((r.proto === "any" || r.proto === p.proto) && inCidr(p.src, r.src) && inCidr(p.dst, r.dst) && (r.dport === "any" || r.dport === p.dport)) return { action: r.action, rule: i, why: `règle ${i + 1} : ${r.label}` };
  }
  return { action: policy, rule: null, why: `politique par défaut : ${policy}` };
}

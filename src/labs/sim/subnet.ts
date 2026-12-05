/** Adressage IPv4 en notation CIDR. Tout est calculé sur 32 bits non signés. */
export const toInt = (o: readonly number[]) => (((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0);
export const toDotted = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
export const maskOf = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);

export interface Subnet {
  network: number;
  broadcast: number;
  mask: number;
  wildcard: number;
  /** Nombre d'adresses utilisables par des machines. */
  hosts: number;
  first: number;
  last: number;
}

export function subnet(octets: readonly number[], prefix: number): Subnet {
  const ip = toInt(octets);
  const mask = maskOf(prefix);
  const network = (ip & mask) >>> 0;
  const wildcard = (~mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const size = Math.pow(2, 32 - prefix);
  // /31 : liaison point à point (RFC 3021), 2 adresses utilisables ; /32 : une seule machine.
  const hosts = prefix >= 32 ? 1 : prefix === 31 ? 2 : size - 2;
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  return { network, broadcast, mask, wildcard, hosts, first, last };
}

/** Plage privée RFC 1918 ou autre catégorie remarquable. */
export function category(ip: number): string {
  const a = ip >>> 24;
  const b = (ip >>> 16) & 255;
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return "privée (RFC 1918)";
  if (a === 127) return "boucle locale";
  if (a === 169 && b === 254) return "lien local (APIPA)";
  if (a >= 224 && a <= 239) return "multicast";
  if (a >= 240) return "réservée";
  return "publique";
}

/** Nombre de sous-réseaux obtenus en passant de `from` à `to` bits de préfixe. */
export const subnetCount = (from: number, to: number) => (to >= from ? Math.pow(2, to - from) : 0);

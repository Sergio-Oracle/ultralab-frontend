/** Unité arithmétique et logique 8 bits. */
export const OPS = ["ET", "OU", "OU exclusif", "Addition", "Soustraction"] as const;

export interface AluResult {
  result: number; // 0–255
  zero: boolean;
  carry: boolean; // retenue (addition) ou emprunt (soustraction)
  negative: boolean; // bit de poids fort
  overflow: boolean; // débordement en complément à deux
}

const signed = (v: number) => (v > 127 ? v - 256 : v);

export function alu(a: number, b: number, op: number): AluResult {
  const A = a & 0xff;
  const B = b & 0xff;
  let raw: number;
  let carry = false;
  let overflow = false;
  switch (op) {
    case 0: raw = A & B; break;
    case 1: raw = A | B; break;
    case 2: raw = A ^ B; break;
    case 3: raw = A + B; carry = raw > 255; break;
    case 4: raw = A - B; carry = raw < 0; break;
    default: throw new Error("opération inconnue");
  }
  const result = raw & 0xff;
  if (op === 3) overflow = signed(A) + signed(B) !== signed(result);
  if (op === 4) overflow = signed(A) - signed(B) !== signed(result);
  return { result, zero: result === 0, carry, negative: result > 127, overflow };
}

export const bits = (v: number): number[] => Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1);
export const hex = (v: number) => v.toString(16).toUpperCase().padStart(2, "0");
export const asciiOf = (v: number) => (v >= 32 && v < 127 ? String.fromCharCode(v) : "—");

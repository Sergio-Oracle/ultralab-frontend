/** Cahier de mesures : l'étudiant relève les valeurs affichées, puis les exporte (CSV) pour son compte rendu. */
export interface Entry {
  /** Heure du relevé (ms depuis 1970). */
  t: number;
  equipment: string;
  settings: { label: string; value: string }[];
  readings: { label: string; value: string }[];
}

export interface Source {
  name: string;
  params: readonly { id: string; label: string; unit?: string; options?: readonly string[] }[];
  getParam(id: string): number;
  readout(): { label: string; value: string }[];
}

const KEY = "ultralab.cahier";
let entries: Entry[] = [];
const subs = new Set<() => void>();
const hasStorage = () => typeof globalThis.localStorage !== "undefined";

try {
  if (hasStorage()) entries = JSON.parse(globalThis.localStorage.getItem(KEY) ?? "[]");
} catch {
  entries = [];
}

const emit = () => {
  try {
    if (hasStorage()) globalThis.localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* stockage plein ou refusé : le cahier reste en mémoire */
  }
  subs.forEach((f) => f());
};

export const notebook = {
  get: () => entries,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  /** Relève les réglages et les mesures de l'instrument actif. */
  record(src: Source, now = Date.now()): Entry {
    const e: Entry = {
      t: now,
      equipment: src.name,
      settings: src.params.map((p) => {
        const v = src.getParam(p.id);
        return { label: p.label, value: p.options ? p.options[v] : `${Number(v.toFixed(3))}${p.unit ? ` ${p.unit}` : ""}` };
      }),
      readings: src.readout().map((r) => ({ label: r.label, value: r.value })),
    };
    entries = [...entries, e];
    emit();
    return e;
  },
  remove(i: number) {
    entries = entries.filter((_, k) => k !== i);
    emit();
  },
  clear() {
    entries = [];
    emit();
  },
  /** Remplace tout le cahier (reprise d'un devoir enregistré). */
  replace(list: Entry[]) {
    entries = list.slice(0, 300);
    emit();
  },
};

const cell = (s: string) => (/[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** CSV prêt pour un tableur français : séparateur « ; », une ligne par mesure, BOM UTF-8. */
export function toCsv(list: readonly Entry[]): string {
  const rows = [["Heure", "Instrument", "Type", "Grandeur", "Valeur"]];
  for (const e of list) {
    const h = new Date(e.t).toISOString();
    for (const s of e.settings) rows.push([h, e.equipment, "réglage", s.label, s.value]);
    for (const r of e.readings) rows.push([h, e.equipment, "mesure", r.label, r.value]);
  }
  return "\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

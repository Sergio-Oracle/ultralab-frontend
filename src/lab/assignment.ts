import type { LogEntry, Step } from "@/lib/classes";

/** Une étape guidée est faite quand son réglage visé est dans l'intervalle fixé par l'enseignant ; sans condition, elle se coche à la main. */
export function stepDone(step: Step, getParam: (id: string) => number | undefined, manual: boolean): boolean {
  if (!step.when) return manual;
  const v = getParam(step.when.param);
  return v !== undefined && v >= step.when.min - 1e-9 && v <= step.when.max + 1e-9;
}

/** Première étape à faire, ou -1 si tout est fait. */
export function nextStep(steps: Step[], getParam: (id: string) => number | undefined, manual: ReadonlySet<number>): number {
  return steps.findIndex((s, i) => !stepDone(s, getParam, manual.has(i)));
}

/** Journal d'actions : un geste continu (glisser un curseur) donne une seule ligne, pas cent. */
export class ActionLog {
  entries: LogEntry[] = [];
  constructor(private readonly t0: number, private readonly max = 2000) {}
  push(p: string, v: number, nowS: number, help = false): void {
    const t = Math.max(0, Math.round(nowS - this.t0));
    const last = this.entries[this.entries.length - 1];
    if (last && last.p === p && !help && !last.help && t - last.t <= 1) {
      last.v = v;
      last.t = t;
      return;
    }
    if (this.entries.length < this.max) this.entries.push(help ? { t, p, v, help: true } : { t, p, v });
  }
  load(list: LogEntry[]): void {
    this.entries = list.slice(0, this.max);
  }
}

/** Secondes restantes avant la fin (durée depuis le début ou échéance, la plus proche) ; null s'il n'y a pas de limite. */
export function remainingSeconds(started: number, durationMin: number | null, due: number | null, nowS: number): number | null {
  const ends: number[] = [];
  if (durationMin) ends.push(started + durationMin * 60);
  if (due) ends.push(due);
  return ends.length ? Math.min(...ends) - nowS : null;
}

export const clock = (s: number) => {
  const a = Math.max(0, Math.floor(s));
  const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), sec = a % 60;
  return `${h ? h + ":" : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
};

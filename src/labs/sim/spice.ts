/**
 * Vrai simulateur de circuits : ngspice compilé en WebAssembly (projet EEcircuit, MIT).
 * Chargé à la demande, seulement quand un équipement à circuit est ouvert (le module pèse plusieurs Mo).
 */
export interface Trace {
  t: number[];
  v: Record<string, number[]>;
}

interface Engine {
  start(): Promise<void>;
  setNetList(n: string): void;
  runSim(): Promise<{ variableNames: string[]; data: { name: string; values: number[] }[] }>;
}

let engine: Engine | null = null;
let chain: Promise<unknown> = Promise.resolve();

/** Lance une simulation transitoire. Les appels sont mis en file : ngspice n'en traite qu'une à la fois. */
export function runSpice(netlist: string): Promise<Trace> {
  const job = chain.then(async () => {
    if (!engine) {
      const mod = await import("eecircuit-engine");
      engine = new mod.Simulation() as unknown as Engine;
      await engine.start();
    }
    engine.setNetList(netlist);
    const r = await engine.runSim();
    const v: Record<string, number[]> = {};
    let t: number[] = [];
    for (const d of r.data) {
      const key = d.name.toLowerCase();
      if (key === "time") t = Array.from(d.values as ArrayLike<number>);
      else v[key] = Array.from(d.values as ArrayLike<number>);
    }
    return { t, v };
  });
  chain = job.catch(() => undefined);
  return job;
}

/** Valeurs d'un signal sur la fenêtre [t0, t1]. */
export function window(tr: Trace, key: string, t0: number, t1: number): number[] {
  const y = tr.v[key] ?? [];
  const out: number[] = [];
  for (let i = 0; i < tr.t.length; i++) if (tr.t[i] >= t0 && tr.t[i] <= t1) out.push(y[i]);
  return out;
}
export const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
export const peakToPeak = (a: number[]) => (a.length ? Math.max(...a) - Math.min(...a) : 0);

import { describe, expect, it } from "vitest";
import {
  COIL_SRF, FUSE, HDIV, acquire, autoMeasures, cursors, cutoff, dividerTruth, filtered, gbfOutput, gbfRms, genWave, harmonics, highPass, identity,
  lampCurrent, lampVoltage, lcr, lowPass, multimeter, partImpedance, psu, triggerTime, type MmSetup, type ScopeSetup,
} from "./benchtop";

const scope = (o: Partial<ScopeSetup> = {}): ScopeSetup => ({ kind: 0, f: 1000, amp: 2, dc: 0, R: 1000, C: 1e-7, tdiv: 5e-4, vdiv: 1, trig: 0, coupling: 0, probe: 0, x1: 2, x2: 6, ...o });

describe("signaux", () => {
  it("Fourier : le carré atteint ±1 au milieu du palier, le triangle ±1 à la crête", () => {
    const sq = (t: number) => harmonics(1).reduce((a, h) => a + h.a * Math.sin(h.k * 2 * Math.PI * t), 0);
    expect(sq(0.25)).toBeCloseTo(1, 1);
    const tr = (t: number) => harmonics(2).reduce((a, h) => a + h.a * Math.sin(h.k * 2 * Math.PI * t), 0);
    expect(tr(0.25)).toBeCloseTo(1, 1);
    expect(tr(0.75)).toBeCloseTo(-1, 1);
  });
  it("filtre RC passe-bas : −3 dB et −45° à la fréquence de coupure", () => {
    const tau = 1000 * 1e-7;
    const fc = cutoff(1000, 1e-7);
    expect(fc).toBeCloseTo(1591.5, 1);
    const [re, im] = lowPass(tau)(2 * Math.PI * fc);
    expect(Math.hypot(re, im)).toBeCloseTo(Math.SQRT1_2, 6);
    expect((Math.atan2(im, re) * 180) / Math.PI).toBeCloseTo(-45, 6);
    const [hr, hi] = highPass(tau)(2 * Math.PI * fc);
    expect(Math.hypot(hr, hi)).toBeCloseTo(Math.SQRT1_2, 6);
    expect((Math.atan2(hi, hr) * 180) / Math.PI).toBeCloseTo(45, 6);
  });
  it("un carré très au-dessus de la coupure devient un triangle (intégrateur)", () => {
    const f = 50 * cutoff(1000, 1e-7);
    const y = Array.from({ length: 400 }, (_, i) => filtered(1, f, 1, 0, lowPass(1e-4), (i / 400) / f));
    const ymax = Math.max(...y), ymin = Math.min(...y);
    expect(ymax).toBeLessThan(0.05);
    expect(ymin).toBeGreaterThan(-0.05);
  });
});

describe("oscilloscope", () => {
  it("le déclenchement est stable : le front montant tombe toujours à 0 V", () => {
    const t = triggerTime(scope());
    expect(filtered(0, 1000, 2, 0, identity, t)).toBeCloseTo(0, 2);
    expect(filtered(0, 1000, 2, 0, identity, t + 1e-6)).toBeGreaterThan(0);
  });
  it("mesure automatique sur la voie 1 : Vpp = 4 V et 1 kHz à l'incertitude près", () => {
    const s = scope();
    const m = autoMeasures(acquire(s, 0), s);
    expect(Math.abs(m.vpp! - 4)).toBeLessThan(m.uVpp * 2);
    expect(Math.abs(m.freq! - 1000)).toBeLessThan(m.uFreq * 3 + 10);
    expect(m.clipped).toBe(false);
  });
  it("à la coupure, la voie 2 vaut 0,707 de la voie 1", () => {
    const fc = cutoff(1000, 1e-7);
    const s = scope({ f: 1591.5, R: 1000, C: 1e-7, tdiv: 2e-4 });
    const m1 = autoMeasures(acquire(s, 0), s);
    const m2 = autoMeasures(acquire(s, 1), s);
    expect(fc).toBeCloseTo(1591.5, 1);
    expect(m2.vpp! / m1.vpp!).toBeCloseTo(Math.SQRT1_2, 1);
  });
  it("sonde ×10 déclarée ×1 : amplitude lue divisée par 10 ; déclarée ×10 : exacte", () => {
    const s = scope({ vdiv: 0.5, amp: 2 });
    const bad = autoMeasures(acquire({ ...s, probe: 1 }, 0), { ...s, probe: 1 });
    const ok = autoMeasures(acquire({ ...s, probe: 2 }, 0), { ...s, probe: 2 });
    expect(bad.vpp! * 10).toBeCloseTo(ok.vpp!, 0);
    expect(ok.vpp!).toBeCloseTo(4, 0);
  });
  it("trop grand pour le calibre : la trace sature à ±4 divisions et l'écran le signale", () => {
    const s = scope({ vdiv: 0.1 });
    expect(acquire(s, 0).clipped).toBe(true);
  });
  it("couplage AC : la composante continue disparaît ; masse : trace nulle", () => {
    const s = scope({ dc: 2 });
    expect(autoMeasures(acquire(s, 0), s).vmean).toBeGreaterThan(1.5);
    const ac = scope({ dc: 2, coupling: 1 });
    expect(Math.abs(autoMeasures(acquire(ac, 0), ac).vmean)).toBeLessThan(0.1);
    const gnd = scope({ coupling: 2 });
    expect(autoMeasures(acquire(gnd, 0), gnd).vpp).toBe(0);
  });
  it("curseurs : Δt = 4 div × 0,5 ms = 2 ms → 500 Hz", () => {
    const c = cursors(scope());
    expect(c.dt).toBeCloseTo(2e-3, 9);
    expect(c.f).toBeCloseTo(500, 6);
    expect(HDIV).toBe(12);
  });
});

describe("générateur de fonctions", () => {
  it("réglé sur 50 Ω et chargé par 50 Ω : l'amplitude affichée est exacte", () => {
    const o = gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 0 });
    expect(o.vpp).toBeCloseTo(4, 9);
    expect(o.mismatch).toBe(false);
  });
  it("réglé sur 50 Ω mais à vide : le double de l'amplitude affichée", () => {
    const o = gbfOutput({ kind: 0, vpp: 4, offset: 0.5, duty: 0.5, setting: 0, load: 2 });
    expect(o.vpp).toBeCloseTo(8, 9);
    expect(o.offset).toBeCloseTo(1, 9);
    expect(o.mismatch).toBe(true);
  });
  it("réglé sur haute impédance mais chargé par 50 Ω : la moitié", () => {
    expect(gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 1, load: 0 }).vpp).toBeCloseTo(2, 9);
  });
  it("charge de 1 kΩ réglée sur 50 Ω : 2 × 1000/1050", () => {
    expect(gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 1 }).ratio).toBeCloseTo((2 * 1000) / 1050, 9);
  });
  it("valeurs efficaces : sinus Vpp/(2√2), carré Vpp/2, triangle Vpp/(2√3)", () => {
    expect(gbfRms(0, 2, 0, 0.5)).toBeCloseTo(Math.SQRT1_2, 9);
    expect(gbfRms(1, 2, 0, 0.5)).toBeCloseTo(1, 9);
    expect(gbfRms(2, 2, 0, 0.5)).toBeCloseTo(1 / Math.sqrt(3), 9);
    // impulsions ±1 : la valeur efficace totale vaut 1 quel que soit le rapport cyclique ; sa part alternative vaut √(1 − (2D − 1)²)
    expect(gbfRms(3, 2, 0, 0.1)).toBeCloseTo(1, 9);
    expect(gbfRms(3, 2, 0.5, 0.5)).toBeCloseTo(Math.sqrt(1.25), 9);
  });
  it("formes d'onde : impulsion à rapport cyclique 10 %", () => {
    const n = 1000;
    const hi = Array.from({ length: n }, (_, i) => genWave(3, i / n, 0.1)).filter((x) => x > 0).length / n;
    expect(hi).toBeCloseTo(0.1, 2);
    expect(genWave(2, 0.25)).toBeCloseTo(1, 9);
  });
});

const mm = (o: Partial<MmSetup> = {}): MmSetup => ({ mode: 0, range: 2, wiring: 0, powered: true, source: 0, E: 10, R1: 1000, R2: 1000, ...o });

describe("multimètre", () => {
  it("diviseur 10 V, 1 kΩ / 1 kΩ : 5 V au bon calibre, compatible avec la valeur exacte", () => {
    const r = multimeter(mm({ range: 2 }));
    expect(r.fault).toBeNull();
    expect(Math.abs(r.value! - dividerTruth(mm()).v2)).toBeLessThan(r.U);
  });
  it("calibre trop petit : dépassement « OL » ; calibre trop grand : résolution grossière", () => {
    expect(multimeter(mm({ range: 1 })).overload).toBe(true);
    expect(multimeter(mm({ range: 1 })).text).toBe("OL");
    const big = multimeter(mm({ range: 4 }));
    const good = multimeter(mm({ range: 2 }));
    expect(big.U).toBeGreaterThan(good.U);
  });
  it("effet de charge : un voltmètre de 10 MΩ fausse un diviseur de 10 MΩ / 10 MΩ", () => {
    const s = mm({ R1: 1e7, R2: 1e7, E: 10, range: 2 });
    expect(dividerTruth(s).v2).toBeCloseTo(5, 9);
    expect(multimeter(s).value!).toBeCloseTo(3.33, 1);
  });
  it("mode continu sur source alternative : lecture quasi nulle et message", () => {
    const r = multimeter(mm({ source: 1 }));
    expect(Math.abs(r.value!)).toBeLessThan(0.05);
    expect(r.fault).toMatch(/moyenne/);
  });
  it("mode alternatif : la valeur efficace d'une source alternative", () => {
    const r = multimeter(mm({ mode: 1, source: 1 }));
    expect(Math.abs(r.value! - 5)).toBeLessThan(r.U);
  });
  it("ampèremètre en série : E/(R1+R2) ; en parallèle sous forte tension : fusible grillé", () => {
    const ok = multimeter(mm({ mode: 3, wiring: 1, range: 2 }));
    expect(ok.value!).toBeCloseTo(0.005, 3);
    const blown = multimeter(mm({ mode: 3, wiring: 0, R1: 100, E: 12, range: 3 }));
    expect(12 / 100).toBeGreaterThan(FUSE);
    expect(blown.fault).toMatch(/Fusible grillé/);
    expect(blown.value!).toBeCloseTo(0, 2);
  });
  it("ohmmètre sous tension refusé ; hors tension, R1 reste en parallèle de R2", () => {
    expect(multimeter(mm({ mode: 2, powered: true })).fault).toMatch(/sous tension/);
    const r = multimeter(mm({ mode: 2, powered: false, range: 1, R1: 1000, R2: 1000 }));
    expect(r.value!).toBeCloseTo(500, -1);
    expect(r.fault).toMatch(/parallèle/);
  });
});

describe("alimentation stabilisée", () => {
  it("tension constante tant que le courant reste sous la limite", () => {
    const s = psu({ vset: 10, ilim: 1, load: 2, on: true }); // 22 Ω
    expect(s.mode).toBe("CV");
    expect(s.v).toBe(10);
    expect(s.i).toBeCloseTo(10 / 22, 9);
  });
  it("passe en courant constant au-delà : V = I_lim·R", () => {
    const s = psu({ vset: 10, ilim: 0.2, load: 2, on: true });
    expect(s.mode).toBe("CC");
    expect(s.i).toBe(0.2);
    expect(s.v).toBeCloseTo(4.4, 9);
  });
  it("sortie éteinte : rien", () => expect(psu({ vset: 10, ilim: 1, load: 0, on: false })).toEqual({ mode: "OFF", v: 0, i: 0, p: 0 }));
  it("lampe : 12 V → 5 W (417 mA) ; la résistance à froid est plus faible", () => {
    expect(lampCurrent(12)).toBeCloseTo(5 / 12, 9);
    expect(lampVoltage(lampCurrent(6))).toBeCloseTo(6, 9);
    expect(6 / lampCurrent(6)).toBeLessThan(12 / lampCurrent(12));
    const s = psu({ vset: 12, ilim: 1, load: 5, on: true });
    expect(s.p).toBeCloseTo(5, 9);
  });
});

describe("RLC-mètre", () => {
  it("résistance de 1 kΩ à 1 kHz : dans sa tolérance, faible déphasage", () => {
    for (let seed = 1; seed < 20; seed++) {
      const r = lcr(0, 1000, false, seed);
      expect(r.kind).toBe("R");
      expect(Math.abs(r.value - 1000)).toBeLessThanOrEqual(10 + 1);
    }
  });
  it("bobine de 10 mH : L ≈ 10 mH et Q = ωL/Rs ≈ 5 à 1 kHz ; l'autorésonance est vers 411 kHz", () => {
    const r = lcr(1, 1000, false, 4);
    expect(r.kind).toBe("L");
    expect(r.value).toBeGreaterThan(9e-3);
    expect(r.value).toBeLessThan(11e-3);
    expect(r.q).toBeGreaterThan(4);
    expect(r.q).toBeLessThan(6.5);
    expect(COIL_SRF).toBeCloseTo(411e3, -3);
  });
  it("la bobine paraît plus grande près de l'autorésonance (effet de la capacité parasite)", () => {
    const low = lcr(1, 1000, false, 4).value;
    const high = lcr(1, 1e5, false, 4).value;
    expect(high).toBeGreaterThan(low * 1.04);
  });
  it("condensateur 100 nF : C ≈ 100 nF, très faibles pertes à 1 kHz", () => {
    const r = lcr(2, 1000, false, 3);
    expect(r.kind).toBe("C");
    expect(r.value).toBeGreaterThan(90e-9);
    expect(r.value).toBeLessThan(110e-9);
    expect(r.d).toBeLessThan(0.05);
  });
  it("électrolytique : pertes élevées (D > 0,2) à 1 kHz, bien plus fortes qu'une céramique", () => {
    expect(lcr(3, 1000, false, 3).d).toBeGreaterThan(0.2);
    expect(lcr(3, 1000, false, 3).d).toBeGreaterThan(5 * lcr(2, 1000, false, 3).d);
  });
  it("un condensateur est inductif au-delà de son autorésonance (ESL)", () => {
    const Z = partImpedance(2, 3e7, 3);
    expect(Z[1]).toBeGreaterThan(0);
    expect(lcr(2, 1e5, false, 3).kind).toBe("C");
  });
  it("modèles série et parallèle diffèrent quand les pertes sont fortes, pas pour un bon condensateur", () => {
    const s = lcr(3, 1000, false, 3).value, p = lcr(3, 1000, true, 3).value;
    expect(Math.abs(s - p) / s).toBeGreaterThan(0.005);
    const sc = lcr(2, 1000, false, 3).value, pc = lcr(2, 1000, true, 3).value;
    expect(Math.abs(sc - pc) / sc).toBeLessThan(0.005);
  });
});

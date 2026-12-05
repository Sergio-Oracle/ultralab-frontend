import { describe, expect, it } from "vitest";
import { analyse, deflectionAt, momentAt, MATERIALS, type BeamIn } from "./beam";
import { shannonLimitDb, ber, constellation, dbToLin, erfc, qfunc, rng, ser, simulate } from "./modulation";
import { image, vergence } from "./optics";
import { ctFraction, cycleSeconds, copies, effectiveEfficiency, PRIMER, primerTm, threshold, type PcrIn } from "./pcr";
import { exactPeriod, PendulumRun, smallAnglePeriod } from "./pendulum";
import { bandwidth, impedance, quality, resonance, response } from "./rlc";
import { decrypt, encrypt, factorByTrial, makeKeys, modInverse, modPow, PRIMES, EXPONENTS } from "./rsa";
import { category, maskOf, subnet, subnetCount, toDotted, toInt } from "./subnet";
import { equivalence, indicatorColor, pH, volumeAt, type Titration } from "./titration";
import { G0, hohmann, massRatio, orbitalPeriod, propellant, R_EARTH } from "./transfer";

const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

describe("pendule", () => {
  it("période exacte : petits angles = 2π√(L/g), 90° = 1,18034 × T0", () => {
    near(smallAnglePeriod(1, 9.81), 2.00607, 1e-4);
    near(exactPeriod(1, 9.81, 1e-4) / smallAnglePeriod(1, 9.81), 1, 1e-6);
    near(exactPeriod(1, 9.81, Math.PI / 2) / smallAnglePeriod(1, 9.81), 1.18034, 1e-4);
  });
  it("l'intégration RK4 retrouve la période exacte et conserve l'énergie", () => {
    const run = new PendulumRun(1, 9.81, Math.PI / 2, 0);
    const e0 = run.energy;
    for (let i = 0; i < 400; i++) run.step(0.05);
    expect(run.periods.length).toBeGreaterThanOrEqual(5);
    near(run.measuredPeriod!, exactPeriod(1, 9.81, Math.PI / 2), 0.002);
    near(run.energy / e0, 1, 1e-6);
  });
  it("le frottement fait perdre de l'énergie", () => {
    const run = new PendulumRun(1, 9.81, 1, 0.5);
    const e0 = run.energy;
    for (let i = 0; i < 200; i++) run.step(0.05);
    expect(run.energy).toBeLessThan(e0 * 0.1);
  });
});

describe("circuit RLC", () => {
  const c = { R: 100, L: 10e-3, C: 100e-9 };
  it("fréquence de résonance, facteur de qualité, bande passante", () => {
    near(resonance(c), 5032.9, 0.1);
    near(quality(c), 3.1623, 1e-3);
    near(bandwidth(c), 1591.5, 0.2);
  });
  it("à la résonance : |Z| = R, déphasage nul, surtension Q×V aux bornes du condensateur", () => {
    const r = response(c, resonance(c), 5);
    near(r.z, 100, 1e-6);
    near(r.phase, 0, 1e-9);
    near(r.i, 0.05, 1e-9);
    near(r.vC / 5, quality(c), 1e-6);
    near(r.gain, 1, 1e-9);
  });
  it("sous la résonance le circuit est capacitif (phase < 0), au-dessus inductif", () => {
    expect(impedance(c, 1000).phase).toBeLessThan(0);
    expect(impedance(c, 20000).phase).toBeGreaterThan(0);
  });
});

describe("lentille mince", () => {
  it("convergente : objet à 30 cm, f = 10 → image réelle à 15 cm, grandissement −0,5", () => {
    const i = image(10, 30);
    near(i.di!, 15, 1e-9);
    near(i.m!, -0.5, 1e-9);
    expect(i.real).toBe(true);
  });
  it("objet entre F et la lentille → image virtuelle droite agrandie ; objet en F → à l'infini", () => {
    const v = image(10, 5);
    near(v.di!, -10, 1e-9);
    near(v.m!, 2, 1e-9);
    expect(v.real).toBe(false);
    expect(image(10, 10).di).toBeNull();
  });
  it("divergente : image toujours virtuelle, plus petite", () => {
    const i = image(-10, 30);
    near(i.di!, -7.5, 1e-9);
    near(i.m!, 0.25, 1e-9);
    near(vergence(-10), -10, 1e-9);
  });
});

describe("poutre", () => {
  const base: BeamIn = { L: 4, b: 0.1, h: 0.2, material: 0, support: 0, load: 0, q: 10e3 };
  it("sur deux appuis, force au milieu : flèche, moment et contrainte", () => {
    const r = analyse(base);
    near(r.deflection * 1000, 0.9524, 1e-3);
    near(r.moment, 10e3, 1e-6);
    near(r.stress / 1e6, 15, 1e-6);
    near(r.reaction, 5e3, 1e-9);
    near(r.safety, 235 / 15, 1e-9);
  });
  it("sur deux appuis, charge répartie : 5wL⁴/384EI", () => {
    const r = analyse({ ...base, load: 1, q: 5e3 });
    near(r.deflection * 1000, 1.1905, 1e-3);
    near(r.moment, 10e3, 1e-6);
  });
  it("console : flèche PL³/3EI, moment PL", () => {
    const r = analyse({ L: 2, b: 0.05, h: 0.1, material: 0, support: 1, load: 0, q: 1e3 });
    near(r.deflection * 1000, 3.0476, 1e-3);
    near(r.stress / 1e6, 24, 1e-6);
  });
  it("la déformée coïncide avec la flèche maximale dans les 4 cas, et s'annule aux appuis", () => {
    for (const support of [0, 1])
      for (const load of [0, 1]) {
        const p = { ...base, support, load, q: load ? 4e3 : 8e3 };
        const a = analyse(p);
        const at = support === 1 ? p.L : p.L / 2;
        near(deflectionAt(p, at) / a.deflection, 1, 1e-9);
        near(deflectionAt(p, 0), 0, 1e-12);
        if (support === 0) near(deflectionAt(p, p.L), 0, 1e-9);
      }
  });
  it("le moment local atteint son maximum à l'encastrement ou au milieu et s'annule aux appuis", () => {
    for (const load of [0, 1]) {
      const ss = { ...base, load, q: 6e3 };
      near(momentAt(ss, ss.L / 2), analyse(ss).moment, 1e-6);
      near(momentAt(ss, 0), 0, 1e-9);
      near(momentAt(ss, ss.L), 0, 1e-9);
      const c = { ...ss, support: 1 };
      near(momentAt(c, 0), analyse(c).moment, 1e-6);
      near(momentAt(c, c.L), 0, 1e-9);
    }
  });
  it("le bois fléchit 17 fois plus que l'acier à section égale et la limite élastique est signalée", () => {
    const a = analyse(base);
    const w = analyse({ ...base, material: 3 });
    near(w.deflection / a.deflection, MATERIALS[0].E / MATERIALS[3].E, 1e-9);
    expect(analyse({ ...base, q: 400e3 }).yields).toBe(true);
    expect(a.yields).toBe(false);
  });
});

describe("dosage acide-base", () => {
  const hcl: Titration = { acid: 0, ca: 0.1, va: 25, cb: 0.1 };
  const acetic: Titration = { acid: 2, ca: 0.1, va: 25, cb: 0.1 };
  it("acide fort : pH 1 au départ, 7 à l'équivalence, 12,52 pour le double", () => {
    near(pH(hcl, 0), 1, 1e-3);
    near(pH(hcl, 25), 7, 1e-3);
    near(pH(hcl, 50), 12.5229, 1e-3);
    expect(equivalence(hcl)).toBe(25);
  });
  it("acide faible : pH(départ) ≈ ½(pKa − log C), pH = pKa à la demi-équivalence, 8,73 à l'équivalence", () => {
    near(pH(acetic, 0), 2.88, 0.01);
    near(pH(acetic, 12.5), 4.76, 0.02);
    near(pH(acetic, 25), 8.73, 0.02);
  });
  it("le pH est strictement croissant avec le volume versé", () => {
    for (const acid of [0, 1, 2, 3]) {
      let last = -Infinity;
      for (let v = 0; v <= 60; v += 0.5) {
        const p = pH({ ...hcl, acid }, v);
        expect(p).toBeGreaterThan(last);
        last = p;
      }
    }
  });
  it("volume correspondant à un pH donné", () => {
    near(volumeAt(hcl, 7, 60)!, 25, 1e-6);
    expect(volumeAt(hcl, 20, 60)).toBeNull();
    expect(volumeAt(hcl, 0.5, 60)).toBe(0);
  });
  it("couleurs valides pour tout pH", () => {
    for (let i = 0; i < 3; i++) for (let ph = -1; ph <= 15; ph += 0.5) expect(indicatorColor(i, ph)).toBeGreaterThanOrEqual(0), expect(indicatorColor(i, ph)).toBeLessThanOrEqual(0xffffff);
  });
});

describe("PCR", () => {
  const p: PcrIn = { logN0: 0, cycles: 30, efficiency: 1, length: 1000, anneal: 55 };
  it("température de fusion (règle de Wallace)", () => {
    expect(primerTm("ATGC")).toBe(12);
    expect(primerTm(PRIMER)).toBe(60);
  });
  it("efficacité 100 % : 2^n copies ; ajoutées à la saturation, jamais au-delà", () => {
    near(copies(p)[30] / 2 ** 30, 1, 1e-4); // l'écart vient de la saturation, déjà de 5·10⁻⁵ à 10⁹ copies
    near(copies({ ...p, cycles: 10 })[10], 1024, 1e-6);
    const big = copies({ ...p, logN0: 10, cycles: 60 });
    expect(Math.max(...big)).toBeLessThanOrEqual(1e13 * 1.0001);
    expect(threshold(copies(p))).toBe(30);
  });
  it("hybridation trop chaude → pas d'amplification", () => {
    expect(effectiveEfficiency({ ...p, anneal: 65 })).toBe(0);
    expect(copies({ ...p, anneal: 65 })[30]).toBe(1);
    expect(threshold(copies({ ...p, anneal: 65 }))).toBeNull();
  });
  it("Ct : un tube dix fois plus dilué franchit le seuil ≈ 3,32 cycles plus tard (log₂ 10)", () => {
    const ct = (logN0: number) => ctFraction(copies({ ...p, logN0, cycles: 40 }))!;
    near(ct(3) - ct(4), Math.log2(10), 0.01);
    near(ct(0), 29.9, 0.05);
    expect(ctFraction(copies({ ...p, anneal: 70 }))).toBeNull();
    expect(ctFraction(copies({ ...p, logN0: 9.5 }))).toBe(0);
  });
  it("durée d'un cycle selon la longueur du fragment", () => {
    expect(cycleSeconds({ ...p, length: 1000 })).toBe(120);
    expect(cycleSeconds({ ...p, length: 100 })).toBe(75);
  });
});

describe("transfert de Hohmann et Tsiolkovsky", () => {
  const h = hohmann(R_EARTH + 300 - 0.137 + 0.137, 42164.17); // ≈ orbite basse 300 km → orbite géostationnaire
  it("orbite basse 300 km → géostationnaire : Δv ≈ 2,43 + 1,47 km/s, ≈ 5,27 h", () => {
    near(h.dv1, 2.426, 0.01);
    near(h.dv2, 1.467, 0.01);
    near(h.total, 3.893, 0.01);
    near(h.time / 3600, 5.27, 0.05);
  });
  it("descente : mêmes Δv qu'à la montée, en valeur absolue", () => {
    const d = hohmann(42164.17, R_EARTH + 300);
    near(d.total, h.total, 1e-9);
  });
  it("période de l'orbite géostationnaire = jour sidéral", () => near(orbitalPeriod(42164.17) / 3600, 23.934, 0.01));
  it("Tsiolkovsky : Δv = Isp·g0·ln 2 ⇒ rapport de masses 2 ; Δv nul ⇒ aucun ergol", () => {
    near(massRatio((450 * G0 * Math.LN2) / 1000, 450), 2, 1e-9);
    expect(propellant(0, 450, 1000)).toBe(0);
    near(propellant(3.893, 450, 1000), 1000 * (Math.exp((3893) / (450 * G0)) - 1), 1e-6);
  });
});

describe("RSA didactique", () => {
  it("l'exemple classique : p = 61, q = 53, e = 17 → n = 3233, d = 2753, 65 → 2790 → 65", () => {
    const k = makeKeys(61, 53, 17);
    expect(k).toMatchObject({ n: 3233, phi: 3120, d: 2753 });
    expect(encrypt(65, k)).toBe(2790);
    expect(decrypt(2790, k)).toBe(65);
  });
  it("arithmétique modulaire", () => {
    expect(modPow(4n, 13n, 497n)).toBe(445n);
    expect(modInverse(17n, 3120n)).toBe(2753n);
    expect(modInverse(6n, 9n)).toBeNull();
  });
  it("e non premier avec φ(n) ou p = q : pas de clé privée", () => {
    expect(makeKeys(11, 13, 3).d).toBeNull(); // φ = 120, pgcd(3,120) = 3
    expect(makeKeys(13, 13, 5).d).toBeNull();
  });
  it("déchiffrer redonne le message, pour tous les couples de premiers valables et tout message", () => {
    for (let i = 0; i < PRIMES.length; i += 2)
      for (let j = 1; j < PRIMES.length; j += 3)
        for (const e of EXPONENTS) {
          const k = makeKeys(PRIMES[i], PRIMES[j], e);
          if (k.d === null) continue;
          for (const m of [0, 1, 2, 77, k.n - 1, Math.floor(k.n / 2)]) expect(decrypt(encrypt(m, k), k)).toBe(m);
        }
  });
  it("attaque par essais de division", () => expect(factorByTrial(3233)).toEqual({ factor: 53, steps: 52 }));
});

describe("adressage IPv4", () => {
  it("192.168.1.130/26 : réseau .128, diffusion .191, 62 machines", () => {
    const s = subnet([192, 168, 1, 130], 26);
    expect(toDotted(s.network)).toBe("192.168.1.128");
    expect(toDotted(s.broadcast)).toBe("192.168.1.191");
    expect(toDotted(s.mask)).toBe("255.255.255.192");
    expect(toDotted(s.wildcard)).toBe("0.0.0.63");
    expect(s.hosts).toBe(62);
    expect(toDotted(s.first)).toBe("192.168.1.129");
    expect(toDotted(s.last)).toBe("192.168.1.190");
  });
  it("cas limites : /8, /31, /32, /0 ; 32 bits non signés", () => {
    expect(subnet([10, 0, 0, 1], 8).hosts).toBe(16777214);
    expect(subnet([10, 0, 0, 1], 31).hosts).toBe(2);
    expect(subnet([10, 0, 0, 1], 32).hosts).toBe(1);
    expect(subnet([1, 2, 3, 4], 0)).toMatchObject({ mask: 0, network: 0, hosts: 4294967294 });
    expect(toInt([255, 255, 255, 255])).toBe(4294967295);
    expect(maskOf(32)).toBe(4294967295);
    expect(toDotted(subnet([255, 255, 255, 255], 24).broadcast)).toBe("255.255.255.255");
  });
  it("catégories et nombre de sous-réseaux", () => {
    expect(category(toInt([10, 1, 1, 1]))).toMatch(/privée/);
    expect(category(toInt([172, 20, 0, 1]))).toMatch(/privée/);
    expect(category(toInt([172, 32, 0, 1]))).toBe("publique");
    expect(category(toInt([8, 8, 8, 8]))).toBe("publique");
    expect(category(toInt([127, 0, 0, 1]))).toBe("boucle locale");
    expect(category(toInt([239, 1, 1, 1]))).toBe("multicast");
    expect(subnetCount(24, 27)).toBe(8);
    expect(subnetCount(24, 20)).toBe(0);
  });
});

describe("modulation numérique", () => {
  it("fonction d'erreur et fonction Q", () => {
    near(erfc(0), 1, 1e-7);
    near(erfc(1), 0.157299, 1e-6);
    near(erfc(-1), 2 - 0.157299, 1e-6);
    near(qfunc(0), 0.5, 1e-7);
    near(qfunc(1.96), 0.025, 1e-4);
  });
  it("BPSK : 0,0786 à 0 dB et ≈ 10⁻⁵ à 9,6 dB ; QPSK identique à la BPSK", () => {
    near(ber(2, 1), 0.07865, 1e-4);
    const b = ber(2, dbToLin(9.6));
    expect(b).toBeGreaterThan(8e-6);
    expect(b).toBeLessThan(1.2e-5);
    near(ber(4, 3), ber(2, 3), 1e-12);
  });
  it("plus la modulation est dense, plus il faut de signal pour le même taux d'erreur", () => {
    const g = dbToLin(10);
    near(ber(16, g), 0.00176, 1.5e-4);
    expect(ber(4, g)).toBeLessThan(ber(16, g));
    expect(ber(16, g)).toBeLessThan(ber(64, g));
  });
  it("constellation : énergie moyenne unitaire, M points distincts", () => {
    for (const M of [2, 4, 16, 64]) {
      const c = constellation(M);
      expect(c.length).toBe(M);
      near(c.reduce((s, p) => s + p.x * p.x + p.y * p.y, 0) / M, 1, 1e-9);
      expect(new Set(c.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`)).size).toBe(M);
    }
  });
  it("la simulation retrouve le taux d'erreur par symbole théorique", () => {
    const rate = (M: number, db: number, n: number) => simulate(M, dbToLin(db), n, 12345).filter((r) => r.wrong).length / n;
    near(rate(2, 0, 20000), ser(2, 1), 0.01);
    near(rate(4, 0, 20000), ser(4, 1), 0.01);
    near(rate(16, 8, 40000), ser(16, dbToLin(8)), 0.005);
  });
  it("limite de Shannon : 0 dB à 1 bit/s/Hz, −1,59 dB quand le débit tend vers 0", () => {
    near(shannonLimitDb(1), 0, 1e-9);
    near(shannonLimitDb(1e-4), -1.5917, 1e-3);
    near(shannonLimitDb(4), 10 * Math.log10(15 / 4), 1e-9);
  });
  it("générateur reproductible", () => {
    const a = rng(7), b = rng(7);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
});

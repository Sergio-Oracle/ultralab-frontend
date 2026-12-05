import { describe, expect, it } from "vitest";
import { alu, asciiOf, bits, hex } from "./alu";
import { measureAmphora, radiusAt, volumeUpTo, type AmphoraShape } from "./amphora";
import { complement, meltingTemp, sequence, stats } from "./dna";
import { MOLECULES, angle, dist, measure, molarMass } from "./molecule";
import { LINKS, route } from "./network";
import { areaRatio, exitMach, nozzle, pressureRatio } from "./nozzle";
import { aphelion, orbitAt, period, perihelion, solveKepler, V_EARTH } from "./orbit";
import { humanTime, strength } from "./password";
import { ARM, deg, forwardKinematics } from "./robot";
import { beamwidth, dishGain, fspl, link } from "./telecom";

const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

describe("robot : modèle géométrique direct", () => {
  it("bras tendu à l'horizontale", () => {
    const s = forwardKinematics({ yaw: 0, shoulder: 0, elbow: 0 });
    near(s.reach, ARM.upper + ARM.fore, 1e-9);
    near(s.tip.y, ARM.base, 1e-9);
  });
  it("bras tendu vers le haut", () => {
    const s = forwardKinematics({ yaw: 0, shoulder: deg(90), elbow: 0 });
    near(s.reach, 0, 1e-9);
    near(s.tip.y, ARM.base + ARM.upper + ARM.fore, 1e-9);
  });
  it("coude plié à 90°", () => {
    const s = forwardKinematics({ yaw: 0, shoulder: 0, elbow: deg(90) });
    near(s.tip.x, ARM.upper, 1e-9);
    near(s.tip.y, ARM.base + ARM.fore, 1e-9);
  });
  it("la rotation de la base garde la portée et tourne autour de l'axe vertical", () => {
    const a = forwardKinematics({ yaw: 0, shoulder: deg(20), elbow: deg(-30) });
    const b = forwardKinematics({ yaw: deg(90), shoulder: deg(20), elbow: deg(-30) });
    near(a.reach, b.reach, 1e-9);
    near(b.tip.x, 0, 1e-9);
    near(Math.abs(b.tip.z), a.tip.x, 1e-9);
    near(a.tip.y, b.tip.y, 1e-9);
  });
  it("détecte une pince sous le sol", () => {
    expect(forwardKinematics({ yaw: 0, shoulder: deg(-80), elbow: 0 }).belowFloor).toBe(true);
    expect(forwardKinematics({ yaw: 0, shoulder: deg(30), elbow: 0 }).belowFloor).toBe(false);
  });
});

describe("orbite : lois de Kepler", () => {
  it("la Terre : 1 an, 29,78 km/s", () => {
    near(period(1), 1, 1e-12);
    near(orbitAt(1, 0, 0.3).v, V_EARTH, 1e-9);
  });
  it("Mars (1,524 UA) : 1,88 an", () => near(period(1.524), 1.88, 0.01));
  it("équation de Kepler résolue (E − e·sin E = M)", () => {
    for (const e of [0, 0.3, 0.7, 0.95]) for (const M of [0, 0.5, 2, 3.14, 5, 6.2]) {
      const E = solveKepler(M, e);
      near(E - e * Math.sin(E), ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), 1e-9);
    }
  });
  it("périhélie / aphélie, et vitesse maximale au périhélie", () => {
    near(perihelion(2, 0.5), 1, 1e-12);
    near(aphelion(2, 0.5), 3, 1e-12);
    const p = orbitAt(2, 0.5, 0);
    const q = orbitAt(2, 0.5, period(2) / 2);
    near(p.r, 1, 1e-9);
    near(q.r, 3, 1e-9);
    expect(p.v).toBeGreaterThan(q.v);
    near(p.v * p.r, q.v * q.r, 1e-6); // conservation du moment cinétique
  });
  it("revient à son point de départ après une période", () => {
    const a = orbitAt(1.7, 0.4, 0.2);
    const b = orbitAt(1.7, 0.4, 0.2 + period(1.7));
    near(a.x, b.x, 1e-9);
    near(a.y, b.y, 1e-9);
  });
});

describe("tuyère de Laval (tables isentropiques)", () => {
  it("γ=1,4 : M=2 ↔ A/A*=1,6875, p/p0=0,1278", () => {
    near(areaRatio(2, 1.4), 1.6875, 1e-4);
    near(exitMach(1.6875, 1.4), 2, 1e-4);
    near(pressureRatio(2, 1.4), 0.1278, 1e-4);
  });
  it("ε=1 : Mach 1", () => near(exitMach(1, 1.2), 1, 1e-3));
  it("plus ε est grand, plus le Mach de sortie et la poussée dans le vide augmentent, la pression de sortie baisse", () => {
    const a = nozzle(100, 10, 100, 0);
    const b = nozzle(100, 40, 100, 0);
    expect(b.mach).toBeGreaterThan(a.mach);
    expect(b.cf).toBeGreaterThan(a.cf);
    expect(b.pe).toBeLessThan(a.pe);
  });
  it("la poussée à la pression ambiante du niveau de la mer est plus faible que dans le vide", () => {
    expect(nozzle(100, 20, 100, 1.013).thrust).toBeLessThan(nozzle(100, 20, 100, 0).thrust);
  });
  it("poussée proportionnelle à la section du col et à la pression chambre", () => {
    const a = nozzle(100, 20, 50, 0).thrust;
    near(nozzle(200, 20, 50, 0).thrust / a, 4, 1e-9);
    near(nozzle(100, 20, 100, 0).thrust / a, 2, 1e-9);
  });
  it("ordre de grandeur réaliste : col de 200 mm, 100 bar, ε=40 dans le vide ≈ 500–700 kN", () => {
    const t = nozzle(200, 40, 100, 0).thrust;
    expect(t).toBeGreaterThan(500);
    expect(t).toBeLessThan(700);
  });
  it("Cf dans le vide pour ε=40, γ=1,2 : environ 1,9", () => near(nozzle(100, 40, 100, 0).cf, 1.9, 0.1));
  it("tuyère adaptée quand pe = pa", () => {
    const pc = 100;
    const target = nozzle(100, 15, pc, 0).pe;
    expect(nozzle(100, 15, pc, target).adapted).toBe("adaptée");
    expect(nozzle(100, 15, pc, target * 3).adapted).toBe("sur-détendue");
    expect(nozzle(100, 15, pc, target / 3).adapted).toBe("sous-détendue");
  });
});

describe("télécoms : bilan de liaison", () => {
  it("affaiblissement en espace libre : 1 km à 1 GHz = 92,44 dB, +6 dB quand la distance double", () => {
    near(fspl(1, 1000), 92.44, 1e-9);
    near(fspl(2, 1000) - fspl(1, 1000), 6.0206, 1e-3);
    near(fspl(1, 2000) - fspl(1, 1000), 6.0206, 1e-3);
  });
  it("parabole d'1 m à 10 GHz : ≈ 37,8 dBi, faisceau ≈ 2,1°", () => {
    near(dishGain(1, 10000), 37.8, 0.1);
    near(beamwidth(1, 10000), 2.1, 0.05);
  });
  it("le gain monte de 6 dB quand le diamètre double", () => near(dishGain(2, 5000) - dishGain(1, 5000), 6.02, 0.01));
  it("liaison : puissance reçue et marge", () => {
    const l = link(10, 5000, 30, 1);
    near(l.rx, 30 + 2 * l.gain - l.loss, 1e-9);
    near(l.margin, l.rx + 90, 1e-9);
    expect(l.ok).toBe(true);
    expect(link(30, 700, 20, 0.3).ok).toBe(false); // grande distance, petite antenne : liaison perdue
  });
});

describe("réseau : routage", () => {
  it("sans panne : par R1–R2, 12 ms aller", () => {
    const r = route("Client", "Serveur");
    expect(r.path).toEqual(["Client", "Switch", "R1", "R2", "Serveur"]);
    expect(r.oneWayMs).toBe(10);
  });
  it("lien R1–R2 coupé : détour par R3, plus lent", () => {
    const i = LINKS.findIndex((l) => l.a === "R1" && l.b === "R2");
    const r = route("Client", "Serveur", i);
    expect(r.path).toEqual(["Client", "Switch", "R1", "R3", "R2", "Serveur"]);
    expect(r.oneWayMs).toBe(21);
  });
  it("un lien sans alternative coupé : injoignable", () => {
    for (const [a, b] of [["Client", "Switch"], ["Switch", "R1"], ["R2", "Serveur"]]) {
      const i = LINKS.findIndex((l) => l.a === a && l.b === b);
      const r = route("Client", "Serveur", i);
      expect(r.reachable).toBe(false);
      expect(r.path).toEqual([]);
    }
  });
});

describe("chimie : géométrie mesurée", () => {
  const byName = (n: string) => MOLECULES.find((m) => m.name === n)!;
  it("eau : O–H 0,957 Å, H–O–H 104,5°", () => {
    const m = measure(byName("Eau").atoms, byName("Eau").bonds);
    near(m.bondLength, 0.9572, 1e-6);
    near(m.angles[0], 104.52, 1e-6);
  });
  it("CO₂ linéaire : 180°, C=O 1,16 Å", () => {
    const m = measure(byName("Dioxyde de carbone").atoms, byName("Dioxyde de carbone").bonds);
    near(m.angles[0], 180, 1e-6);
    near(m.bondLength, 1.16, 1e-9);
  });
  it("méthane tétraédrique : 109,47° pour les 6 angles, C–H 1,087 Å", () => {
    const m = measure(byName("Méthane").atoms, byName("Méthane").bonds);
    expect(m.angles).toHaveLength(6);
    for (const a of m.angles) near(a, 109.4712, 1e-3);
    near(m.bondLength, 1.087, 1e-9);
  });
  it("ammoniac pyramidal : 106,7°, N–H 1,012 Å, 3 angles", () => {
    const m = measure(byName("Ammoniac").atoms, byName("Ammoniac").bonds);
    expect(m.angles).toHaveLength(3);
    for (const a of m.angles) near(a, 106.7, 1e-6);
    near(m.bondLength, 1.012, 1e-9);
  });
  it("masses molaires : eau 18,015, CO₂ 44,009, méthane 16,043, ammoniac 17,031 g/mol", () => {
    const m = (n: string) => molarMass(byName(n).atoms);
    near(m("Eau"), 18.015, 1e-3);
    near(m("Dioxyde de carbone"), 44.009, 1e-3);
    near(m("Méthane"), 16.043, 1e-3);
    near(m("Ammoniac"), 17.031, 1e-3);
  });
  it("outils de mesure", () => {
    near(dist([0, 0, 0], [3, 4, 0]), 5, 1e-12);
    near(angle([1, 0, 0], [0, 0, 0], [0, 1, 0]), 90, 1e-9);
  });
});

describe("biologie : ADN", () => {
  it("complémentarité", () => {
    expect(complement("A")).toBe("T");
    expect(complement("G")).toBe("C");
    expect((["A", "T", "G", "C"] as const).every((b) => complement(complement(b)) === b)).toBe(true);
  });
  it("séquence reproductible avec exactement la proportion GC demandée", () => {
    for (const [n, gc] of [[20, 50], [33, 25], [60, 0], [60, 100], [10, 37]] as const) {
      const s = sequence(n, gc);
      expect(s).toHaveLength(n);
      expect(stats(s).gcPercent).toBeCloseTo((100 * Math.round((n * gc) / 100)) / n, 9);
      expect(sequence(n, gc)).toEqual(s);
    }
  });
  it("température de fusion : plus de GC = plus élevée ; règle de Wallace pour les courtes", () => {
    expect(meltingTemp(sequence(40, 70))).toBeGreaterThan(meltingTemp(sequence(40, 30)));
    expect(meltingTemp(["A", "T", "G", "C"])).toBe(12); // 2·2 + 4·2
  });
  it("longueur 0,34 nm par paire, 10,5 paires par tour", () => {
    const s = stats(sequence(21, 50));
    near(s.lengthNm, 7.14, 1e-9);
    near(s.turns, 2, 1e-12);
  });
});

describe("archéologie : amphore", () => {
  const cyl: AmphoraShape = { height: 40, base: 10, belly: 10, bellyAt: 0.5, neck: 10, lip: 10, wall: 1 };
  it("cylindre : le rayon reste constant", () => {
    for (const y of [0, 10, 20, 39, 40]) near(radiusAt(cyl, y), 10, 1e-9);
  });
  it("cylindre : capacité = π(r−e)²·h (la paroi est prise en compte)", () => {
    near(measureAmphora(cyl).capacityL, (Math.PI * 81 * 40) / 1000, 0.01);
  });
  it("volume jusqu'à un niveau : cylindre π(r−e)²·h, plein = capacité, vide = 0", () => {
    near(volumeUpTo(cyl, 20), (Math.PI * 81 * 20) / 1000, 0.01);
    near(volumeUpTo(cyl, 40), measureAmphora(cyl).capacityL, 1e-6);
    expect(volumeUpTo(cyl, 0)).toBe(0);
    near(volumeUpTo(cyl, 999), volumeUpTo(cyl, 40), 1e-9); // niveau au-delà du bord : borné
  });
  it("le rayon passe par les repères et ne s'annule jamais", () => {
    const s: AmphoraShape = { height: 60, base: 6, belly: 16, bellyAt: 0.4, neck: 5, lip: 7, wall: 1 };
    near(radiusAt(s, 0), 6, 1e-9);
    near(radiusAt(s, 24), 16, 1e-9);
    near(radiusAt(s, 60), 7, 1e-9);
    for (let y = 0; y <= 60; y += 1) expect(radiusAt(s, y)).toBeGreaterThan(0);
  });
  it("une paroi plus épaisse réduit la capacité et augmente la masse", () => {
    const thin = { ...cyl, belly: 14, wall: 0.5 };
    const thick = { ...thin, wall: 1.5 };
    expect(measureAmphora(thick).capacityL).toBeLessThan(measureAmphora(thin).capacityL);
    expect(measureAmphora(thick).clayKg).toBeGreaterThan(measureAmphora(thin).clayKg);
  });
  it("ordre de grandeur d'une amphore : 60 cm, panse 32 cm → 15–30 L", () => {
    const m = measureAmphora({ height: 60, base: 5, belly: 16, bellyAt: 0.55, neck: 5, lip: 7, wall: 1 });
    expect(m.capacityL).toBeGreaterThan(15);
    expect(m.capacityL).toBeLessThan(30);
  });
});

describe("informatique : UAL 8 bits", () => {
  it("ET, OU, OU exclusif", () => {
    expect(alu(0b11001100, 0b10101010, 0).result).toBe(0b10001000);
    expect(alu(0b11001100, 0b10101010, 1).result).toBe(0b11101110);
    expect(alu(0b11001100, 0b10101010, 2).result).toBe(0b01100110);
  });
  it("addition : retenue 200+100 = 44 C=1", () => {
    const r = alu(200, 100, 3);
    expect(r.result).toBe(44);
    expect(r.carry).toBe(true);
  });
  it("addition : débordement signé 127+1 = 128 V=1, N=1", () => {
    const r = alu(127, 1, 3);
    expect(r.result).toBe(128);
    expect(r.overflow).toBe(true);
    expect(r.negative).toBe(true);
    expect(r.carry).toBe(false);
  });
  it("soustraction : 5−5 = 0 Z=1 ; 3−5 = 254 (emprunt)", () => {
    expect(alu(5, 5, 4).zero).toBe(true);
    const r = alu(3, 5, 4);
    expect(r.result).toBe(254);
    expect(r.carry).toBe(true);
    expect(r.overflow).toBe(false);
  });
  it("soustraction : −128−1 déborde", () => expect(alu(128, 1, 4).overflow).toBe(true));
  it("affichages", () => {
    expect(bits(0b10100101)).toEqual([1, 0, 1, 0, 0, 1, 0, 1]);
    expect(hex(10)).toBe("0A");
    expect(asciiOf(65)).toBe("A");
    expect(asciiOf(7)).toBe("—");
  });
  it("opération inconnue refusée", () => expect(() => alu(1, 1, 9)).toThrow());
});

describe("cybersécurité : robustesse d'un mot de passe", () => {
  it("8 caractères parmi 94 : ≈ 52,4 bits", () => near(strength(8, 94, 1e9).bits, 52.4, 0.05));
  it("un bit de plus double le temps", () => near(strength(9, 2, 1).seconds / strength(8, 2, 1).seconds, 2, 1e-9));
  it("4 chiffres à 1 essai/s : 5000 s en moyenne", () => near(strength(4, 10, 1).seconds, 5000, 1e-6));
  it("durées lisibles", () => {
    expect(humanTime(0.2)).toBe("moins d'une seconde");
    expect(humanTime(5000)).toContain("heures");
    expect(humanTime(3e7)).toContain("jours");
    expect(humanTime(3e8)).toContain("ans");
    expect(humanTime(Infinity)).toBe("pratiquement infini");
    expect(humanTime(1e40)).toBe("pratiquement infini");
  });
  it("très longs mots de passe : pas de NaN", () => {
    const s = strength(500, 94, 1e12);
    expect(Number.isNaN(s.bits) || Number.isNaN(s.seconds)).toBe(false);
  });
});

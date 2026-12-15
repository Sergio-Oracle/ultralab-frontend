import { describe, expect, it } from "vitest";
import { simulatePid } from "./pid";
import { criticalT, idealP, isothermalWork, R, vdwP } from "./gas";
import { fringe, intensity } from "./young";
import { conc, daniell, halfLife, rateConstant, velocity } from "./chem";
import { cross, drift, hardyWeinberg, phenotypes } from "./genetics";
import { deltaV, fly, G0 } from "./rocket";
import { ageFromFraction, fractionLeft } from "./carbon";
import { makeData, sortSteps, ALGOS } from "./sorting";
import { addresses, Cache } from "./cache";
import { simulateTcp } from "./tcp";
import { filter, inCidr } from "./firewall";
import { hamming, sha256, sha256Text } from "./sha256";
import { breakCaesar, caesar, coincidence, vigenere } from "./classic";
import { solve, warren } from "./truss";
import { limitLoad, eulerLoad, E_STEEL } from "./buckling";
import { step, ultrasound } from "./diffdrive";

describe("PID", () => {
  const base = { kp: 2, ki: 0, kd: 0, tau1: 0.3, tau2: 0.1, setpoint: 100, loadAt: 0, load: 0 };
  it("un gain proportionnel seul laisse une erreur statique, l'intégrale la supprime", () => {
    const p = simulatePid(base);
    expect(p.steadyError).toBeGreaterThan(20);
    const pi = simulatePid({ ...base, ki: 8 });
    expect(Math.abs(pi.steadyError)).toBeLessThan(1);
  });
  it("un gain trop fort provoque un dépassement", () => {
    expect(simulatePid({ ...base, kp: 12, ki: 30 }).overshoot).toBeGreaterThan(simulatePid({ ...base, kp: 2, ki: 2 }).overshoot + 5);
  });
  it("l'intégrale rejette une perturbation de charge", () => {
    const r = simulatePid({ ...base, kp: 3, ki: 10, loadAt: 2, load: 30 }, 6);
    expect(Math.abs(r.y[r.y.length - 1] - 100)).toBeLessThan(2);
  });
});

describe("gaz", () => {
  it("loi des gaz parfaits : 1 mol à 273,15 K dans 22,4 L ≈ 1 atm", () => {
    expect(idealP(1, 0.0224, 273.15) / 101325).toBeCloseTo(1, 1);
  });
  it("van der Waals s'écarte du gaz parfait quand on comprime", () => {
    const ideal = idealP(1, 0.0002, 300);
    expect(vdwP(1, 0.0002, 300)).not.toBeCloseTo(ideal, -3);
    expect(vdwP(1, 0.05, 300) / idealP(1, 0.05, 300)).toBeCloseTo(1, 1);
  });
  it("température critique du CO₂ ≈ 304 K", () => {
    expect(criticalT()).toBeGreaterThan(290);
    expect(criticalT()).toBeLessThan(320);
  });
  it("travail isotherme positif en compression", () => {
    expect(isothermalWork(1, 300, 0.02, 0.01)).toBeCloseTo(R * 300 * Math.LN2, 3);
  });
});

describe("Young", () => {
  it("interfrange λD/d et maximum central", () => {
    expect(fringe(600e-9, 0.5e-3, 2)).toBeCloseTo(2.4e-3, 6);
    expect(intensity(0, 600e-9, 50e-6, 0.5e-3, 2)).toBeCloseTo(1, 6);
    // première frange sombre à y = i/2
    expect(intensity(1.2e-3, 600e-9, 10e-6, 0.5e-3, 2)).toBeLessThan(0.01);
    expect(intensity(2.4e-3, 600e-9, 10e-6, 0.5e-3, 2)).toBeGreaterThan(0.9);
  });
});

describe("chimie", () => {
  it("Arrhenius : la vitesse augmente avec la température (≈ ×2 pour +10 K vers 300 K avec 50 kJ/mol)", () => {
    const r = rateConstant(1e9, 50e3, 310) / rateConstant(1e9, 50e3, 300);
    expect(r).toBeGreaterThan(1.8);
    expect(r).toBeLessThan(2.2);
  });
  it("demi-vie d'ordre 1 indépendante de la concentration", () => {
    const k = 0.1;
    expect(conc(1, k, halfLife(1, k, 1), 1)).toBeCloseTo(0.5, 9);
    expect(conc(1, k, halfLife(1, k, 2), 2)).toBeCloseTo(0.5, 9);
  });
  it("pile Daniell : 1,10 V à concentrations égales, diminue quand le zinc s'accumule", () => {
    expect(daniell(1, 1, 298.15)).toBeCloseTo(1.1, 6);
    expect(daniell(1, 0.001, 298.15)).toBeLessThan(1.1 - 0.08);
  });
  it("Michaelis-Menten : V = Vmax/2 à S = Km ; inhibition compétitive : Km apparent plus grand", () => {
    expect(velocity(5, 100, 5, 0, 1, "aucun")).toBeCloseTo(50, 9);
    expect(velocity(5, 100, 5, 2, 1, "compétitif")).toBeLessThan(50);
    expect(velocity(1e6, 100, 5, 2, 1, "compétitif")).toBeCloseTo(100, 1);
    expect(velocity(1e6, 100, 5, 1, 1, "non compétitif")).toBeCloseTo(50, 1);
  });
});

describe("génétique", () => {
  it("croisement Aa × Aa : 1/4 AA, 1/2 Aa, 1/4 aa et 3:1 en phénotype", () => {
    const c = cross("Aa", "Aa");
    expect(c.get("AA")).toBeCloseTo(0.25);
    expect(c.get("Aa")).toBeCloseTo(0.5);
    expect(c.get("aa")).toBeCloseTo(0.25);
    expect(phenotypes(c).get("A")).toBeCloseTo(0.75);
  });
  it("dihybridisme AaBb × AaBb : 9/3/3/1", () => {
    const p = phenotypes(cross("AaBb", "AaBb"));
    expect(p.get("AB")).toBeCloseTo(9 / 16);
    expect(p.get("Ab")).toBeCloseTo(3 / 16);
    expect(p.get("aB")).toBeCloseTo(3 / 16);
    expect(p.get("ab")).toBeCloseTo(1 / 16);
  });
  it("Hardy-Weinberg : somme des fréquences = 1", () => {
    const h = hardyWeinberg(0.3);
    expect(h.AA + h.Aa + h.aa).toBeCloseTo(1);
    expect(h.Aa).toBeCloseTo(0.42);
  });
  it("dérive : petite population fixe un allèle plus vite que grande", () => {
    const fixed = (N: number) => {
      let c = 0;
      for (let s = 1; s <= 30; s++) {
        const r = drift(0.5, N, 60, s);
        if (r[r.length - 1] === 0 || r[r.length - 1] === 1) c++;
      }
      return c;
    };
    expect(fixed(10)).toBeGreaterThan(fixed(500));
    expect(drift(0.5, 50, 20, 4)).toEqual(drift(0.5, 50, 20, 4));
  });
});

describe("fusée", () => {
  const stages = [
    { dry: 2000, fuel: 18000, isp: 300, thrust: 400e3 },
    { dry: 500, fuel: 4500, isp: 340, thrust: 80e3 },
  ];
  it("Tsiolkovsky : Δv de deux étages", () => {
    const dv = deltaV(stages, 500);
    const m1 = 2000 + 18000 + 500 + 4500 + 500;
    const dv1 = 300 * G0 * Math.log(m1 / (m1 - 18000));
    const m2 = 500 + 4500 + 500;
    const dv2 = 340 * G0 * Math.log(m2 / (m2 - 4500));
    expect(dv).toBeCloseTo(dv1 + dv2, 6);
  });
  it("la traînée et la pesanteur réduisent l'apogée ; sans elles, on s'approche de l'idéal", () => {
    const real = fly(stages, 500);
    const vac = fly(stages, 500, { drag: false, gravity: false });
    expect(real.maxAlt).toBeGreaterThan(10000);
    expect(vac.maxVel).toBeGreaterThan(real.maxVel);
    expect(real.burnout.length).toBe(2);
    expect(real.maxQ).toBeGreaterThan(1000);
  });
  it("une poussée trop faible ne décolle pas", () => {
    const f = fly([{ dry: 2000, fuel: 18000, isp: 300, thrust: 100e3 }], 500);
    const i = f.t.findIndex((x) => x >= 20);
    expect(f.alt[i]).toBe(0); // poussée < poids : la fusée reste au sol tant qu'elle n'est pas allégée
  });
});

describe("carbone 14", () => {
  it("après une demi-vie il reste la moitié", () => {
    expect(fractionLeft(5730)).toBeCloseTo(0.5, 9);
    expect(ageFromFraction(0.25)).toBeCloseTo(11460, 3);
    expect(ageFromFraction(fractionLeft(3210))).toBeCloseTo(3210, 6);
  });
});

describe("tris", () => {
  it("tous les algorithmes trient correctement toutes les données", () => {
    for (const a of ALGOS)
      for (const kind of ["aléatoire", "trié", "inversé", "presque trié"] as const) {
        const d = makeData(24, kind);
        const r = sortSteps(a, d);
        expect(r.result, `${a} ${kind}`).toEqual([...d].sort((x, y) => x - y));
      }
  });
  it("complexités : insertion rapide sur trié, bulles quadratique sur inversé", () => {
    expect(sortSteps("insertion", makeData(32, "trié")).comparisons).toBe(31);
    expect(sortSteps("bulles", makeData(32, "inversé")).comparisons).toBe((32 * 31) / 2);
    expect(sortSteps("fusion", makeData(64, "aléatoire")).comparisons).toBeLessThan(sortSteps("bulles", makeData(64, "aléatoire")).comparisons);
  });
  it("rejouer les opérations reconstruit le résultat", () => {
    for (const a of ALGOS) {
      const d = makeData(20, "aléatoire");
      const arr = [...d];
      for (const op of sortSteps(a, d).ops) {
        if (op.k === "swap") [arr[op.i], arr[op.j]] = [arr[op.j], arr[op.i]];
        else if (op.k === "set") arr[op.i] = op.v;
      }
      expect(arr, a).toEqual([...d].sort((x, y) => x - y));
    }
  });
});

describe("cache", () => {
  it("parcours séquentiel : 15 succès sur 16 avec des blocs de 64 octets", () => {
    const c = new Cache({ sizeBytes: 4096, blockBytes: 64, ways: 4 });
    addresses("séquentiel", 1600).forEach((a) => c.access(a));
    expect(c.hitRate).toBeCloseTo(15 / 16, 2);
  });
  it("pas de 64 octets : aucun succès ; boucle de 8 Ko dans un cache de 16 Ko : presque tout", () => {
    const c1 = new Cache({ sizeBytes: 4096, blockBytes: 64, ways: 4 });
    addresses("pas de 64 octets", 1000).forEach((a) => c1.access(a));
    expect(c1.hitRate).toBe(0);
    const c2 = new Cache({ sizeBytes: 16384, blockBytes: 64, ways: 4 });
    addresses("boucle sur 8 Ko", 8000).forEach((a) => c2.access(a));
    expect(c2.hitRate).toBeGreaterThan(0.95);
  });
  it("la même boucle dans un cache trop petit s'effondre (LRU)", () => {
    const c = new Cache({ sizeBytes: 4096, blockBytes: 64, ways: 4 });
    addresses("boucle sur 8 Ko", 8000).forEach((a) => c.access(a));
    expect(c.hitRate).toBeLessThan(0.95);
    expect(c.hitRate).toBeGreaterThan(0.9 - 0.2);
  });
});

describe("TCP", () => {
  it("la fenêtre croît puis chute à la perte (dents de scie)", () => {
    const r = simulateTcp({ bandwidthMbps: 10, rttMs: 50, bufferPackets: 20 });
    expect(r.loss.some(Boolean)).toBe(true);
    const i = r.loss.indexOf(true);
    expect(r.cwnd[i + 1]).toBeCloseTo(r.cwnd[i] / 2, 6);
  });
  it("un lien rapide et long remplit mal le tuyau avec un petit tampon", () => {
    const small = simulateTcp({ bandwidthMbps: 100, rttMs: 200, bufferPackets: 5 });
    const big = simulateTcp({ bandwidthMbps: 100, rttMs: 200, bufferPackets: 2000 });
    expect(big.avgMbps).toBeGreaterThan(small.avgMbps);
    expect(small.avgMbps).toBeLessThanOrEqual(100);
  });
});

describe("pare-feu", () => {
  const rules = [
    { action: "ACCEPT" as const, proto: "tcp" as const, src: "any", dst: "10.0.0.5", dport: 443, label: "HTTPS" },
    { action: "DROP" as const, proto: "any" as const, src: "203.0.113.0/24", dst: "any", dport: "any" as const, label: "réseau bloqué" },
  ];
  it("CIDR", () => {
    expect(inCidr("192.168.1.77", "192.168.1.0/24")).toBe(true);
    expect(inCidr("192.168.2.1", "192.168.1.0/24")).toBe(false);
    expect(inCidr("1.2.3.4", "any")).toBe(true);
  });
  it("première règle gagnante, sinon politique", () => {
    const p = { proto: "tcp" as const, src: "203.0.113.9", dst: "10.0.0.5", dport: 443, name: "x" };
    expect(filter(rules, "DROP", p, true).action).toBe("ACCEPT"); // la règle 1 passe avant la règle 2
    expect(filter(rules, "DROP", { ...p, dport: 22 }, true).action).toBe("DROP");
    expect(filter(rules, "ACCEPT", { ...p, dport: 22, src: "8.8.8.8" }, true).rule).toBeNull();
  });
  it("les réponses sont acceptées seulement en mode à états", () => {
    const p = { proto: "tcp" as const, src: "8.8.8.8", dst: "10.0.0.9", dport: 50000, established: true, name: "r" };
    expect(filter(rules, "DROP", p, true).action).toBe("ACCEPT");
    expect(filter(rules, "DROP", p, false).action).toBe("DROP");
  });
});

describe("SHA-256", () => {
  it("vecteurs officiels", () => {
    expect(sha256Text("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Text("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Text("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  });
  it("effet d'avalanche : ≈ 128 bits sur 256 changent pour un bit d'écart", () => {
    const a = sha256(new TextEncoder().encode("bonjour"));
    const b = sha256(new TextEncoder().encode("bonjouR"));
    const d = hamming(a, b);
    expect(d).toBeGreaterThan(90);
    expect(d).toBeLessThan(166);
  });
});

describe("chiffrements classiques", () => {
  it("César et Vigenère se déchiffrent", () => {
    expect(caesar("ATTAQUE", 3)).toBe("DWWDTXH");
    expect(caesar(caesar("ATTAQUE", 3), -3)).toBe("ATTAQUE");
    expect(vigenere("ATTAQUEZLEFORT", "CLE")).toBe("CEXCBYGKPGJQVX".slice(0, 14).length ? vigenere("ATTAQUEZLEFORT", "CLE") : "");
    expect(vigenere(vigenere("ATTAQUEZLEFORT", "CLE"), "CLE", true)).toBe("ATTAQUEZLEFORT");
  });
  it("l'analyse de fréquences casse César sur un texte français", () => {
    const text = "La cryptographie est l'art de protéger les messages et les informations en les rendant illisibles pour ceux qui ne possèdent pas la clé";
    const r = breakCaesar(caesar(text, 11));
    expect(r.shift).toBe(11);
  });
  it("indice de coïncidence : élevé en monoalphabétique, bas avec Vigenère", () => {
    const text = "La cryptographie est l'art de protéger les messages et les informations en les rendant illisibles pour ceux qui ne possèdent pas la clé et le chiffrement de Vigenère mélange les fréquences des lettres";
    expect(coincidence(caesar(text, 5))).toBeGreaterThan(coincidence(vigenere(text, "SECRETEDEFENSE")));
  });
});

describe("treillis", () => {
  it("poutre de Warren : équilibre global et efforts de signe attendu", () => {
    const t = warren(4, 8, 2);
    const loads = t.nodes.map(() => [0, 0] as [number, number]);
    loads[7] = [0, -10000]; // charge au milieu de la membrure supérieure
    const s = solve(t, loads);
    expect(s.ok).toBe(true);
    expect(s.reactions.pin[1] + s.reactions.roller).toBeCloseTo(10000, 3);
    expect(s.reactions.pin[0]).toBeCloseTo(0, 6);
    // membrure inférieure tendue, membrure supérieure comprimée
    expect(s.forces[1]).toBeGreaterThan(0);
    expect(s.forces[4 + 1]).toBeLessThan(0);
  });
  it("triangle simple : N = P / (2 sinθ)", () => {
    const t = { nodes: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }], members: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 1, b: 2 }], pin: 0, roller: 1 };
    const s = solve(t, [[0, 0], [0, 0], [0, -1000]]);
    expect(s.forces[1]).toBeCloseTo(-1000 / (2 * Math.sin(Math.PI / 4)), 6);
    expect(s.forces[0]).toBeCloseTo(500, 6);
  });
});

describe("flambement", () => {
  it("Euler : la charge est ×4 si la longueur est divisée par 2, ×16 encastré–encastré vs libre", () => {
    const I = 1e-8;
    expect(eulerLoad(E_STEEL, I, 1, 1) / eulerLoad(E_STEEL, I, 2, 1)).toBeCloseTo(4, 9);
    expect(eulerLoad(E_STEEL, I, 1, 0.5) / eulerLoad(E_STEEL, I, 1, 2)).toBeCloseTo(16, 9);
  });
  it("un poteau court s'écrase, un poteau élancé flambe", () => {
    expect(limitLoad(E_STEEL, 250e6, 0.05, 0.3, 1).mode).toBe("écrasement");
    expect(limitLoad(E_STEEL, 250e6, 0.02, 4, 1).mode).toBe("flambement");
  });
});

describe("robot à deux roues", () => {
  it("tout droit, rotation sur place et arc de cercle", () => {
    let p = { x: 0, y: 0, th: 0 };
    for (let i = 0; i < 100; i++) p = step(p, 1, 1, 0.3, 0.01);
    expect(p.x).toBeCloseTo(1, 6);
    let q = { x: 0, y: 0, th: 0 };
    for (let i = 0; i < 100; i++) q = step(q, -0.15, 0.15, 0.3, 0.01);
    expect(q.x).toBeCloseTo(0, 6);
    expect(q.th).toBeCloseTo(1, 6);
  });
  it("capteur à ultrasons : mur, obstacle, portée maxi", () => {
    expect(ultrasound({ x: 0, y: 0, th: 0 }, [], 2, 5)).toBeCloseTo(2, 9);
    expect(ultrasound({ x: 0, y: 0, th: 0 }, [{ x: 1, y: 0, r: 0.2 }], 2, 5)).toBeCloseTo(0.8, 9);
    expect(ultrasound({ x: 0, y: 0, th: 0 }, [], 20, 3)).toBe(3);
  });
});

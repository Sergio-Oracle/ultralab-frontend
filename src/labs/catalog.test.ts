import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { build, CATALOG, inLab } from "./catalog";
import { LABS, type Equipment } from "./kit";
import { ARM, deg, forwardKinematics } from "./sim/robot";

beforeAll(() => {
  // Pas de navigateur ici : un faux canevas suffit pour les étiquettes de texte.
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }),
  };
});

const bad = /NaN|undefined|Infinity|null/;
const counts = (e: Equipment) => {
  let meshes = 0;
  e.root.traverse((o) => ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) && meshes++);
  return meshes;
};
const noBadText = (e: Equipment, where: string) => {
  const r = e.readout();
  expect(r.length, `${e.name} ${where} : aucune mesure`).toBeGreaterThan(0);
  for (const m of r) expect(`${m.label} ${m.value}`, `${e.name} ${where}`).not.toMatch(bad);
};

describe("catalogue", () => {
  it("chaque laboratoire a au moins un équipement, clés uniques", () => {
    for (const lab of LABS) expect(inLab(lab.id).length, lab.name).toBeGreaterThan(0);
    expect(new Set(CATALOG.map((s) => s.key)).size).toBe(CATALOG.length);
    for (const s of CATALOG) expect(LABS.some((l) => l.id === s.lab)).toBe(true);
  });
  it("équipement inconnu refusé", () => expect(() => build("nimporte-quoi")).toThrow());

  for (const spec of CATALOG) {
    describe(spec.name, () => {
      it("textes et paramètres cohérents", () => {
        expect(spec.blurb.length).toBeGreaterThan(20);
        expect(spec.experiment.length).toBeGreaterThan(40);
        for (const p of spec.params) {
          expect(p.min).toBeLessThan(p.max);
          expect(p.value).toBeGreaterThanOrEqual(p.min);
          expect(p.value).toBeLessThanOrEqual(p.max);
          if (p.options) expect(p.options.length).toBe(p.max - p.min + 1);
        }
      });
      it("aucune mesure absurde, aux valeurs par défaut, minimales et maximales de chaque paramètre", () => {
        const e = build(spec.key);
        noBadText(e, "défaut");
        for (const p of spec.params) {
          for (const v of [p.min, p.max]) {
            e.setParam(p.id, v);
            noBadText(e, `${p.id}=${v}`);
            e.update?.(0.05);
          }
          e.setParam(p.id, p.value);
        }
        for (const which of ["min", "max"] as const) {
          for (const p of spec.params) e.setParam(p.id, p[which]);
          noBadText(e, `tout au ${which}`);
          for (let i = 0; i < 20; i++) e.update?.(0.03);
        }
        e.dispose();
      });
      it("valeurs bornées, arrondies au pas ; paramètre inconnu ou non numérique ignoré", () => {
        const e = build(spec.key);
        const p = spec.params[0];
        expect(e.setParam(p.id, p.max + 1000)).toBe(p.max);
        expect(e.setParam(p.id, p.min - 1000)).toBe(p.min);
        const before = e.getParam(p.id);
        expect(e.setParam(p.id, NaN)).toBe(before);
        expect(e.setParam("nimporte-quoi", 3)).toBeUndefined();
        expect(e.getParam(p.id)).toBe(before);
        e.dispose();
      });
      it("pas de fuite : rebâtir de nombreuses fois ne fait pas grossir la scène", () => {
        const e = build(spec.key);
        const base = counts(e);
        const p = spec.params[0];
        for (let i = 0; i < 30; i++) {
          e.setParam(p.id, i % 2 ? p.max : p.min);
          e.setParam(p.id, p.value);
        }
        expect(counts(e)).toBe(base);
        e.dispose();
      });
      it("pièces saisissables : paramètre existant, glissé non nul, valeurs bornées", () => {
        const e = build(spec.key);
        for (const h of e.handles) {
          const p = e.params.find((q) => q.id === h.param);
          expect(p, `${h.id} : paramètre ${h.param}`).toBeDefined();
          expect(h.parts.length, `${h.id} : pièces`).toBeGreaterThan(0);
          expect(h.label.length).toBeGreaterThan(8);
          const vals = Object.fromEntries(e.params.map((q) => [q.id, e.getParam(q.id)]));
          if (h.press) {
            // bouton : la valeur proposée reste dans le paramètre, quel que soit l'état de départ
            for (let i = 0; i < p!.max - p!.min + 2; i++) {
              const nv = h.press(Object.fromEntries(e.params.map((q) => [q.id, e.getParam(q.id)])));
              expect(nv, `${h.id} : valeur`).not.toBeNull();
              expect(e.setParam(h.param, nv!)).toBe(nv);
            }
            continue;
          }
          const [a, b] = h.track(vals);
          expect(a.distanceTo(b), `${h.id} : course du glissé`).toBeGreaterThan(0.5);
          for (const c of [a, b]) expect(Number.isFinite(c.x + c.y + c.z)).toBe(true);
          // glisser très loin dans les deux sens ne sort jamais du paramètre
          const [v0, v1] = h.ends ?? [p!.min, p!.max];
          for (const t of [-5, 5]) {
            const v = e.setParam(h.param, e.getParam(h.param) + t * (v1 - v0));
            expect(v).toBeGreaterThanOrEqual(p!.min);
            expect(v).toBeLessThanOrEqual(p!.max);
          }
        }
        e.dispose();
      });
      it("tient dans son cadre et se comporte comme un objet de la scène", () => {
        const e = build(spec.key);
        expect(e.orbitable).toBe(true);
        expect(e.spins).toBe(false);
        const box = new THREE.Box3().setFromObject(e.root);
        const size = box.getSize(new THREE.Vector3());
        expect(Math.max(size.x, size.y, size.z)).toBeLessThan(8); // reste de l'ordre de grandeur d'un modèle (≈ 2–4 unités)
        expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(1);
        e.dispose();
      });
    });
  }
});

describe("pièces saisissables des instruments réalistes", () => {
  it("le dosage, le pendule et la lentille ont leurs pièces", () => {
    expect(build("dosage").handles.map((h) => h.id)).toEqual(["robinet"]);
    expect(build("rlc").handles.map((h) => h.id)).toEqual(["R", "L", "C", "f", "V"]);
    expect(build("pendule").handles.map((h) => h.id)).toEqual(["masse", "noix"]);
    expect(build("lentille").handles.map((h) => h.id)).toEqual(["objet", "lentille"]);
  });
  it("dosage : une manipulation soignée est compatible, une erreur de manipulation est détectée", () => {
    const e = build("dosage");
    const at = (defaut: number) => {
      e.setParam("acid", 2);
      e.setParam("defaut", defaut);
      return Object.fromEntries(e.readout().map((r) => [r.label, r]));
    };
    const ok = at(0)["Accord avec la solution préparée"];
    expect(ok.value).toMatch(/^compatible/);
    expect(ok.warn).toBeFalsy();
    expect(at(0)["Concentration déduite Cb·Ve/Va"].value).toMatch(/±/);
    const pipette = at(2)["Accord avec la solution préparée"];
    expect(pipette.value).toMatch(/^incompatible/);
    expect(pipette.warn).toBe(true);
    expect(at(1)["Accord avec la solution préparée"].value).toMatch(/^incompatible/);
    expect(at(3)["pH lu au pH-mètre"].warn).toBe(true);
  });
  it("instruments de mesure d'électronique : chaque erreur de manipulation se voit dans les mesures", () => {
    const val = (e: Equipment, label: RegExp) => e.readout().find((r) => label.test(r.label))!;
    const sc = build("oscilloscope");
    sc.setParam("vdiv", 3);
    const ok = val(sc, /CH1 · signal : amplitude/).value;
    expect(ok).toMatch(/^4/);
    sc.setParam("probe", 1);
    expect(val(sc, /CH1 · signal : amplitude/).value).toMatch(/^0,4/);
    expect(val(sc, /Attention/).warn).toBe(true);
    sc.setParam("probe", 0);
    sc.setParam("vdiv", 0);
    expect(val(sc, /CH1 · signal : amplitude/).warn).toBe(true);
    const gbf = build("gbf");
    expect(val(gbf, /Rapport/).warn).toBeFalsy();
    gbf.setParam("load", 2);
    expect(val(gbf, /Rapport/).value).toBe("2");
    expect(val(gbf, /Rapport/).warn).toBe(true);
    const mm = build("multimetre");
    expect(val(mm, /Affichage/).value).toMatch(/^5,0/);
    mm.setParam("range", 1);
    expect(val(mm, /Affichage/).value).toBe("OL");
    mm.setParam("range", 2);
    mm.setParam("mode", 3);
    mm.setParam("wiring", 0);
    mm.setParam("R1", 0);
    mm.setParam("E", 12);
    mm.setParam("range", 3);
    expect(mm.readout().some((r) => /Fusible grillé/.test(r.value))).toBe(true);
    const ps = build("alimentation");
    expect(val(ps, /Mode de fonctionnement/).value).toMatch(/CV/);
    ps.setParam("ilim", 0.2);
    expect(val(ps, /Mode de fonctionnement/).value).toMatch(/CC/);
    expect(val(ps, /Tension de sortie/).value).toMatch(/^4,4/);
    const lc = build("rlc-metre");
    expect(val(lc, /Lecture/).value).toMatch(/^Ls = (9|10|11)/);
    lc.setParam("freq", 3);
    expect(lc.readout().some((r) => r.label === "Attention")).toBe(false);
    lc.setParam("part", 2);
    lc.setParam("freq", 1);
    expect(val(lc, /Lecture/).value).toMatch(/^Cs = \d+(,\d+)? ± \d+(,\d+)? nF/);
  });
  it("figer le pendule tenu à la main : plus de mouvement", () => {
    const e = build("pendule");
    const masse = e.handles.find((h) => h.id === "masse")!;
    masse.hold!(true);
    const before = masse.grabValue!();
    for (let i = 0; i < 30; i++) e.update?.(0.05);
    expect(masse.grabValue!()).toBe(before);
    masse.hold!(false);
    for (let i = 0; i < 30; i++) e.update?.(0.05);
    expect(masse.grabValue!()).not.toBe(before);
  });
});

describe("bras robotique : le dessin 3D et le calcul s'accordent", () => {
  it("la pince dessinée est à la position calculée, pour des poses variées", () => {
    const e = build("bras-robot");
    const tip = e.root.getObjectByName("tip")!;
    for (const [yaw, sh, el] of [[0, 0, 0], [90, 30, -60], [-45, 60, 100], [180, -20, 45], [37, 10, -10]]) {
      e.setParam("yaw", yaw);
      e.setParam("shoulder", sh);
      e.setParam("elbow", el);
      e.root.updateWorldMatrix(true, true);
      const world = tip.getWorldPosition(new THREE.Vector3());
      const fk = forwardKinematics({ yaw: deg(yaw), shoulder: deg(sh), elbow: deg(el) }).tip;
      // le contenu est mis à l'échelle k et décalé de −centre·k
      const k = 3.4 / 3.8;
      expect(world.x).toBeCloseTo(fk.x * k, 5);
      expect(world.y).toBeCloseTo((fk.y - 1.15) * k, 5);
      expect(world.z).toBeCloseTo(fk.z * k, 5);
    }
    e.dispose();
  });
  it("la cible est atteignable : une pose existe à moins de 10 cm", () => {
    let best = Infinity;
    for (let y = -180; y <= 180; y += 2) for (let s = -60; s <= 90; s += 3) for (let el = -150; el <= 150; el += 3) {
      const t = forwardKinematics({ yaw: deg(y), shoulder: deg(s), elbow: deg(el) });
      if (t.belowFloor) continue;
      best = Math.min(best, Math.hypot(t.tip.x - 1.1, t.tip.y - 1.0, t.tip.z + 0.8));
    }
    expect(best).toBeLessThan(0.1);
    expect(ARM.upper + ARM.fore).toBeGreaterThan(1.36);
  });
  it("la mesure annonce « atteinte » exactement sur la cible", () => {
    const e = build("bras-robot");
    // pose trouvée par balayage grossier puis affinée
    let bestPose = [0, 0, 0], best = Infinity;
    for (let y = -180; y <= 180; y += 1) for (let s = -60; s <= 90; s += 2) for (let el = -150; el <= 150; el += 2) {
      const t = forwardKinematics({ yaw: deg(y), shoulder: deg(s), elbow: deg(el) });
      const d = Math.hypot(t.tip.x - 1.1, t.tip.y - 1.0, t.tip.z + 0.8);
      if (!t.belowFloor && d < best) [best, bestPose] = [d, [y, s, el]];
    }
    e.setParam("yaw", bestPose[0]);
    e.setParam("shoulder", bestPose[1]);
    e.setParam("elbow", bestPose[2]);
    expect(e.readout().some((m) => m.label === "Cible" && m.value.includes("atteinte"))).toBe(true);
    e.setParam("shoulder", -60);
    e.setParam("elbow", -20);
    expect(e.readout().some((m) => m.label === "Cible")).toBe(false);
    e.dispose();
  });
});

describe("mesures cohérentes avec les modèles", () => {
  const read = (e: Equipment, label: string) => e.readout().find((m) => m.label.startsWith(label))?.value ?? "";
  it("molécule : eau 104,5°, CO₂ 180°, méthane 109,5°, ammoniac 106,7°", () => {
    const e = build("molecule");
    const expected = ["104.5", "180.0", "109.5", "106.7"];
    expected.forEach((a, i) => {
      e.setParam("mol", i);
      expect(read(e, "Angle")).toContain(a);
    });
    e.dispose();
  });
  it("molécule : le nombre de formes suit la molécule (atomes + liaisons)", () => {
    const e = build("molecule");
    const nb = [3 + 2, 3 + 2, 5 + 4, 4 + 3];
    e.setParam("mol", 0);
    const socle = counts(e) - nb[0]; // socle, potence et boutons : fixes
    nb.forEach((n, i) => {
      e.setParam("mol", i);
      expect(counts(e)).toBe(n + socle);
    });
    e.dispose();
  });
  it("molécule : l'agitation fait varier la longueur de liaison mais pas les angles", () => {
    const e = build("molecule");
    e.setParam("amp", 1);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      e.update?.(0.05);
      seen.add(read(e, "Longueur"));
      expect(read(e, "Angle")).toContain("104.5");
    }
    expect(seen.size).toBeGreaterThan(5);
    e.dispose();
  });
  it("UAL : 200 + 100 allume la retenue ; 127 + 1 le débordement", () => {
    const e = build("ual");
    expect(read(e, "Indicateurs")).toContain("C=1");
    e.setParam("a", 127);
    e.setParam("b", 1);
    expect(read(e, "Indicateurs")).toContain("V=1");
    expect(read(e, "Indicateurs")).toContain("C=0");
    expect(read(e, "Résultat")).toContain("10000000");
    e.dispose();
  });
  it("réseau : chaque panne a l'effet attendu", () => {
    const e = build("reseau");
    expect(read(e, "Chemin")).toContain("R1 → R2");
    e.setParam("cut", 3); // R1 – R2
    expect(read(e, "Chemin")).toContain("R3");
    for (const cut of [1, 2, 6]) {
      e.setParam("cut", cut);
      expect(read(e, "Serveur")).toContain("injoignable");
    }
    e.setParam("cut", 0);
    e.setParam("lat", 20);
    expect(read(e, "Chemin")).toContain("R3"); // 20 ms > 16 ms par R3
    e.setParam("lat", 16);
    expect(read(e, "Chemin")).toContain("R1 → R2"); // égalité : la voie directe reste préférée
    e.dispose();
  });
  it("tuyère : adaptée au bon ε, et la poussée suit la physique", () => {
    const e = build("tuyere");
    const thrust = () => parseFloat(read(e, "Poussée"));
    e.setParam("amb", 0);
    const vacuum = thrust();
    e.setParam("amb", 1);
    expect(thrust()).toBeLessThan(vacuum);
    e.setParam("amb", 0);
    e.setParam("eps", 60);
    expect(thrust()).toBeGreaterThan(vacuum);
    e.dispose();
  });
  it("liaison radio : se coupe avec la distance, se rétablit avec une plus grande parabole", () => {
    const e = build("liaison-radio");
    e.setParam("f", 0.7);
    e.setParam("D", 0.3);
    e.setParam("p", 10);
    e.setParam("d", 50);
    expect(read(e, "Liaison")).toContain("coupée");
    e.setParam("D", 3);
    expect(read(e, "Liaison")).toContain("établie");
    e.dispose();
  });
  it("coffre : plus de caractères = plus de bits, verdict qui change", () => {
    const e = build("coffre");
    e.setParam("len", 4);
    e.setParam("alpha", 0);
    e.setParam("rate", 12);
    expect(read(e, "Verdict")).toContain("faible");
    e.setParam("len", 24);
    e.setParam("alpha", 3);
    expect(read(e, "Verdict")).toContain("fort");
    expect(parseFloat(read(e, "Entropie"))).toBeGreaterThan(150);
    e.dispose();
  });
  it("amphore : capacité réaliste par défaut, remplissage proportionnel", () => {
    const e = build("amphore");
    const cap = parseFloat(read(e, "Capacité"));
    expect(cap).toBeGreaterThan(15);
    expect(cap).toBeLessThan(35);
    e.setParam("fill", 100);
    expect(parseFloat(read(e, "Contenu"))).toBeCloseTo(cap, 1);
    e.setParam("fill", 0);
    expect(parseFloat(read(e, "Contenu"))).toBe(0);
    e.dispose();
  });
  it("ADN : 21 paires = 2 tours exactement", () => {
    const e = build("adn");
    e.setParam("n", 21);
    expect(read(e, "Tours")).toBe("2.00");
    e.dispose();
  });
  it("orbite : a = 1 UA, e = 0 → 1 an et 29,8 km/s", () => {
    const e = build("orbite");
    e.setParam("a", 1);
    e.setParam("e", 0);
    expect(read(e, "Période")).toContain("1.00");
    expect(read(e, "Vitesse")).toContain("29.8");
    e.dispose();
  });
});

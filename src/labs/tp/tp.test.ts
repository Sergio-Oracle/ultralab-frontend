import { beforeAll, describe, expect, it } from "vitest";
import { CATALOG, build } from "../catalog";
import { TPS, tpById } from "./index";

beforeAll(() => {
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }),
  };
});

const bad = /NaN|undefined|Infinity|null/;

describe("bibliothèque de TP", () => {
  it("identifiants uniques, au moins quinze TP en électronique", () => {
    expect(new Set(TPS.map((t) => t.id)).size).toBe(TPS.length);
    expect(TPS.filter((t) => t.lab === "physique").length).toBeGreaterThanOrEqual(15);
  });

  for (const tp of TPS) {
    describe(tp.id, () => {
      const spec = CATALOG.find((s) => s.key === tp.equipment);
      it("instrument connu, textes présents, critères sans points imposés", () => {
        expect(spec, `équipement ${tp.equipment}`).toBeDefined();
        expect(tp.titre.length).toBeGreaterThan(10);
        expect(tp.enonce.length).toBeGreaterThan(80);
        expect(tp.objectifs.length).toBeGreaterThanOrEqual(2);
        expect(tp.criteres.length).toBeGreaterThanOrEqual(3);
        expect(tp.steps.length).toBeGreaterThanOrEqual(3);
        expect(tp.duree).toBeGreaterThan(0);
        expect(spec?.lab).toBe(tp.lab);
      });
      it("réglages des étapes valides (paramètre existant, valeur dans l'intervalle et sur le pas)", () => {
        const ids = new Map(spec!.params.map((p) => [p.id, p]));
        for (const s of tp.steps) {
          expect(s.text.length).toBeGreaterThan(5);
          if (s.set) {
            const p = ids.get(s.set.param);
            expect(p, `set ${s.set.param}`).toBeDefined();
            expect(s.set.value).toBeGreaterThanOrEqual(p!.min);
            expect(s.set.value).toBeLessThanOrEqual(p!.max);
            expect(Math.abs((s.set.value - p!.min) / p!.step - Math.round((s.set.value - p!.min) / p!.step))).toBeLessThan(1e-6);
          }
          if (s.when) {
            const p = ids.get(s.when.param);
            expect(p, `when ${s.when.param}`).toBeDefined();
            expect(s.when.min).toBeGreaterThanOrEqual(p!.min);
            expect(s.when.max).toBeLessThanOrEqual(p!.max);
          }
        }
      });
      it("une seule condition automatique par paramètre (sinon l'étape précédente se « défait »)", () => {
        const w = tp.steps.filter((s) => s.when).map((s) => s.when!.param);
        expect(new Set(w).size).toBe(w.length);
      });
      it("le réglage de référence valide toutes les conditions automatiques et reste sans mesure absurde", () => {
        const e = build(tp.equipment);
        for (const [k, v] of Object.entries(tp.solution)) {
          expect(spec!.params.some((p) => p.id === k), `solution ${k}`).toBe(true);
          e.setParam(k, v);
        }
        for (const s of tp.steps) if (s.when) {
          const v = e.getParam(s.when.param);
          expect(v, `étape « ${s.text} »`).toBeGreaterThanOrEqual(s.when.min - 1e-9);
          expect(v, `étape « ${s.text} »`).toBeLessThanOrEqual(s.when.max + 1e-9);
        }
        for (const m of e.readout()) expect(`${m.label} ${m.value}`).not.toMatch(bad);
      });
      it("aucune étape automatique n'est déjà validée au départ (sinon l'étudiant n'a rien à faire)", () => {
        const e = build(tp.equipment);
        for (const st of tp.steps) if (st.when) {
          const v = e.getParam(st.when.param);
          expect(v >= st.when.min - 1e-9 && v <= st.when.max + 1e-9, `« ${st.text} » est déjà vraie aux réglages par défaut`).toBe(false);
        }
      });
      it("corrigé calculé : valeurs finies, jamais de texte absurde", () => {
        const c = tp.corrige();
        expect(c.length).toBeGreaterThan(0);
        for (const a of c) expect(`${a.label} ${a.value}`).not.toMatch(bad);
      });
    });
  }
});

// Le corrigé n'est pas qu'un texte : on le confronte à ce que l'instrument affiche réellement.
describe("corrigé confronté à l'instrument", () => {
  const first = (e: ReturnType<typeof build>, re: RegExp): number => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return parseFloat(m!.value.replace(/\s/g, "").replace(",", "."));
  };
  const scope = (set: Record<string, number>) => {
    const e = build("oscilloscope");
    for (const [k, v] of Object.entries(set)) e.setParam(k, v);
    return e;
  };
  const ix = (arr: readonly number[], v: number) => arr.indexOf(v);
  const F = [100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5];
  const T = [1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2];

  it("osc-01 : 4 V crête à crête sur CH1, avec le réglage de référence", () => {
    const e = scope(TPS.find((t) => t.id === "osc-01-premier-signal")!.solution);
    expect(first(e, /CH1.*amplitude/)).toBeCloseTo(4, 0);
  });
  it("osc-04 : gain mesuré = gain théorique du passe-bas à 6 fréquences (écart < 8 %)", () => {
    const tau = 1e3 * 1e-7;
    for (const f of [100, 500, 1e3, 2e3, 5e3, 1e4]) {
      const per = 1 / f;
      const tdiv = T.find((t) => 12 * t >= 2 * per)!;
      const e = scope({ f: ix(F, f), tdiv: ix(T, tdiv), vdiv: 3 });
      const g = first(e, /CH2.*amplitude/) / first(e, /CH1.*amplitude/);
      const th = 1 / Math.sqrt(1 + (2 * Math.PI * f * tau) ** 2);
      expect(Math.abs(g - th) / th, `${f} Hz`).toBeLessThan(0.08);
    }
  });
  it("osc-06 : l'ondulation de CH2 vaut 4·tanh(T/4τ)", () => {
    const e = scope(TPS.find((t) => t.id === "osc-06-carre-triangle")!.solution);
    const th = 4 * Math.tanh(1e-4 / (4 * 1e-4));
    expect(Math.abs(first(e, /CH2.*amplitude/) - th) / th).toBeLessThan(0.1);
  });
  it("osc-07 : CH2 et CH4 restent lisibles à 20 kHz avec 0,1 V par division", () => {
    const e = scope(TPS.find((t) => t.id === "osc-07-pente")!.solution);
    expect(first(e, /CH2.*amplitude/)).toBeGreaterThan(0.1);
    expect(first(e, /CH4.*amplitude/)).toBeGreaterThan(0.01);
  });
  it("alim-01 : le point de fonctionnement du corrigé est celui de l'appareil", () => {
    const e = build("alimentation");
    for (const [k, v] of Object.entries(TPS.find((t) => t.id === "alim-01-limitation")!.solution)) e.setParam(k, v);
    expect(e.readout().some((r) => /courant limité/.test(r.value))).toBe(true);
    expect(first(e, /Tension de sortie/)).toBeCloseTo(5, 0);
  });
  it("mm-01 : l'appareil lit moins que la tension exacte à cause des 10 MΩ", () => {
    const e = build("multimetre");
    for (const [k, v] of Object.entries(TPS.find((t) => t.id === "mm-01-effet-de-charge")!.solution)) e.setParam(k, v);
    expect(first(e, /Affichage/)).toBeLessThan(4.9);
    expect(first(e, /Affichage/)).toBeGreaterThan(4.6);
  });
  it("gbf-01 : rapport réel/affiché = 2 à vide réglé 50 Ω", () => {
    const e = build("gbf");
    for (const [k, v] of Object.entries(TPS.find((t) => t.id === "gbf-01-charge-50")!.solution)) e.setParam(k, v);
    expect(first(e, /Rapport réel/)).toBeCloseTo(2, 2);
  });
  it("mm-02 : lecture du courant dans l'incertitude du corrigé (4,975 mA)", () => {
    const e = build("multimetre");
    for (const [k, v] of Object.entries(TPS.find((t) => t.id === "mm-02-courant-serie")!.solution)) e.setParam(k, v);
    const lu = first(e, /Affichage/); // en mA ou A selon le formatage
    const mA = lu < 0.5 ? lu * 1e3 : lu;
    expect(Math.abs(mA - 4.975)).toBeLessThan(0.2);
  });
  it("lcr-01 : le corrigé reproduit exactement l'affichage de l'appareil", () => {
    const tp = TPS.find((t) => t.id === "lcr-01-identifier")!;
    const e = build("rlc-metre");
    e.setParam("freq", 1);
    [0, 1, 2, 3].forEach((p, i) => {
      e.setParam("part", p);
      const shown = e.readout().map((r) => r.value).join(" ");
      expect(shown).toContain(tp.corrige()[i].value.split(" = ")[1]);
    });
  });

  const solve = (id: string) => {
    const tp = TPS.find((x) => x.id === id)!;
    const e = build(tp.equipment);
    for (const [k, v] of Object.entries(tp.solution)) e.setParam(k, v);
    return { e, tp, shown: e.readout().map((r) => r.value).join(" | "), rows: tp.corrige() };
  };
  it("pied-01 et micro-01 : la lecture corrigée du corrigé est celle de l'instrument", () => {
    for (const id of ["pied-01-lire-le-vernier", "micro-01-lire-le-tambour"]) {
      const { shown, rows } = solve(id);
      const lue = rows.find((r) => /corrigée/.test(r.label))!.value.split(" ")[0];
      expect(shown, id).toContain(lue);
    }
  });
  it("bal-02 : la lecture étalonnée du corrigé est celle de la balance", () => {
    const { shown } = solve("bal-02-etalonnage");
    expect(shown).toContain("100,01");
  });
  it("ph-02 et ph-03 : le pH du corrigé est celui de l'instrument", () => {
    for (const id of ["ph-02-intervalle", "ph-03-temperature"]) {
      const { shown, rows } = solve(id);
      const last = rows.filter((r) => /^pH /.test(r.value)).pop()!.value.split(" ")[1];
      expect(shown, id).toContain(last);
    }
  });
  it("cond-01 et cond-02 : la conductivité étalonnée du corrigé est celle de l'instrument", () => {
    expect(solve("cond-01-etalonner-la-cellule").shown).toContain("1,414");
    expect(solve("cond-02-temperature").shown).toContain("1,409");
  });
  it("thermo-01 : le thermocouple plongé dans le bain à 60 °C atteint 60 °C après 60 s du modèle", () => {
    const { e } = solve("thermo-01-temps-de-reponse");
    e.setParam("capt", 1);
    e.setParam("go", 0);
    e.setParam("go", 1);
    for (let i = 0; i < 150; i++) e.update?.(0.1);
    const lu = e.readout().find((r) => /Température indiquée/.test(r.label))!.value;
    expect(parseFloat(lu.replace(",", "."))).toBeGreaterThan(58.5);
    expect(parseFloat(lu.replace(",", "."))).toBeLessThan(61.5);
  });
  it("thermo-01 : avant d'être plongé, le capteur est dans l'air", () => {
    const e = build("thermometres");
    expect(e.readout()[0].value).toMatch(/air ambiant/);
  });
});

describe("optique : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  it("optb-01 : l'écran du corrigé donne une image nette à 30, 40 et 50 cm", () => {
    const rows = tpById("optb-01-conjugaison")!.corrige();
    [30, 40, 50].forEach((xl, i) => {
      const xe = parseFloat(/vers ([\d,]+) cm/.exec(rows[i].value)![1].replace(",", "."));
      const e = build("banc-optique");
      e.setParam("lens", 1);
      e.setParam("xl", xl);
      e.setParam("xe", xe);
      expect(val(e, /^Image$/)).toMatch(/^nette/);
    });
  });
  it("optb-03 : aux deux positions de Bessel, l'image est nette sur l'écran à 90 cm", () => {
    const rows = tpById("optb-03-bessel")!.corrige();
    for (const i of [0, 1]) {
      const xl = parseFloat(rows[i].value.replace(",", "."));
      const e = build("banc-optique");
      e.setParam("lens", 1);
      e.setParam("xe", 90);
      e.setParam("xl", xl);
      expect(val(e, /^Image$/)).toMatch(/^nette/);
    }
  });
  it("optb-02 : en autocollimation, l'image est nette au milieu de l'intervalle du corrigé", () => {
    const e = build("banc-optique");
    e.setParam("lens", 2);
    e.setParam("mode", 1);
    e.setParam("xl", 20.4);
    expect(val(e, /^Image$/)).toMatch(/^nette/);
    e.setParam("xl", 24);
    expect(val(e, /^Image$/)).toMatch(/^floue/);
  });
  it("gonio-01 : les lectures du corrigé sont celles de l'instrument (ordre 1)", () => {
    const e = build("goniometre");
    const droite = val(e, /ordre \+1/);
    const gauche = val(e, /ordre −1/);
    const c = tpById("gonio-01-pas-du-reseau")!.corrige()[0].value;
    expect(c).toContain(droite.split(" (")[0]);
    expect(c).toContain(gauche.split(" (")[0]);
  });
  it("mich-01 : le compteur vaut 2Δd/λ à 0,1 près", () => {
    const e = build("michelson");
    e.setParam("x", 100);
    const n = parseFloat(val(e, /^Compteur/).replace(",", "."));
    expect(Math.abs(n - (2 * 100000) / 632.8)).toBeLessThan(0.1);
  });
  it("mich-03 : le contraste est presque nul aux brouillages du corrigé", () => {
    const e = build("michelson");
    e.setParam("src", 2);
    e.setParam("x", 105);
    expect(parseInt(val(e, /^Contraste/), 10)).toBeLessThan(10);
  });
});

describe("analyse, fluides, thermique : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  it("spec-02 : l'absorbance de la solution mère à 525 nm avec blanc est celle du corrigé", () => {
    const e = build("spectrophotometre");
    e.setParam("zero", 1);
    e.setParam("lambda", 525);
    e.setParam("dil", 0);
    const a = val(e, /^Absorbance A/).split(" ")[0];
    expect(tpById("spec-02-loi-de-beer-lambert")!.corrige()[0].value).toContain(`A = ${a}`);
  });
  it("spec-01 : le maximum du bleu de méthylène est à 664 nm (±3) sur l'instrument", () => {
    const e = build("spectrophotometre");
    e.setParam("sol", 1);
    e.setParam("dil", 3);
    e.setParam("zero", 1);
    let best = 380, bv = -1;
    for (let l = 600; l <= 720; l++) {
      e.setParam("lambda", l);
      const a = parseFloat(val(e, /^Absorbance A/).split(" ")[0].replace(",", "."));
      if (a > bv) { bv = a; best = l; }
    }
    expect(Math.abs(best - 664)).toBeLessThanOrEqual(3);
  });
  it("spec-05 : la solution mère de bleu de méthylène déclenche l'alerte au-dessus de A = 2", () => {
    const e = build("spectrophotometre");
    e.setParam("sol", 1);
    e.setParam("dil", 0);
    e.setParam("zero", 1);
    e.setParam("lambda", 664);
    expect(e.readout().some((r) => r.warn && /au-dessus de 2/.test(r.value))).toBe(true);
  });
  it("visc-01 : la durée chronométrée est celle de la chute, à quelques dixièmes de seconde", () => {
    const e = build("viscosimetre");
    e.setParam("go", 1);
    for (let i = 0; i < 400; i++) e.update?.(0.1);
    const t = parseFloat(val(e, /^Dernier temps chronométré/).replace(",", "."));
    const attendu = parseFloat(/([\d,]+) s/.exec(tpById("visc-01-viscosite-glycerine")!.corrige()[0].value)![1].replace(",", "."));
    expect(Math.abs(t - attendu)).toBeLessThan(0.4);
  });
  it("calo-01 : le maximum lu sur l'instrument est celui du corrigé", () => {
    const e = build("calorimetre");
    e.setParam("ech", 0);
    e.setParam("Tech", 70);
    e.setParam("go", 1);
    let mx = 0;
    for (let i = 0; i < 200; i++) {
      e.update?.(0.5);
      mx = Math.max(mx, parseFloat(val(e, /^Température de l'eau/).replace(",", ".")));
    }
    const attendu = parseFloat(/([\d,]+) °C vers/.exec(tpById("calo-01-valeur-en-eau")!.corrige()[1].value)![1].replace(",", "."));
    expect(Math.abs(mx - attendu)).toBeLessThan(0.2);
  });
});

describe("mécanique : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  it("res-01 : la lecture de la règle à 120 g est celle du corrigé", () => {
    const e = build("ressort");
    e.setParam("ressort", 0);
    e.setParam("m", 120);
    const lu = val(e, /^Lecture de la règle/).split(" ")[0];
    expect(tpById("res-01-loi-de-hooke")!.corrige()[2].value).toContain(`lecture ${lu} cm`);
  });
  it("res-04 : les amplitudes du corrigé sont celles affichées", () => {
    const e = build("ressort");
    e.setParam("mode", 1);
    e.setParam("amort", 1);
    expect(val(e, /^Amplitude lue/)).toContain("après 5 oscillations : 0,2 cm");
    expect(tpById("res-04-amortissement")!.corrige()[1].value).toContain("4 ; 0,2");
  });
  it("chute-01 : la durée du premier lâcher est celle du corrigé", () => {
    const e = build("chute-libre");
    e.setParam("go", 1);
    for (let i = 0; i < 40; i++) e.update?.(0.05);
    const t = val(e, /^Dernier temps affiché/).split(" ")[0];
    expect(tpById("chute-01-valeur-de-g")!.corrige()[0].value).toContain(t);
  });
  it("tors-01 : dix oscillations ≈ 48,9 s sur l'instrument", () => {
    const e = build("pendule-torsion");
    e.setParam("go", 1);
    const t = parseFloat(val(e, /^Dernier temps de dix/).replace(",", "."));
    expect(Math.abs(t - 48.89)).toBeLessThan(0.5);
  });
});

describe("électricité et magnétisme : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  it("wheat-01 : à la solution du TP, le galvanomètre est à zéro", () => {
    const tp = tpById("wheat-01-mesure-de-rx")!;
    const e = build("pont-wheatstone");
    for (const [k, v] of Object.entries(tp.solution)) e.setParam(k, v);
    expect(val(e, /^Courant dans le galvanomètre/)).toMatch(/^0 µA/);
    expect(val(e, /^Équilibre/)).toMatch(/intervalle/);
  });
  it("wheat-03 : la résistance de cuivre dérive à 12 V sur l'instrument", () => {
    const e = build("pont-wheatstone");
    e.setParam("rx", 0);
    e.setParam("a", 4);
    e.setParam("f", 73);
    e.setParam("E", 12);
    expect(e.readout().some((r) => /Échauffement/.test(r.label) && r.warn)).toBe(true);
  });
  it("helm-01 : B à 0,4 A, zéro fait, est celui du corrigé", () => {
    const e = build("helmholtz");
    e.setParam("zero", 1);
    e.setParam("I", 0.4);
    const lu = val(e, /^Champ lu/).split(" ")[0];
    expect(tpById("helm-01-champ-au-centre")!.corrige()[0].value).toContain(lu.replace(/0+$/, "").replace(/,$/, ""));
  });
  it("helm-03 : angle de la boussole à 40 mA", () => {
    const e = build("helmholtz");
    e.setParam("mode", 1);
    e.setParam("I", 0.04);
    expect(val(e, /^Angle de la boussole/)).toContain("44°");
    expect(tpById("helm-03-champ-terrestre")!.corrige()[3].value).toContain("44°");
  });
  it("transfo-01 : U₂ à vide sous 100 V est celle du corrigé", () => {
    const e = build("transformateur");
    e.setParam("U1", 100);
    const sec = val(e, /^Secondaire/);
    const u2 = /U₂ = ([\d,]+) V/.exec(sec)![1];
    expect(tpById("transfo-01-rapport-de-transformation")!.corrige()[1].value).toContain(u2);
  });
  it("transfo-04 : la surcharge est signalée à 2,2 Ω", () => {
    const e = build("transformateur");
    e.setParam("U1", 230);
    e.setParam("charge", 7);
    expect(e.readout().some((r) => r.warn && /surcharge/.test(r.value))).toBe(true);
  });
});

describe("chimie avancée : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace("+", "").replace(",", "."));
  it("redox-01 : le potentiel lu à 5 mL est celui du corrigé", () => {
    const e = build("dosage-redox");
    e.setParam("V", 5);
    const mV = parseInt(val(e, /^Potentiel lu/), 10);
    expect(tpById("redox-01-courbe-et-equivalence")!.corrige()[5].value).toContain(`${mV} mV`);
  });
  it("redox-02 : à la demi-équivalence l'instrument donne 0,683 V contre l'ENH", () => {
    const e = build("dosage-redox");
    e.setParam("sol", 1);
    for (const [k, v] of Object.entries(tpById("redox-02-potentiels-formels")!.solution)) e.setParam(k, v);
    const mV = parseInt(val(e, /^Potentiel lu/), 10);
    expect(Math.abs((mV + 241) / 1000 - 0.68)).toBeLessThan(0.01);
    expect(tpById("redox-02-potentiels-formels")!.corrige()[1].value).toContain(`${mV} mV`);
  });
  it("redox-03 : sans agitation, la lecture à 3 mL est celle de l'instrument et le bruit est plus fort", () => {
    const e = build("dosage-redox");
    e.setParam("agit", 0);
    e.setParam("V", 3);
    const a = parseInt(val(e, /^Potentiel lu/), 10);
    e.setParam("agit", 1);
    const b = parseInt(val(e, /^Potentiel lu/), 10);
    expect(Math.abs(a - b)).toBeLessThan(40);
    const c = tpById("redox-03-agitation-et-points")!.corrige();
    expect(num(c[0].value)).toBeGreaterThan(num(c[1].value) * 2);
  });
  it("polar-01 : la rotation à 20 g/100 mL est celle du corrigé", () => {
    const e = build("polarimetre");
    e.setParam("zero", 1);
    e.setParam("c", 20);
    const a = num(val(e, /^Rotation lue/));
    const ligne = tpById("polar-01-loi-de-biot")!.corrige()[3].value;
    expect(Math.abs(num(ligne.replace(/^α = /, "")) - a)).toBeLessThan(0.006);
  });
  it("polar-03 : le relevé de l'instrument à 20 min est celui du corrigé", () => {
    const e = build("polarimetre");
    e.setParam("zero", 1);
    e.setParam("mode", 1);
    e.setParam("go", 1);
    for (let i = 0; i < 24; i++) e.update?.(1);
    const tab = val(e, /^Relevés toutes les cinq minutes/);
    const m = /20 : ([+−][\d,]+)/.exec(tab);
    expect(m).not.toBeNull();
    const corr = tpById("polar-03-inversion-cinetique")!.corrige()[1].value;
    const m2 = /20 : ([+−][\d,]+)/.exec(corr);
    expect(Math.abs(num(m![1]) - num(m2![1]))).toBeLessThan(0.006);
  });
  it("ccm-01 : la distance de la tache jaune est celle du corrigé", () => {
    const e = build("ccm");
    e.setParam("vol", 0);
    const v = val(e, /^Tache jaune$/);
    const d = /centre à ([\d,]+) cm/.exec(v)![1];
    expect(tpById("ccm-01-rapports-frontaux")!.corrige()[1].value).toContain(`d = ${String(num(d)).replace(".", ",")} cm`);
  });
});

describe("biologie : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace(",", "."));
  it("gel-01 : la distance de la bande inconnue est celle du corrigé", () => {
    const e = build("electrophorese");
    const d = /^([\d,]+) mm/.exec(val(e, /^Bande de l'échantillon/))![1];
    expect(tpById("gel-01-taille-par-echelle")!.corrige()[2].value).toContain(`distance ${d} mm`);
  });
  it("gel-03 : à 150 V pendant 90 min la bande de 250 pb est sortie du gel", () => {
    const e = build("electrophorese");
    e.setParam("U", 150);
    e.setParam("t", 90);
    expect(val(e, /^Échelle de taille/)).toContain("250 pb : sortie du gel");
    expect(tpById("gel-03-tension-et-duree")!.corrige()[3].value).toContain("250 pb");
  });
  it("bact-01 : la DO lue à 120 min et la culture à 300 min pure sont celles du corrigé", () => {
    const e = build("croissance-bacterienne");
    e.setParam("blanc", 1);
    e.setParam("t", 300);
    const lue = num(val(e, /^DO600 lue/).split(" ")[0]);
    const corr = num(tpById("bact-01-courbe-de-croissance")!.corrige()[1].value.split(" ")[0]);
    expect(Math.abs(lue - corr)).toBeLessThan(0.01);
  });
  it("bact-04 : le nombre de colonies à 150 min (10⁻⁶) est cohérent avec le dénombrement de l'instrument", () => {
    const e = build("croissance-bacterienne");
    e.setParam("blanc", 1);
    e.setParam("t", 180);
    e.setParam("dil", 6);
    const n = parseInt(val(e, /^Boîte étalée/), 10);
    expect(tpById("bact-04-do-et-ufc")!.corrige()[2].value).toContain(`${n} colonies`);
  });
  it("mic-01 : la lecture de la lame étalon à ×40 est celle du corrigé", () => {
    const e = build("microscope");
    e.setParam("obj", 2);
    e.setParam("mp", 44);
    const v = val(e, /^Lame étalon/);
    const div = /couvrent ([\d,]+) divisions/.exec(v)![1];
    expect(tpById("mic-01-etalonnage-du-reticule")!.corrige()[2].value).toContain(`couvrent ${div} divisions`);
  });
  it("mic-04 : l'image floue interdit la lecture, l'huile est exigée avec le ×100", () => {
    const e = build("microscope");
    e.setParam("obj", 3);
    e.setParam("mp", 57);
    expect(val(e, /^Image$/)).toContain("huile");
    e.setParam("huile", 1);
    expect(e.readout().some((r) => /^Lame étalon/.test(r.label))).toBe(true);
  });
});

describe("vague 9 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace(",", "."));
  const rowOf = (id: string, re: RegExp) => tpById(id)!.corrige().find((a) => re.test(a.label))!.value;
  it("file-01 : à λ = 80 sur 500 s, L mesuré est celui du corrigé", () => {
    const e = build("file-attente");
    e.setParam("lam", 80);
    e.setParam("T", 500);
    const L = num(val(e, /^Nombre moyen/));
    expect(Math.abs(L - num(rowOf("file-01-charge-et-delai", /^λ = 80/).split("L = ")[1]))).toBeLessThan(0.006);
  });
  it("file-02 : paquets servis et perdus du corrigé = ceux de l'instrument (tampon de 10, λ = 120)", () => {
    const e = build("file-attente");
    e.setParam("lam", 120);
    e.setParam("K", 1);
    e.setParam("T", 500);
    const [, , perdus, servis] = /(\d+) arrivés, (\d+) perdus, (\d+) servis/.exec(val(e, /^Paquets$/))!.map(Number);
    expect(rowOf("file-02-loi-de-little", /^Tampon de 10/)).toContain(`${servis} paquets servis et ${perdus} perdus`);
  });
  it("file-04 : la mesure à 20 s, graine 3, est la troisième valeur du corrigé", () => {
    const e = build("file-attente");
    e.setParam("lam", 80);
    e.setParam("T", 20);
    e.setParam("graine", 3);
    const L = num(val(e, /^Nombre moyen/).split(" ")[0]);
    const liste = rowOf("file-04-fluctuations-de-mesure", /^Durée 20 s$/).replace("L = ", "").split(" ; ").map(num);
    expect(Math.abs(L - liste[2])).toBeLessThan(0.006);
  });
  it("code-01 : à 6 dB sur 1 000 000 de bits, le nombre d'erreurs est celui du corrigé", () => {
    const e = build("codage-canal");
    e.setParam("vol", 3);
    e.setParam("eb", 6);
    const n = /^(\d+) erreurs/.exec(val(e, /^Erreurs sur les bits d'information/))![1];
    expect(rowOf("code-01-ber-sans-codage", /^Eb\/N0 = 6 dB/)).toContain(`${n} erreurs sur 1 000 000`);
  });
  it("code-04 : mot reçu et syndrome de l'instrument (erreur en position 5)", () => {
    const e = build("codage-canal");
    e.setParam("err", 5);
    const recu = /^(\d{7})/.exec(val(e, /^Mot reçu/))![1];
    expect(rowOf("code-04-syndrome-de-hamming", /^Une erreur en position 5/)).toContain(`mot reçu ${recu}, syndrome 5`);
    expect(val(e, /^Syndrome/)).toContain("position 5");
    expect(val(e, /^Quartet décodé/)).toContain("juste");
  });
  it("code-04 : deux erreurs donnent un quartet faux", () => {
    const e = build("codage-canal");
    e.setParam("err", 8);
    expect(val(e, /^Quartet décodé/)).toContain("FAUX");
  });
  it("tur-01 : l'entrée n°4 s'arrête après 16 pas sur 10000000", () => {
    const e = build("machine-turing");
    e.setParam("entree", 3);
    e.setParam("pas", 250);
    expect(val(e, /^Statut/)).toContain("après 16 pas");
    expect(val(e, /^Ruban$/)).toBe("10000000");
    expect(rowOf("tur-01-incrementer-binaire", /^Entrée n°4/)).toContain("arrêt après 16 pas ; ruban final 10000000");
  });
  it("tur-04 : le castor à 4 états écrit 13 uns en 107 pas", () => {
    const e = build("machine-turing");
    e.setParam("prog", 4);
    e.setParam("pas", 250);
    expect(val(e, /^Nombre de 1/)).toBe("13");
    expect(val(e, /^Statut/)).toContain("après 107 pas");
    expect(rowOf("tur-04-castors-affaires", /^Castor à 4 états/)).toContain("107 pas avec 13");
  });
  it("tur-02 : abab est rejetée par la machine, après 6 pas", () => {
    const e = build("machine-turing");
    e.setParam("prog", 1);
    e.setParam("entree", 1);
    e.setParam("pas", 250);
    expect(val(e, /^Statut/)).toContain("état REJ après 6 pas");
  });
});

describe("vague 10 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace(",", "."));
  const rowOf = (id: string, re: RegExp) => tpById(id)!.corrige().find((a) => re.test(a.label))!.value;
  it("paroi-01 : U et flux du corrigé = ceux de l'instrument", () => {
    const e = build("paroi-thermique");
    expect(rowOf("paroi-01-resistance-et-flux", /^Coefficient U/)).toContain(`= ${val(e, /^Coefficient de transmission/).split(" ")[0]} W`);
    expect(Math.abs(num(rowOf("paroi-01-resistance-et-flux", /^Flux pour 20/)) - num(val(e, /^Densité de flux/)))).toBeLessThan(0.06);
  });
  it("paroi-02 : avec l'épaisseur trouvée, U ≤ 0,30 ; avec un centimètre de moins, U > 0,30", () => {
    const e = build("paroi-thermique");
    e.setParam("iso", 1);
    const { solution } = tpById("paroi-02-epaisseur-isolant")!;
    e.setParam("eIso", solution.eIso);
    expect(num(val(e, /^Coefficient de transmission/))).toBeLessThanOrEqual(0.3);
    e.setParam("eIso", solution.eIso - 1);
    expect(num(val(e, /^Coefficient de transmission/))).toBeGreaterThan(0.3);
  });
  it("paroi-03 : le mur nu condense à 70 %, le mur isolé non ; même surface en ITI et en ITE", () => {
    const e = build("paroi-thermique");
    e.setParam("hr", 70);
    expect(e.readout().some((r) => r.label === "Condensation")).toBe(true);
    e.setParam("iso", 2); e.setParam("eIso", 8);
    const iti = val(e, /^Température de la surface intérieure/);
    expect(e.readout().some((r) => r.label === "Condensation")).toBe(false);
    e.setParam("pos", 1);
    expect(val(e, /^Température de la surface intérieure/)).toBe(iti);
    expect(rowOf("paroi-03-condensation-iti-ite", /^ITI/)).toContain(`surface ${iti.replace(" °C", "").replace(/(\d+,\d)\d$/, "$1")} °C`);
  });
  it("paroi-04 : flux du béton nu dans le corrigé = flux de l'instrument à 26 / 38 °C", () => {
    const e = build("paroi-thermique");
    e.setParam("Ti", 26); e.setParam("Te", 38);
    const flux = val(e, /^Densité de flux/);
    expect(flux).toContain("apports");
    const corrige = /flux ([\d,]+) W\/m²/.exec(rowOf("paroi-04-climat-chaud", /^Béton plein/))![1];
    expect(Math.abs(num(corrige) - num(flux))).toBeLessThan(0.06);
  });
  it("beton-01 : MRd et charge de rupture du corrigé = ceux de l'instrument", () => {
    const e = build("poutre-beton-arme");
    expect(rowOf("beton-01-moment-resistant", /^Moment résistant/)).toContain(val(e, /^Moment résistant/).replace(" kN·m", ""));
    e.setParam("q", tpById("beton-01-moment-resistant")!.solution.q);
    expect(val(e, /^État/)).toBe("rupture");
    e.setParam("q", 20);
    expect(val(e, /^État/)).not.toBe("rupture");
  });
  it("beton-02 : section sur-armée à partir du nombre de barres du corrigé", () => {
    const e = build("poutre-beton-arme");
    e.setParam("diam", 5);
    const n = tpById("beton-02-sous-et-sur-armee")!.solution.nb;
    e.setParam("nb", n);
    expect(e.readout().some((r) => r.label === "Section sur-armée")).toBe(true);
    e.setParam("nb", n - 1);
    expect(e.readout().some((r) => r.label === "Section sur-armée")).toBe(false);
  });
  it("beton-03 : le nombre minimal de barres tient pour q = 40 kN/m et une barre de moins rompt", () => {
    const e = build("poutre-beton-arme");
    const { nb } = tpById("beton-03-dimensionner-armatures")!.solution;
    e.setParam("q", 40); e.setParam("nb", nb);
    expect(val(e, /^État/)).not.toBe("rupture");
    e.setParam("nb", nb - 1);
    expect(val(e, /^État/)).toBe("rupture");
  });
  it("soleil-01 : hauteur du soleil à midi du corrigé = celle de l'instrument (jour 172)", () => {
    const e = build("ensoleillement");
    e.setParam("jour", 172);
    const corrige = /hauteur de l'instrument ([\d,]+)°/.exec(rowOf("soleil-01-hauteur-a-midi", /^Jour 172/))![1];
    expect(Math.abs(num(corrige) - num(val(e, /^Hauteur du soleil à midi/)))).toBeLessThan(0.06);
  });
  it("soleil-02 : le premier jour de zénith donne plus de 89,5° à midi à Dakar", () => {
    const e = build("ensoleillement");
    e.setParam("jour", tpById("soleil-02-passage-au-zenith")!.solution.jour);
    e.setParam("heure", 12);
    expect(num(val(e, /^Hauteur du soleil à midi/))).toBeGreaterThan(89.5);
  });
  it("soleil-03 : énergie journalière de la façade nord en juin = celle du corrigé", () => {
    const e = build("ensoleillement");
    e.setParam("jour", 172); e.setParam("orient", 0);
    const kwh = /([\d,]+) kWh\/m²/.exec(val(e, /^Énergie reçue dans la journée/))![1];
    expect(rowOf("soleil-03-orientation-des-facades", /^21 juin, façade nord/)).toContain(kwh);
  });
  it("soleil-04 : au débord du corrigé, la fenêtre est ombrée à 100 % ; 0,1 m de moins, non", () => {
    const e = build("ensoleillement");
    const sol = tpById("soleil-04-profondeur-du-debord")!.solution;
    for (const [k, v] of Object.entries(sol)) e.setParam(k, v);
    expect(val(e, /^Fenêtre ombrée/)).toMatch(/^100 %/);
    e.setParam("debord", sol.debord - 0.1);
    expect(val(e, /^Fenêtre ombrée/)).not.toMatch(/^100 %/);
  });
});

describe("vague 11 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace(",", "."));
  const rowOf = (id: string, re: RegExp) => tpById(id)!.corrige().find((a) => re.test(a.label))!.value;
  it("strat-01 : terminus post quem de l'US 2 de la villa = celui de l'instrument", () => {
    const e = build("stratigraphie");
    e.setParam("z", 30);
    expect(val(e, /^Terminus post quem/)).toContain("330 ap. J.-C.");
    expect(rowOf("strat-01-superposition", /^US 2/)).toContain("terminus post quem 330 ap. J.-C.");
  });
  it("strat-02 : la fosse du tertre est lue dans la coupe aux positions du corrigé", () => {
    const e = build("stratigraphie");
    e.setParam("site", 1); e.setParam("x", 140); e.setParam("z", 60);
    expect(val(e, /^Unité lue/)).toContain("F1");
    expect(val(e, /^Terminus post quem/)).toContain("1226");
    e.setParam("x", 50);
    expect(val(e, /^Unité lue/)).toContain("US 3");
    expect(rowOf("strat-02-fosse", /^Couches recoupées/)).toContain("US 2, US 3, US 4");
  });
  it("strat-04 : l'instrument signale le verre moderne de l'US 4 et le résiduel de l'US 3", () => {
    const e = build("stratigraphie");
    e.setParam("site", 2); e.setParam("z", 110);
    expect(val(e, /^Contradiction/)).toContain("verre moderne");
    e.setParam("z", 80);
    expect(val(e, /^Objets plus anciens/)).toContain("tesson néolithique");
    expect(rowOf("strat-04-objets-intrusifs", /^Objet intrusif/)).toContain("verre moderne");
  });
  it("strat-03 : rang d'une unité de l'instrument = rang du corrigé", () => {
    const e = build("stratigraphie");
    e.setParam("site", 2); e.setParam("x", 160); e.setParam("z", 100);
    expect(val(e, /^Unité lue/)).toContain("F2");
    expect(val(e, /^Rang/)).toContain(rowOf("strat-03-matrice-de-harris", /^F2$/).split(" (")[0].replace("rang ", ""));
  });
  it("phot-01 : à la hauteur du corrigé le GSD est de 1 cm au plus et l'intervalle est trop court à 80 %", () => {
    const e = build("photogrammetrie");
    const { H } = tpById("phot-01-pixel-au-sol")!.solution;
    e.setParam("H", H);
    expect(num(val(e, /^Taille du pixel/))).toBeLessThanOrEqual(1);
    expect(e.readout().some((r) => r.label === "Intervalle trop court")).toBe(true);
    e.setParam("ovL", 70);
    expect(e.readout().some((r) => r.label === "Intervalle trop court")).toBe(false);
    e.setParam("H", H + 5);
    expect(num(val(e, /^Taille du pixel/))).toBeGreaterThan(1);
  });
  it("phot-02 : à 60 m σZ du corrigé = celle de l'instrument à 80 % de recouvrement", () => {
    const e = build("photogrammetrie");
    const corrige = /σZ = ([\d,]+) cm/.exec(rowOf("phot-02-recouvrement-et-precision", /^Recouvrement 80/))![1];
    expect(Math.abs(num(corrige) - num(val(e, /^Précision en altitude/)))).toBeLessThan(0.006);
  });
  it("phot-03 : à la hauteur du corrigé le GSD ≤ 2 cm, 5 m plus haut non ; aucune alerte", () => {
    const e = build("photogrammetrie");
    const sol = tpById("phot-03-plan-de-vol")!.solution;
    for (const [k, v] of Object.entries(sol)) e.setParam(k, v);
    expect(num(val(e, /^Taille du pixel/))).toBeLessThanOrEqual(2);
    expect(e.readout().some((r) => r.warn)).toBe(false);
    e.setParam("H", sol.H + 5);
    expect(num(val(e, /^Taille du pixel/))).toBeGreaterThan(2);
  });
  it("phot-04 : erreur de la graine 3 du corrigé = celle de l'instrument", () => {
    const e = build("photogrammetrie");
    e.setParam("sigma", 1.5); e.setParam("graine", 3);
    const mine = num(val(e, /^Erreur sur 100 points/));
    const liste = rowOf("phot-04-erreur-et-points-de-controle", /^Erreurs observées/).split(" ; ").map(num);
    expect(Math.abs(liste[2] - mine)).toBeLessThan(0.006);
  });
  it("pot-01 : diamètre estimé du corrigé = celui de l'instrument", () => {
    const e = build("tesson-poterie");
    e.setParam("frac", 30); e.setParam("sigma", 0.5);
    const D = num(val(e, /^Diamètre estimé/).split(" ")[0]);
    expect(rowOf("pot-01-diametre-du-bord", /^Calcul à la main/)).toContain(`= ${String(D).replace(".", ",")} cm`);
  });
  it("pot-02 : l'incertitude à 5 % du bord est énorme (plus de 50 % du diamètre) et sous 5 % à 30 %", () => {
    const e = build("tesson-poterie");
    e.setParam("frac", 5);
    const u = num(/± ([\d,]+)/.exec(val(e, /^Diamètre estimé/))![1]);
    expect(u / 20).toBeGreaterThan(0.5);
    e.setParam("frac", 30);
    expect(num(/± ([\d,]+)/.exec(val(e, /^Diamètre estimé/))![1]) / 20).toBeLessThan(0.05);
  });
  it("pot-03 : 16 mesures divisent l'incertitude par 4", () => {
    const e = build("tesson-poterie");
    const u1 = num(/± ([\d,]+)/.exec(val(e, /^Diamètre estimé/))![1]);
    e.setParam("n", 16);
    const u16 = num(/± ([\d,]+)/.exec(val(e, /^Diamètre estimé/))![1]);
    expect(u1 / u16).toBeGreaterThan(3.8);
    expect(u1 / u16).toBeLessThan(4.2);
  });
  it("pot-04 : capacité vraie de la cruche du corrigé = celle de l'instrument", () => {
    const e = build("tesson-poterie");
    const sol = tpById("pot-04-capacite-du-vase")!.solution;
    for (const [k, v] of Object.entries(sol)) e.setParam(k, v);
    const vraie = /vraie : ([\d,]+) L/.exec(val(e, /^Capacité estimée/))![1];
    expect(rowOf("pot-04-capacite-du-vase", /^Cruche reconstituée/)).toContain(`vraie : ${vraie} L`);
  });
});

describe("vague 12 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const num = (s: string) => parseFloat(s.replace("−", "-").replace(",", "."));
  const rowOf = (id: string, re: RegExp) => tpById(id)!.corrige().find((a) => re.test(a.label))!.value;
  it("rentrée : par défaut la décélération est sous 10 g (pas d'alerte au démarrage)", () => {
    const e = build("rentree-atmospherique");
    expect(e.readout().some((r) => r.warn)).toBe(false);
  });
  it("rent-01 : g maximal à 20° du corrigé = celui de l'instrument", () => {
    const e = build("rentree-atmospherique");
    e.setParam("gamma", 20);
    const g = num(val(e, /^Décélération maximale/));
    expect(rowOf("rent-01-angle-d-entree", /^γ = 20°/)).toContain(`${String(Math.round(g * 10) / 10).replace(".", ",")} g à`);
  });
  it("rent-02 : la décélération maximale ne dépend pas de β, l'altitude du maximum baisse", () => {
    const e = build("rentree-atmospherique");
    e.setParam("gamma", 20);
    e.setParam("beta", 100);
    const g1 = num(val(e, /^Décélération maximale/)), h1 = num(/à ([\d,]+) km/.exec(val(e, /^Décélération maximale/))![1]);
    e.setParam("beta", 3000);
    const g2 = num(val(e, /^Décélération maximale/)), h2 = num(/à ([\d,]+) km/.exec(val(e, /^Décélération maximale/))![1]);
    expect(Math.abs(g1 / g2 - 1)).toBeLessThan(0.02);
    expect(h2).toBeLessThan(h1 - 15);
  });
  it("rent-03 : à l'angle limite la capsule reste dans l'atmosphère, un degré plus rasant elle ricoche", () => {
    const e = build("rentree-atmospherique");
    const sol = tpById("rent-03-retour-lunaire")!.solution;
    e.setParam("v", sol.v); e.setParam("beta", 400); e.setParam("gamma", sol.gamma);
    expect(val(e, /^Fin de la rentrée/)).toContain("arrivée");
    e.setParam("gamma", sol.gamma - 1);
    expect(val(e, /^Fin de la rentrée/)).toContain("ricochet");
  });
  it("rent-04 : flux × √Rn constant dans l'instrument", () => {
    const e = build("rentree-atmospherique");
    e.setParam("gamma", 10);
    const q = (rn: number) => { e.setParam("rn", rn); return num(val(e, /^Flux de chaleur maximal/).split(" ")[0]) * Math.sqrt(rn); };
    expect(Math.abs(q(0.3) / q(2) - 1)).toBeLessThan(0.01);
  });
  it("couv-01 : empreinte du géostationnaire à 0° dans l'instrument = corrigé", () => {
    const e = build("couverture-satellite");
    e.setParam("orb", 3); e.setParam("eps", 0);
    expect(val(e, /^Empreinte/)).toContain("81,3°");
    expect(rowOf("couv-01-empreinte", /^h = 35786 km, ε = 0°/)).toContain("81,3°");
  });
  it("couv-02 : nombre de passages sur 24 h du corrigé = celui de l'instrument (ε = 5°)", () => {
    const e = build("couverture-satellite");
    e.setParam("eps", 5);
    const n = /^(\d+) en/.exec(val(e, /^Passages au-dessus/))![1];
    expect(rowOf("couv-02-basse-orbite", /^Basse orbite de 550 km.*ε = 5°/)).toContain(`${n} passages`);
  });
  it("couv-03 : le géostationnaire est visible de Tromsø à 10°, plus à 15° ; jamais de Quito", () => {
    const e = build("couverture-satellite");
    e.setParam("orb", 3); e.setParam("ville", 3);
    expect(e.readout().some((r) => r.label === "Jamais visible")).toBe(false);
    e.setParam("eps", 15);
    expect(e.readout().some((r) => r.label === "Jamais visible")).toBe(true);
    e.setParam("eps", 10); e.setParam("ville", 2);
    expect(e.readout().some((r) => r.label === "Jamais visible")).toBe(true);
  });
  it("couv-04 : fraction de temps visible de Tromsø par Molniya du corrigé = celle de l'instrument", () => {
    const e = build("couverture-satellite");
    e.setParam("orb", 4); e.setParam("ville", 3);
    const v = Math.round(num(/visible ([\d,]+) %/.exec(val(e, /^Passages au-dessus/))![1]));
    expect(rowOf("couv-04-molniya", /^Tromsø/)).toContain(`visible ${v} % du temps`);
  });
  it("const-01 : à la taille du corrigé la couverture passe 90 %, une taille plus bas non", () => {
    const e = build("constellation-walker");
    const n = tpById("const-01-combien-de-satellites")!.solution.P;
    e.setParam("P", n); e.setParam("S", n);
    expect(num(val(e, /^Couverture par au moins 1/))).toBeGreaterThanOrEqual(90);
    e.setParam("P", n - 1); e.setParam("S", n - 1);
    expect(num(val(e, /^Couverture par au moins 1/))).toBeLessThan(90);
  });
  it("const-02 : couverture à 600 km du corrigé = celle de l'instrument", () => {
    const e = build("constellation-walker");
    e.setParam("h", 600);
    const c = num(val(e, /^Couverture par au moins 1/));
    expect(rowOf("const-02-altitude", /^600 km/)).toContain(`couverture ${String(Math.round(c * 10) / 10).replace(".", ",")} %`);
  });
  it("const-03 : à 55° le pôle n'est pas couvert, à 90° il l'est", () => {
    const a = build("constellation-walker");
    expect(rowOf("const-03-inclinaison", /^55°/)).toContain("87,5° : 0 %");
    a.setParam("inc", 90);
    expect(rowOf("const-03-inclinaison", /^90°/)).toContain("87,5° : 100 %");
  });
  it("const-04 : couverture par au moins 4 pour 12×12 à 5° du corrigé = celle de l'instrument", () => {
    const e = build("constellation-walker");
    e.setParam("P", 12); e.setParam("S", 12); e.setParam("eps", 5);
    const c4 = num(val(e, /^Couverture par au moins 4/));
    expect(rowOf("const-04-positionnement", /^12×12, ε = 5°/)).toContain(`au moins 4 : ${String(Math.round(c4 * 10) / 10).replace(".", ",")} %`);
  });
});

describe("vague 13 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const rowOf = (id: string, re: RegExp) => tpById(id)!.corrige().find((a) => re.test(a.label))!.value;
  const set = (e: ReturnType<typeof build>, o: Record<string, number>) => Object.entries(o).forEach(([k, v]) => e.setParam(k, v));
  it("bras6-01 : position de l'outil du corrigé = celle de l'instrument", () => {
    const e = build("bras-6-axes");
    set(e, tpById("bras6-01-cinematique-directe")!.solution);
    expect(val(e, /^Position de l'outil/)).toBe(rowOf("bras6-01-cinematique-directe", /^Position de l'outil/).split(" :")[0]);
    expect(val(e, /^Centre du poignet/)).toContain(rowOf("bras6-01-cinematique-directe", /^Centre du poignet/));
  });
  it("bras6-02 : déterminant et axe x du corrigé = ceux de l'instrument", () => {
    const e = build("bras-6-axes");
    e.setParam("q5", 15);
    expect(val(e, /^Déterminant/)).toContain(rowOf("bras6-02-singularite-de-poignet", /^q5 = 15°/).split(",")[0].replace("déterminant ", ""));
    set(e, tpById("bras6-02-singularite-de-poignet")!.solution);
    expect(val(e, /^Déterminant/)).toContain("0,00");
    expect(val(e, /^Axe x de l'outil/)).toBe(rowOf("bras6-02-singularite-de-poignet", /^Axe x de l'outil pour q4 = 30°, q6 = −30°/).split(" :")[0]);
    e.setParam("q6", 30);
    expect(val(e, /^Axe x de l'outil/)).toBe(rowOf("bras6-02-singularite-de-poignet", /^Axe x de l'outil pour q4 = 30°, q6 = \+30°/).split(" :")[0]);
  });
  it("bras6-03 : distance poignet–épaule du corrigé = celle de l'instrument (q3 = 30° et 0°)", () => {
    const e = build("bras-6-axes");
    e.setParam("q2", 90);
    for (const q3 of [30, 0]) {
      e.setParam("q3", q3);
      const d = /à ([\d,]+) m de l'épaule/.exec(val(e, /^Centre du poignet/))![1];
      expect(rowOf("bras6-03-bras-tendu", new RegExp(`^q3 = ${q3}°`))).toContain(`distance poignet–épaule ${d} m`);
    }
    expect(val(e, /^Singularité de coude/)).toContain("0,000");
  });
  it("bras6-04 : ρ et position du poignet du corrigé = celles de l'instrument", () => {
    const e = build("bras-6-axes");
    set(e, { q1: 0, q2: 40, q3: -85 });
    const rho = /ρ = ([-\d,]+) m/.exec(val(e, /^Singularité d'épaule/))![1];
    const mm = parseFloat(/= ([-\d,]+) mm/.exec(rowOf("bras6-04-singularite-d-epaule", /^Distance du poignet/))![1].replace(",", "."));
    expect(Math.abs(mm - parseFloat(rho.replace(",", ".")) * 1000)).toBeLessThan(0.5);
    expect(val(e, /^Centre du poignet/)).toContain(rowOf("bras6-04-singularite-d-epaule", /^Centre du poignet, base à 0°/));
    e.setParam("q1", 170);
    expect(val(e, /^Centre du poignet/)).toContain(rowOf("bras6-04-singularite-d-epaule", /^Centre du poignet, base à 170°/));
  });
  it("ik6-01 : par défaut quatre solutions valides sur huit ; chaque configuration du corrigé est celle de l'instrument", () => {
    const e = build("bras-6-axes-inverse");
    expect(val(e, /^Solutions mathématiques/)).toBe("8 ; valides (dans les butées) : 4");
    expect(rowOf("ik6-01-huit-solutions", /^Nombre/)).toContain("8 solutions mathématiques ; 4 valides");
    for (let i = 0; i < 8; i++) {
      const r = e.readout().find((x) => x.label.startsWith(`Configuration ${i + 1} :`))!;
      expect(rowOf("ik6-01-huit-solutions", new RegExp(`^Configuration ${i + 1} :`))).toBe(r.value);
    }
  });
  it("ik6-02 : nombre de solutions et distance du corrigé = ceux de l'instrument", () => {
    const e = build("bras-6-axes-inverse");
    set(e, tpById("ik6-02-limite-de-portee")!.solution);
    expect(val(e, /^Solutions/)).toContain("5,0 cm trop loin");
    expect(rowOf("ik6-02-limite-de-portee", /^x = 1,00/)).toContain("5,0 cm trop loin");
    e.setParam("x", 0.9);
    expect(val(e, /^Solutions mathématiques/)).toContain("8");
    expect(rowOf("ik6-02-limite-de-portee", /^x = 0,90/)).toContain("8 solutions");
    e.setParam("x", 0.95);
    expect(val(e, /^Centre du poignet/)).toContain("0,850 m");
    expect(rowOf("ik6-02-limite-de-portee", /^x = 0,95/)).toContain("0,850 m");
    e.setParam("x", 1);
    expect(e.readout().some((r) => r.label === "Solutions" && r.warn)).toBe(true);
  });
  it("ik6-02 : sur l'axe, z = 0,45 est inatteignable et z = 0,55 ne l'est pas", () => {
    const e = build("bras-6-axes-inverse");
    set(e, { x: 0, y: 0, el: 90, az: 0, z: 0.45 });
    expect(e.readout().some((r) => r.label === "Solutions" && r.warn)).toBe(true);
    e.setParam("z", 0.55);
    expect(val(e, /^Solutions mathématiques/)).toContain("8");
  });
  it("ik6-03 : configuration 2 de l'instrument = celle du corrigé", () => {
    const e = build("bras-6-axes-inverse");
    const r = e.readout().find((x) => x.label.startsWith("Configuration 2 :"))!.value.split(" —")[0];
    expect(rowOf("ik6-03-poignet-retourne", /^Configuration 2/)).toBe(r);
    set(e, tpById("ik6-03-poignet-retourne")!.solution);
    expect(val(e, /^Contrôle par la cinématique directe/)).toContain("configuration 2");
  });
  it("ik6-04 : sur l'axe, les configurations 1 et 5 sont identiques", () => {
    const e = build("bras-6-axes-inverse");
    set(e, tpById("ik6-04-cible-sur-l-axe")!.solution);
    const c = (i: number) => e.readout().find((x) => x.label.startsWith(`Configuration ${i} :`))!.value;
    expect(c(1)).toBe(c(5));
    expect(rowOf("ik6-04-cible-sur-l-axe", /^Solutions distinctes/)).toContain("4 seulement");
  });
  it("lid-01 : comptes de rayons sur les poteaux du corrigé = ceux de l'instrument (1° et 5°)", () => {
    const e = build("lidar-2d");
    e.setParam("carte", 2);
    const n = (i: number) => /^(\d+) rayon/.exec(val(e, new RegExp(`^Poteau ${i} `)))![1];
    expect(rowOf("lid-01-resolution-angulaire", /^Résolution 1,0°/)).toContain(`poteaux 1 à 4 : ${[1, 2, 3, 4].map(n).join(", ")} ;`);
    e.setParam("res", 5);
    expect(rowOf("lid-01-resolution-angulaire", /^Résolution 5,0°/)).toContain(`poteaux 1 à 4 : ${[1, 2, 3, 4].map(n).join(", ")} ;`);
    expect(e.readout().some((r) => r.label === "Poteau manqué")).toBe(true);
  });
  it("lid-02 : écart-type du bruit du corrigé = celui de l'instrument (5 cm)", () => {
    const e = build("lidar-2d");
    e.setParam("sigma", 5);
    const sd = /écart-type ([\d,]+) cm/.exec(val(e, /^Bruit mesuré/))![1];
    const mur = val(e, /^Mur le plus net/);
    const row = rowOf("lid-02-bruit-de-mesure", /^Bruit 5,0 cm/);
    expect(row).toContain(`écart-type mesuré ${sd} cm`);
    expect(row).toContain(/([\d,]+) cm sur (\d+) points/.exec(mur)![0]);
  });
  it("lid-03 : nombre d'échos du corrigé = celui de l'instrument (5 m)", () => {
    const e = build("lidar-2d");
    e.setParam("portee", 5);
    const n = /^(\d+) sur 360/.exec(val(e, /^Échos reçus/))![1];
    expect(rowOf("lid-03-portee-maximale", /^Portée 5 m/)).toContain(`${n} échos sur 360`);
  });
  it("lid-04 : déplacement estimé du corrigé = celui de l'instrument ; le couloir donne une erreur", () => {
    const e = build("lidar-2d");
    e.setParam("dep", 1);
    expect(val(e, /^Recalage ICP/)).toContain(/tx = [-\d,]+ cm/.exec(rowOf("lid-04-recalage-et-couloir", /^Salle avec une table, déplacement 1,0/))![0]);
    e.setParam("carte", 1);
    expect(val(e, /^Recalage ICP/)).toContain(/tx = [-\d,]+ cm/.exec(rowOf("lid-04-recalage-et-couloir", /^Couloir de 40 m, déplacement 1,0/))![0]);
    expect(e.readout().some((r) => r.label.startsWith("Couloir : position non observable"))).toBe(true);
  });
  it("lidar : le bruit est déterministe pour un même tirage", () => {
    const a = build("lidar-2d"), b = build("lidar-2d");
    expect(val(a, /^Bruit mesuré/)).toBe(val(b, /^Bruit mesuré/));
  });
});

describe("vague 14 : le corrigé est celui de l'instrument", () => {
  const val = (e: ReturnType<typeof build>, re: RegExp) => {
    const m = e.readout().find((r) => re.test(r.label));
    expect(m, String(re)).toBeDefined();
    return m!.value;
  };
  const rowOf = (id: string, re: RegExp) => {
    const a = tpById(id)!.corrige().find((x) => re.test(x.label));
    expect(a, `${id} ${re}`).toBeDefined();
    return a!.value;
  };
  const set = (e: ReturnType<typeof build>, o: Record<string, number>) => Object.entries(o).forEach(([k, v]) => e.setParam(k, v));
  const num = (re: RegExp, s: string) => parseFloat(re.exec(s)![1].replace(",", "."));
  const has = (e: ReturnType<typeof build>, re: RegExp) => e.readout().some((r) => re.test(r.label));

  it("kir-01 : V_A, courants et mailles du corrigé = ceux de l'instrument", () => {
    const e = build("circuit-kirchhoff");
    expect(val(e, /^Potentiel du nœud A/)).toContain(rowOf("kir-01-noeuds-et-mailles", /^Potentiel du nœud A/));
    const row = rowOf("kir-01-noeuds-et-mailles", /^Courants/);
    for (const k of [1, 2, 3]) expect(num(new RegExp(`I${k} = ([-\\d,]+) mA`), row)).toBeCloseTo(num(/([-\d,]+) mA/, val(e, new RegExp(`^Courant I${k}`))), 1);
    set(e, tpById("kir-01-noeuds-et-mailles")!.solution);
    expect(num(/([-\d,]+) mA/, val(e, /^Courant I2/))).toBeLessThan(0);
    expect(rowOf("kir-01-noeuds-et-mailles", /^Avec E2 = 0 V/)).toContain(`V_A = ${/V_A = ([\d,]+) V/.exec(val(e, /^Potentiel du nœud A/))![1]} V`);
  });
  it("kir-02 : I3 de E1 seule et de E2 seule = celui de l'instrument", () => {
    const e = build("circuit-kirchhoff");
    e.setParam("mode", 1);
    expect(num(/I3 = ([-\d,]+) mA/, rowOf("kir-02-superposition", /^E1 seule/))).toBeCloseTo(num(/([-\d,]+) mA/, val(e, /^Courant I3/)), 1);
    e.setParam("mode", 2);
    expect(num(/I3 = ([-\d,]+) mA/, rowOf("kir-02-superposition", /^E2 seule/))).toBeCloseTo(num(/([-\d,]+) mA/, val(e, /^Courant I3/)), 1);
    e.setParam("mode", 0);
    expect(num(/I3 = ([-\d,]+) mA/, rowOf("kir-02-superposition", /^Somme des deux/))).toBeCloseTo(num(/([-\d,]+) mA/, val(e, /^Courant I3/)), 1);
  });
  it("kir-03 : Thévenin et puissance maximale du corrigé = ceux de l'instrument", () => {
    const e = build("circuit-kirchhoff");
    set(e, tpById("kir-03-thevenin-puissance-maximale")!.solution);
    const th = val(e, /^Dipôle de Thévenin/);
    expect(th).toContain(`E_th = ${/= ([\d,]+) V ; R_th/.exec(rowOf("kir-03-thevenin-puissance-maximale", /^Dipôle de Thévenin/))![1]} V`);
    expect(num(/R_th = ([\d,]+) Ω/, th)).toBeCloseTo(68.75, 2);
    const pr3 = num(/R3 : ([\d,]+) mW/, val(e, /^Puissance dissipée/));
    expect(num(/R3 = 70 Ω : ([\d,]+) mW/, rowOf("kir-03-thevenin-puissance-maximale", /^Puissance dans R3$/))).toBeCloseTo(pr3, 0);
    expect(has(e, /^R3 en surchauffe/)).toBe(true);
    // 70 Ω est la valeur du pas la plus proche de R_th : sa puissance bat celle de 60 et de 80 Ω
    const p = (r: number) => { e.setParam("R3", r); return num(/R3 : ([\d,]+) mW/, val(e, /^Puissance dissipée/)); };
    expect(p(70)).toBeGreaterThan(p(60));
    expect(p(70)).toBeGreaterThan(p(80));
  });
  it("kir-04 : la plus grande tension sans surchauffe du corrigé est vérifiée sur l'instrument", () => {
    const e = build("circuit-kirchhoff");
    const best = parseInt(/^(\d+) V/.exec(rowOf("kir-04-bilan-puissance-surchauffe", /^Plus grand E1/))![1], 10);
    expect(best).toBe(13);
    e.setParam("E1", best);
    expect(has(e, /en surchauffe/)).toBe(false);
    e.setParam("E1", best + 1);
    expect(has(e, /en surchauffe/)).toBe(true);
    e.setParam("E1", 12);
    expect(has(e, /^Source qui reçoit de l'énergie/)).toBe(true);
    expect(val(e, /^Bilan d'énergie/)).toContain("0,000 µW");
  });
  it("chp-01 : E des trois points du corrigé = celui de l'instrument", () => {
    const e = build("champ-electrique");
    set(e, tpById("chp-01-charge-ponctuelle")!.solution);
    for (const px of [5, 10, 15]) {
      e.setParam("px", px);
      const E = /E = ([\d,]+) V\/m/.exec(val(e, /^Champ à la sonde/))![1];
      expect(rowOf("chp-01-charge-ponctuelle", new RegExp(`^r = ${px + 5} cm`))).toContain(`E = ${E} V/m`);
    }
  });
  it("chp-02 : point neutre et champ nul du corrigé = ceux de l'instrument", () => {
    const e = build("champ-electrique");
    set(e, { q1: 4, q2: 4, px: 0, py: 0 });
    expect(val(e, /^Champ à la sonde/)).toContain("E = 0,0 V/m");
    expect(rowOf("chp-02-superposition-point-neutre", /^Charges égales/)).toContain("E = 0,0 V/m");
    set(e, tpById("chp-02-superposition-point-neutre")!.solution);
    expect(val(e, /^Point où le champ/)).toContain("x = 1,00 cm");
    expect(rowOf("chp-02-superposition-point-neutre", /^Point neutre/)).toContain("x = 1,00 cm");
    expect(num(/E = ([\d,]+) V\/m/, val(e, /^Champ à la sonde/))).toBeLessThan(0.01);
  });
  it("chp-03 : approximation dipolaire du corrigé = celle de l'instrument (8 cm, 16 cm)", () => {
    const e = build("champ-electrique");
    set(e, tpById("chp-03-dipole")!.solution);
    for (const px of [8, 16]) {
      e.setParam("px", px);
      const row = rowOf("chp-03-dipole", new RegExp(`^Sur l'axe, r = ${px} cm`));
      const ap = /2kp\/r³ = ([\d,]+) V\/m/.exec(row)![1];
      expect(val(e, /^Dipôle : approximation/)).toContain(`= ${ap} V/m à r = ${px},0 cm`);
      expect(row).toContain(`E = ${/E ≈ .* \(valeur exacte ([\d,]+) V\/m/.exec(val(e, /^Dipôle : approximation/))![1]} V/m`);
    }
    expect(val(e, /^Dipôle : moment dipolaire/)).toContain(rowOf("chp-03-dipole", /^Moment dipolaire/).replace("p = |q|·d = ", "").replace(" nC·m", ""));
  });
  it("chp-04 : potentiel du corrigé = celui de l'instrument ; V = 0 sur la médiatrice", () => {
    const e = build("champ-electrique");
    set(e, tpById("chp-04-potentiel-equipotentielles")!.solution);
    e.setParam("py", 4);
    expect(val(e, /^Potentiel à la sonde/)).toMatch(/^V = 0,00 V/);
    expect(rowOf("chp-04-potentiel-equipotentielles", /^Sur la médiatrice/)).toContain("V = 0,00 V");
    e.setParam("px", 6);
    const V = /V = ([-\d,]+) V/.exec(val(e, /^Potentiel à la sonde/))![1];
    expect(rowOf("chp-04-potentiel-equipotentielles", /^Au point \(6 ; 4\)/)).toContain(`V = ${V} V`);
    expect(val(e, /^Flux total/)).toContain("= 0,0 V·m");
  });
  it("eq-01 : quantités, K et τ du corrigé = ceux de l'instrument", () => {
    const e = build("equilibre-chimique");
    expect(num(/éthanoïque ([\d,]+) mol/, val(e, /^État d'équilibre/))).toBeCloseTo(num(/acide ([\d,]+) mol/, rowOf("eq-01-constante-esterification", /^1 mol/)), 3);
    expect(val(e, /^Taux d'avancement/)).toContain("66,67 %");
    expect(rowOf("eq-01-constante-esterification", /^Taux d'avancement/)).toContain("66,67 %");
    expect(rowOf("eq-01-constante-esterification", /^Constante calculée/)).toContain("= 4,000");
    e.setParam("n0", 2);
    expect(num(/d'éthyle ([\d,]+) mol/, val(e, /^État d'équilibre/))).toBeCloseTo(num(/ester ([\d,]+) mol/, rowOf("eq-01-constante-esterification", /^2 mol/)), 3);
  });
  it("eq-02 : τ pour les excès du corrigé = celui de l'instrument ; départ à l'équilibre", () => {
    const e = build("equilibre-chimique");
    for (const x of [1, 2, 4]) {
      e.setParam("exces", x);
      const t = num(/= ([\d,]+) %$/, val(e, /^Taux d'avancement/));
      expect(num(/τ = ([\d,]+) %/, rowOf("eq-02-deplacer-par-concentration", new RegExp(`^Excès d'acide de ${x} mol`)))).toBeCloseTo(t, 1);
    }
    e.setParam("exces", 0);
    set(e, tpById("eq-02-deplacer-par-concentration")!.solution);
    expect(val(e, /^Quotient de réaction initial/)).toContain("déjà à l'équilibre");
    e.setParam("exces", 0);
    expect(val(e, /^Avancement à l'équilibre/)).toContain("ξ = 0,0000 mol");
  });
  it("eq-03 : K° et τ à 0, 25 et 100 °C du corrigé = ceux de l'instrument", () => {
    const e = build("equilibre-chimique");
    e.setParam("reaction", 1);
    for (const t of [0, 25, 100]) {
      e.setParam("tC", t);
      const row = rowOf("eq-03-temperature-van-t-hoff", new RegExp(`^${t} °C`));
      expect(row).toContain(`K° = ${/^([\d,]+)/.exec(val(e, /^Constante d'équilibre/))![1]}`);
      expect(num(/τ = ([\d,]+) %/, row)).toBeCloseTo(num(/= ([\d,]+) %$/, val(e, /^Taux d'avancement/)), 1);
    }
    expect(rowOf("eq-03-temperature-van-t-hoff", /^Enthalpie/)).toContain("57,2 kJ/mol (valeur");
  });
  it("eq-04 : τ et pression du corrigé = ceux de l'instrument (NH₃, 400 °C)", () => {
    const e = build("equilibre-chimique");
    set(e, { reaction: 2, tC: 400 });
    for (const V of [20, 10, 2]) {
      e.setParam("V", V);
      const row = rowOf("eq-04-pression-ammoniac", new RegExp(`^400 °C, ${V} L`));
      expect(num(/τ = ([\d,]+) %/, row)).toBeCloseTo(num(/= ([\d,]+) %$/, val(e, /^Taux d'avancement/)), 1);
      expect(num(/pression totale ([\d,]+) bar/, row)).toBeCloseTo(num(/([\d,]+) bar/, val(e, /^Pression totale/)), 1);
    }
    e.setParam("reaction", 0);
    e.setParam("V", 2);
    const a = val(e, /^Taux d'avancement/);
    e.setParam("V", 20);
    expect(val(e, /^Taux d'avancement/)).toBe(a);
  });
});

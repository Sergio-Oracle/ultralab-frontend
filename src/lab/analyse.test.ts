import { describe, expect, it } from "vitest";
import { analyse, defaultPair, describe as decrire, instruments, parseNumber, variables } from "./analyse";
import { runSweep, sweepValues, sweepable } from "./sweep";
import type { Entry } from "./notebook";

describe("parseNumber", () => {
  it("lit la virgule décimale, les signes et les unités", () => {
    expect(parseNumber("12,5 mV (contre l'ECS)")).toEqual({ value: 12.5, unit: "mV" });
    expect(parseNumber("−3,2 °")).toEqual({ value: -3.2, unit: "°" });
    expect(parseNumber("+26,70 °")?.value).toBeCloseTo(26.7, 9);
    expect(parseNumber("250 pb : 42,5 mm ; …")).toEqual({ value: 250, unit: "pb" });
  });
  it("lit les puissances de dix", () => {
    expect(parseNumber("1,5 × 10⁻³ mol/L")).toEqual({ value: 1.5e-3, unit: "mol/L" });
    expect(parseNumber("2e3 Hz")).toEqual({ value: 2000, unit: "Hz" });
  });
  it("refuse un texte qui commence par un mot", () => {
    expect(parseNumber("Agarose 1,0 %")).toBeNull();
    expect(parseNumber("pas encore lancé")).toBeNull();
    expect(parseNumber("")).toBeNull();
  });
});

const entry = (m: number, x: string, y: string, name = "Ressort"): Entry => ({
  t: m, equipment: name,
  settings: [{ label: "Masse", value: `${x} g` }, { label: "Ressort", value: "Ressort n° 1" }],
  readings: [{ label: "Lecture", value: `${y} cm` }, { label: "Texte", value: "rien" }],
});

describe("variables et analyse", () => {
  const list = [0, 1, 2, 3, 4, 5].map((i) => entry(i, String(i * 40), String(10 + (i * 40) / 20).replace(".", ",")));
  it("ne garde que les colonnes numériques d'au moins trois valeurs", () => {
    expect(instruments(list)).toEqual(["Ressort"]);
    const v = variables(list, "Ressort");
    expect(v.map((x) => x.label).sort()).toEqual(["Lecture", "Masse"]);
    expect(v.find((x) => x.label === "Masse")?.unit).toBe("g");
  });
  it("une droite parfaite donne pente, ordonnée et r² exacts", () => {
    const v = variables(list, "Ressort"), x = v.find((a) => a.label === "Masse")!, y = v.find((a) => a.label === "Lecture")!;
    const a = analyse(x, y, "id", "id");
    expect(a.fit!.slope).toBeCloseTo(0.05, 9);
    expect(a.fit!.intercept).toBeCloseTo(10, 9);
    expect(a.fit!.r2).toBeCloseTo(1, 9);
    expect(a.outliers).toEqual([]);
    expect(decrire(a, "Masse", "Lecture", "id", "id")).toContain("a = 0,05");
  });
  it("les transformations : ln d'une exponentielle donne une droite, et les valeurs impossibles sont écartées", () => {
    const l = [0, 1, 2, 3, 4].map((i) => entry(i, String(i), String(Math.exp(-0.5 * i) * 100)));
    l.push(entry(9, "5", "0"));
    const v = variables(l, "Ressort"), a = analyse(v.find((x) => x.label === "Masse")!, v.find((x) => x.label === "Lecture")!, "id", "ln");
    expect(a.fit!.slope).toBeCloseTo(-0.5, 6);
    expect(a.skipped).toBe(1);
  });
  it("un point aberrant est signalé", () => {
    const l = Array.from({ length: 12 }, (_, i) => entry(i, String(i), String(2 * i + (i === 6 ? 15 : 0) + (i % 2 ? 0.05 : -0.05))));
    const v = variables(l, "Ressort"), a = analyse(v.find((x) => x.label === "Masse")!, v.find((x) => x.label === "Lecture")!, "id", "id");
    expect(a.outliers).toEqual([6]);
  });
  it("sans variation de x ou avec moins de trois points : pas d'ajustement", () => {
    const l = [1, 2, 3].map((i) => entry(i, "5", String(i)));
    const v = variables(l, "Ressort");
    expect(analyse(v.find((x) => x.label === "Masse")!, v.find((x) => x.label === "Lecture")!, "id", "id").fit).toBeNull();
  });
});

describe("balayage", () => {
  it("valeurs régulières, au pas, sans doublon, dans l'intervalle", () => {
    expect(sweepValues({ min: 0, max: 10, step: 1 }, 0, 10, 6)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(sweepValues({ min: 0, max: 5, step: 1 }, -3, 99, 20)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(sweepValues({ min: 0, max: 1, step: 0.1 }, 0, 1, 11)).toHaveLength(11);
    expect(sweepValues({ min: 0, max: 1000, step: 1 }, 0, 1000, 500)).toHaveLength(60);
  });
  it("runSweep règle, relève à chaque valeur puis remet le réglage d'origine", () => {
    let cur = 3;
    const seen: number[] = [];
    const eq = {
      name: "X", params: [{ id: "a", label: "A", min: 0, max: 10, step: 1, value: 3 }], getParam: () => cur, setParam: (_: string, v: number) => (cur = v), readout: () => [],
    };
    const n = runSweep(eq, "a", [1, 5, 9], () => seen.push(cur));
    expect(n).toBe(3);
    expect(seen).toEqual([1, 5, 9]);
    expect(cur).toBe(3);
  });
  it("les actions ne se balayent pas", () => {
    expect(sweepable([{ id: "m", label: "", min: 0, max: 1, step: 1, value: 0 }, { id: "go", label: "", min: 0, max: 1, step: 1, value: 0 }]).map((p) => p.id)).toEqual(["m"]);
  });
});

describe("couple par défaut", () => {
  it("ignore une mesure qui recopie le réglage", () => {
    const l = [0, 1, 2, 3].map((i) => ({
      t: i, equipment: "R",
      settings: [{ label: "Masse", value: `${i * 40} g` }],
      readings: [{ label: "Masse accrochée", value: `${i * 40} g` }, { label: "Lecture", value: `${10 + i * 2} cm` }],
    }));
    const p = defaultPair(variables(l, "R"))!;
    expect(p.x.label).toBe("Masse");
    expect(p.y.label).toBe("Lecture");
  });
});

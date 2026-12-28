import { describe, expect, it } from "vitest";
import { ActionLog, clock, nextStep, remainingSeconds, stepDone } from "./assignment";

const params: Record<string, number> = { f: 3, amp: 2 };
const get = (id: string) => params[id];

describe("étapes guidées", () => {
  it("une étape avec condition se valide quand le réglage entre dans l'intervalle", () => {
    expect(stepDone({ text: "", hint: "", when: { param: "f", min: 3, max: 3 } }, get, false)).toBe(true);
    expect(stepDone({ text: "", hint: "", when: { param: "amp", min: 3, max: 4 } }, get, false)).toBe(false);
    expect(stepDone({ text: "", hint: "", when: { param: "inconnu", min: 0, max: 1 } }, get, false)).toBe(false);
  });
  it("sans condition, l'étape se coche à la main", () => {
    expect(stepDone({ text: "", hint: "" }, get, false)).toBe(false);
    expect(stepDone({ text: "", hint: "" }, get, true)).toBe(true);
  });
  it("la prochaine étape est la première non faite", () => {
    const steps = [
      { text: "a", hint: "", when: { param: "f", min: 3, max: 3 } },
      { text: "b", hint: "", when: { param: "amp", min: 5, max: 5 } },
      { text: "c", hint: "" },
    ];
    expect(nextStep(steps, get, new Set())).toBe(1);
    expect(nextStep(steps, (id) => (id === "amp" ? 5 : 3), new Set())).toBe(2);
    expect(nextStep(steps, (id) => (id === "amp" ? 5 : 3), new Set([2]))).toBe(-1);
  });
});

describe("journal d'actions", () => {
  it("un glissé continu sur un réglage donne une seule ligne, avec la dernière valeur", () => {
    const l = new ActionLog(100);
    for (let i = 0; i < 20; i++) l.push("amp", i, 105 + i * 0.05);
    expect(l.entries).toEqual([{ t: 6, p: "amp", v: 19 }]);
  });
  it("deux réglages différents, ou deux gestes espacés, font deux lignes", () => {
    const l = new ActionLog(0);
    l.push("amp", 1, 10);
    l.push("f", 2, 10.2);
    l.push("amp", 3, 20);
    expect(l.entries.map((e) => e.p)).toEqual(["amp", "f", "amp"]);
  });
  it("l'aide est tracée à part et jamais fusionnée", () => {
    const l = new ActionLog(0);
    l.push("amp", 1, 10);
    l.push("amp", 2, 10.1, true);
    expect(l.entries[1].help).toBe(true);
  });
  it("le journal est borné", () => {
    const l = new ActionLog(0, 5);
    for (let i = 0; i < 20; i++) l.push(i % 2 ? "a" : "b", i, i * 10);
    expect(l.entries).toHaveLength(5);
  });
});

describe("temps", () => {
  it("la fin est la plus proche de la durée et de l'échéance", () => {
    expect(remainingSeconds(1000, 10, null, 1100)).toBe(500);
    expect(remainingSeconds(1000, 10, 1200, 1100)).toBe(100);
    expect(remainingSeconds(1000, null, null, 1100)).toBeNull();
    expect(remainingSeconds(1000, 10, null, 2000)).toBeLessThan(0);
  });
  it("horloge", () => {
    expect(clock(65)).toBe("1:05");
    expect(clock(3725)).toBe("1:02:05");
    expect(clock(-3)).toBe("0:00");
  });
});

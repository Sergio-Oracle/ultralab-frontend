import { describe, expect, it } from "vitest";
import { MACHINES, apres, machine, nbUns, texte, tout } from "./turing";

const m = (id: string) => MACHINES.find((x) => x.id === id)!;
const run = (id: string, e: number) => tout(m(id), e);

describe("machines de Turing", () => {
  it("incrément binaire : 1011 → 1100, 111 → 1000, 1111111 → 10000000", () => {
    expect(texte(run("inc", 0))).toBe("1100");
    expect(texte(run("inc", 1))).toBe("1000");
    expect(texte(run("inc", 3))).toBe("10000000");
  });
  it("incrément : correct pour tous les entiers de 0 à 300", () => {
    const mc = m("inc");
    for (let n = 0; n < 300; n++) {
      const e = { ...mc, entrees: [{ label: "", bande: n.toString(2) }] };
      expect(parseInt(texte(tout(e, 0)), 2)).toBe(n + 1);
    }
  });
  it("palindromes : abba et aabbaa acceptés, abab rejeté", () => {
    expect(run("pal", 0).etat).toBe("ACC");
    expect(run("pal", 1).etat).toBe("REJ");
    expect(run("pal", 2).etat).toBe("ACC");
    expect(run("pal", 3).etat).toBe("ACC");
  });
  it("palindromes : décision exacte pour tous les mots sur {a,b} jusqu'à 9 lettres (impairs compris)", () => {
    const mc = m("pal");
    for (let n = 0; n <= 9; n++) {
      for (let k = 0; k < 2 ** n; k++) {
        const w = Array.from({ length: n }, (_, i) => ((k >> i) & 1 ? "b" : "a")).join("");
        const e = tout({ ...mc, entrees: [{ label: w, bande: w }] }, 0);
        expect(e.etat, w).toBe(w === [...w].reverse().join("") ? "ACC" : "REJ");
      }
    }
  });
  it("palindromes : le nombre de pas croît comme le carré de la longueur", () => {
    const mc = m("pal");
    const steps = [2, 4, 6, 8, 10].map((n) => {
      const w = "a".repeat(n);
      return tout({ ...mc, entrees: [{ label: w, bande: w }] }, 0).pas;
    });
    const d2 = steps.slice(2).map((v, i) => v - 2 * steps[i + 1] + steps[i]);
    expect(new Set(d2).size).toBe(1); // différences secondes constantes : polynôme de degré 2
    expect(d2[0]).toBeGreaterThan(0);
  });
  it("addition unaire : 11+1 → 111 ; la somme est exacte pour a, b de 0 à 8", () => {
    expect(texte(run("add", 0))).toBe("111");
    const mc = m("add");
    for (let a = 1; a <= 8; a++) for (let b = 0; b <= 8; b++) {
      const w = "1".repeat(a) + "+" + "1".repeat(b);
      expect(nbUns(tout({ ...mc, entrees: [{ label: w, bande: w }] }, 0))).toBe(a + b);
    }
  });
  it("castor affairé à 3 états : 6 uns en 14 pas", () => {
    const e = run("bb3", 0);
    expect([nbUns(e), e.pas, e.statut]).toEqual([6, 14, "arret"]);
  });
  it("castor affairé à 4 états : 13 uns en 107 pas", () => {
    const e = run("bb4", 0);
    expect([nbUns(e), e.pas, e.statut]).toEqual([13, 107, "arret"]);
  });
  it("apres(n) : s'arrête à l'arrêt et reste identique ensuite", () => {
    const a = apres(m("bb3"), 0, 14), b = apres(m("bb3"), 0, 500);
    expect(texte(a)).toBe(texte(b));
    expect(b.pas).toBe(14);
    expect(apres(m("bb3"), 0, 0).pas).toBe(0);
    expect(apres(m("bb3"), 0, 5).statut).toBe("marche");
  });
  it("règle manquante : la machine est bloquée, pas de boucle infinie", () => {
    const mc = { ...m("add"), entrees: [{ label: "x", bande: "x" }] };
    expect(tout(mc, 0).statut).toBe("bloquee");
  });
  it("toutes les entrées proposées s'arrêtent en moins de 250 pas", () => {
    for (const mc of MACHINES) mc.entrees.forEach((_e, i) => {
      const e = tout(mc, i);
      expect(e.statut, `${mc.id} ${i}`).toBe("arret");
      expect(e.pas, `${mc.id} ${i}`).toBeLessThan(250);
    });
  });
  it("indice hors limites : machine et entrée bornées", () => {
    expect(machine(99)).toBe(MACHINES[MACHINES.length - 1]);
    expect(texte(tout(machine(3), 7))).toBe("111111");
  });
  it("incrément : nombre de pas = n + t + 2 (n chiffres, t uns finaux), pour tous les entiers de 0 à 300", () => {
    const mc = m("inc");
    for (let k = 0; k < 300; k++) {
      const w = k.toString(2), t = w.length - w.replace(/1+$/, "").length;
      expect(tout({ ...mc, entrees: [{ label: w, bande: w }] }, 0).pas, w).toBe(w.length + t + 2);
    }
  });
  it("addition unaire : nombre de pas = a + b + 3", () => {
    const mc = m("add");
    for (let a = 1; a <= 8; a++) for (let b = 0; b <= 8; b++) {
      const w = "1".repeat(a) + "+" + "1".repeat(b);
      expect(tout({ ...mc, entrees: [{ label: w, bande: w }] }, 0).pas, w).toBe(a + b + 3);
    }
  });
  it("palindromes proposés : rapport pas(8 lettres)/pas(4 lettres) entre 2,5 et 4,5 (croissance quadratique)", () => {
    const r = tout(m("pal"), 3).pas / tout(m("pal"), 0).pas;
    expect(r).toBeGreaterThan(2.5);
    expect(r).toBeLessThan(4.5);
  });
});

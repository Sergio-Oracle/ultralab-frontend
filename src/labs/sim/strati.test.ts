import { describe, expect, it } from "vitest";
import { SITES, aretes, lecture, nbPhases, noeuds, plusRecent, profondeurTotale, rang, residuels, sommets, suspects, tpq, tpqDe } from "./strati";

const [villa, tertre, tell] = SITES;

describe("stratigraphie", () => {
  it("les sommets sont cumulés et la profondeur totale est la somme des épaisseurs", () => {
    expect(sommets(villa)).toEqual([0, 25, 65, 95, 115]);
    expect(profondeurTotale(villa)).toBe(155);
    expect(profondeurTotale(tell)).toBe(220);
  });
  it("lecture de la coupe : couche, fosse, hors de la coupe", () => {
    expect(lecture(villa, 10, 0).id).toBe("US 1");
    expect(lecture(villa, 10, 24.9).id).toBe("US 1");
    expect(lecture(villa, 10, 25).id).toBe("US 2");
    expect(lecture(villa, 10, 154).id).toBe("US 5");
    expect(lecture(villa, 10, 155).type).toBe("hors");
    expect(lecture(villa, 400, 10).type).toBe("hors");
    expect(lecture(tertre, 140, 100).type).toBe("fosse");
    expect(lecture(tertre, 140, 100).id).toBe("F1");
    expect(lecture(tertre, 50, 99).id).toBe("US 3");
    // la fosse est creusée depuis le sommet de l'US 2 (profondeur 20) : au-dessus c'est l'humus qui la scelle
    expect(lecture(tertre, 140, 19).id).toBe("US 1");
    expect(lecture(tertre, 140, 20).id).toBe("F1");
    expect(lecture(tertre, 140, 125).id).toBe("US 4");
  });
  it("loi de superposition : en profondeur, c'est plus ancien", () => {
    expect(plusRecent(villa, "US 1", "US 5")).toBe(true);
    expect(plusRecent(villa, "US 5", "US 1")).toBe(false);
    expect(plusRecent(villa, "US 3", "US 3")).toBe(false);
  });
  it("recoupement : la fosse est plus récente que ce qu'elle traverse, plus ancienne que ce qui la scelle", () => {
    expect(plusRecent(tertre, "F1", "US 2")).toBe(true);
    expect(plusRecent(tertre, "F1", "US 3")).toBe(true);
    expect(plusRecent(tertre, "F1", "US 4")).toBe(true);
    expect(plusRecent(tertre, "F1", "US 5")).toBe(true);
    expect(plusRecent(tertre, "US 1", "F1")).toBe(true);
    expect(plusRecent(tertre, "US 2", "F1")).toBe(false);
    expect(plusRecent(tertre, "F1", "US 1")).toBe(false);
  });
  it("le fond de la fosse décide des couches recoupées (F1 s'arrête dans l'US 4)", () => {
    const e = aretes(tertre).filter(([a]) => a === "F1").map(([, b]) => b);
    expect(e).toEqual(["US 2", "US 3", "US 4"]);
    expect(plusRecent(tertre, "F1", "US 5")).toBe(true); // par transitivité : US 4 est au-dessus de US 5
  });
  it("rangs : la couche la plus profonde est le rang 1, la séquence est un ordre cohérent", () => {
    expect(rang(villa, "US 5")).toBe(1);
    expect(rang(villa, "US 1")).toBe(5);
    expect(nbPhases(villa)).toBe(5);
    for (const s of SITES) for (const [a, b] of aretes(s)) expect(rang(s, a), `${a} > ${b}`).toBeGreaterThan(rang(s, b));
    expect(noeuds(tell)).toEqual(["US 1", "US 2", "US 3", "US 4", "US 5", "US 6", "F2"]);
  });
  it("terminus post quem = début de fabrication le plus récent", () => {
    expect(tpqDe(villa, "US 2")).toBe(330);
    expect(tpqDe(villa, "US 4")).toBe(-27);
    expect(tpqDe(tertre, "US 5")).toBeNull();
    expect(tpq([])).toBeNull();
    expect(tpqDe(tertre, "F1")).toBe(1226);
  });
  it("le site 1 est cohérent : le TPQ des couches décroît avec la profondeur", () => {
    for (let i = 0; i + 1 < villa.couches.length; i++) expect(tpq(villa.couches[i].finds)!).toBeGreaterThan(tpq(villa.couches[i + 1].finds)!);
    for (const c of villa.couches) expect(suspects(villa, `US ${c.id}`)).toEqual([]);
  });
  it("tell : le verre moderne de l'US 4 contredit la superposition, le tesson néolithique de l'US 3 est seulement résiduel", () => {
    const s = suspects(tell, "US 4");
    expect(s.map((f) => f.objet)).toEqual(["verre moderne"]);
    expect(suspects(tell, "US 3")).toEqual([]);
    expect(residuels(tell.couches[2].finds).map((f) => f.objet)).toContain("tesson néolithique");
    // sans le verre, l'US 4 aurait pour TPQ celui du denier d'Auguste
    expect(tpq(tell.couches[3].finds.filter((f) => f.objet !== "verre moderne"))).toBe(-27);
  });
  it("tell : la fosse F2 est entre le TPQ de son comblement et le niveau islamique qui la scelle", () => {
    expect(tpqDe(tell, "F2")).toBe(700);
    expect(plusRecent(tell, "US 2", "F2")).toBe(true);
    expect(plusRecent(tell, "F2", "US 3")).toBe(true);
    expect(plusRecent(tell, "F2", "US 5")).toBe(true);
    expect(plusRecent(tell, "F2", "US 6")).toBe(true); // US 5 est recoupée et US 6 est dessous
    expect(tpqDe(tell, "US 2")!).toBeGreaterThan(tpqDe(tell, "F2")!);
  });
  it("un site sans fosse n'a ni arête de recoupement", () => {
    expect(aretes(villa).length).toBe(4);
  });
});

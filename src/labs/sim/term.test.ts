import { describe, expect, it } from "vitest";
import { Term } from "./term";

describe("terminal texte", () => {
  it("texte simple, retour chariot et saut de ligne", () => {
    const t = new Term();
    t.write("bonjour\r\nmonde");
    expect(t.lines()[0]).toBe("bonjour");
    expect(t.lines()[1]).toBe("monde");
  });
  it("retour arrière : l'écho d'une touche effacée (BS, espace, BS)", () => {
    const t = new Term();
    t.write("abc\b \b");
    expect(t.lines()[0]).toBe("ab");
  });
  it("défilement quand l'écran est plein", () => {
    const t = new Term(10, 3);
    t.write("1\r\n2\r\n3\r\n4");
    expect(t.lines()).toEqual(["2", "3", "4"]);
  });
  it("passage à la ligne à 80 colonnes", () => {
    const t = new Term(5, 3);
    t.write("abcdefg");
    expect(t.lines()).toEqual(["abcde", "fg", ""]);
  });
  it("séquences ANSI : couleurs ignorées, effacement de fin de ligne, positionnement", () => {
    const t = new Term();
    t.write("\x1b[32mvert\x1b[0m texte\x1b[1;5H\x1b[K");
    expect(t.lines()[0]).toBe("vert");
    t.write("\x1b[2J\x1b[3;4Hx");
    expect(t.lines()[2]).toBe("   x");
    expect(t.lines()[0]).toBe("");
  });
  it("tabulation sur 8 colonnes", () => {
    const t = new Term();
    t.write("a\tb");
    expect(t.lines()[0]).toBe("a       b");
  });
});

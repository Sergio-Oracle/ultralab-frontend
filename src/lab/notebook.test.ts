import { beforeEach, describe, expect, it } from "vitest";
import { notebook, toCsv, type Source } from "./notebook";

const src: Source = {
  name: "Dosage",
  params: [
    { id: "ca", label: "Concentration", unit: "mol/L" },
    { id: "acid", label: "Acide", options: ["HCl", "Acide éthanoïque"] },
  ],
  getParam: (id) => (id === "ca" ? 0.1 : 1),
  readout: () => [{ label: "Concentration déduite", value: "0,100 ± 0,002 mol/L" }, { label: "Note; \"x\"", value: "ok" }],
};

describe("cahier de mesures", () => {
  beforeEach(() => notebook.clear());
  it("relève réglages et mesures", () => {
    const e = notebook.record(src, 1000);
    expect(e.settings).toEqual([{ label: "Concentration", value: "0.1 mol/L" }, { label: "Acide", value: "Acide éthanoïque" }]);
    expect(notebook.get()).toHaveLength(1);
  });
  it("notifie les abonnés et supprime un relevé", () => {
    let n = 0;
    const off = notebook.subscribe(() => n++);
    notebook.record(src);
    notebook.record(src);
    notebook.remove(0);
    off();
    notebook.clear();
    expect(n).toBe(3);
  });
  it("CSV : séparateur point-virgule, guillemets doublés, BOM", () => {
    const csv = toCsv([notebook.record(src, Date.UTC(2026, 11, 28))]);
    expect(csv.startsWith("\ufeffHeure;Instrument;Type;Grandeur;Valeur")).toBe(true);
    expect(csv).toContain("2026-12-28T00:00:00.000Z;Dosage;mesure;Concentration déduite;0,100 ± 0,002 mol/L");
    expect(csv).toContain('"Note; ""x"""');
  });
});

import { build, CATALOG, inLab } from "../labs/catalog";
import { LABS, type Equipment, type LabId, type ParamSpec } from "../labs/kit";
import type { Stage } from "../three/stage";
import { say } from "./toast";

const SLOTS = [0, -3.4, 3.4]; // positions de départ, pour ne pas empiler plusieurs équipements

const isEquipment = (o: unknown): o is Equipment => typeof (o as Equipment).getParam === "function" && "lab" in (o as object);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props as Record<string, unknown>;
  if (cls) e.className = cls as string;
  Object.assign(e, rest);
  e.append(...kids);
  return e;
}

/** Panneau « Laboratoires » : choisir un équipement du catalogue, le poser, régler ses paramètres, lire les mesures. */
export function setupLabsPanel(stage: Stage): void {
  const btn = document.getElementById("btn-labs") as HTMLButtonElement;
  const panel = document.getElementById("lab-panel") as HTMLElement;
  let lab: LabId = "robotique";
  let active: Equipment | null = null;
  let readoutKey = "";
  let justPosed = false; // l'énoncé de l'expérience s'ouvre à la pose, puis reste replié

  const show = (on: boolean) => {
    panel.hidden = !on;
    btn.setAttribute("aria-pressed", String(on));
    if (on) render();
  };
  btn.addEventListener("click", () => show(panel.hasAttribute("hidden")));

  const present = () => stage.list().filter(isEquipment);

  function pose(key: string) {
    for (const o of stage.list().filter((q) => q.name === "Cube de test")) stage.remove(o.id);
    let eq: Equipment;
    try {
      eq = build(key);
    } catch (e) {
      say(`Impossible de créer cet équipement : ${(e as Error).message}`, true);
      return;
    }
    stage.add(eq, SLOTS[present().length % SLOTS.length]);
    active = eq;
    justPosed = true;
    say(`${eq.name} posé. Règle ses paramètres dans le panneau ; saisis-le, tourne-le, agrandis-le comme n'importe quel objet.`, false, 6000);
    render();
  }

  function remove(eq: Equipment) {
    stage.remove(eq.id);
    if (active === eq) active = present().at(-1) ?? null;
    render();
  }

  function sliderRow(eq: Equipment, p: ParamSpec) {
    const text = (v: number) => (p.options ? p.options[v] : `${Number(v.toFixed(3))}${p.unit ? ` ${p.unit}` : ""}`);
    const value = el("span", { class: "pv" }, text(eq.getParam(p.id)));
    const input = el("input", { type: "range", min: String(p.min), max: String(p.max), step: String(p.step), value: String(eq.getParam(p.id)) });
    input.setAttribute("aria-label", p.label);
    input.addEventListener("input", () => {
      const v = eq.setParam(p.id, Number(input.value));
      value.textContent = text(v);
      refreshReadout();
    });
    return el("label", { class: "param" }, el("span", { class: "pl" }, p.label), value, input);
  }

  const readoutBox = el("div", { class: "readout", role: "status" });
  function refreshReadout() {
    if (!active) return;
    const rows = active.readout();
    const key = rows.map((r) => r.label).join("|");
    if (key !== readoutKey) {
      readoutKey = key;
      readoutBox.replaceChildren(...rows.map((r) => el("div", { class: "row" }, el("span", { class: "rl" }, r.label), el("span", { class: "rv" }, r.value))));
    }
    rows.forEach((r, i) => {
      const row = readoutBox.children[i] as HTMLElement;
      (row.children[1] as HTMLElement).textContent = r.value;
      row.classList.toggle("warn", !!r.warn);
    });
  }

  function expBox(eq: Equipment) {
    const d = el("details", { class: "exp" }, el("summary", {}, "Expérience à mener"), el("p", {}, eq.experiment));
    d.open = justPosed;
    justPosed = false;
    return d;
  }

  function render() {
    const kids: Node[] = [];
    const eqs = present();
    if (active && !eqs.includes(active)) active = eqs.at(-1) ?? null;
    kids.push(el("div", { class: "head" }, el("b", {}, "Laboratoires virtuels"), Object.assign(el("button", { class: "x" }, "×"), { onclick: () => show(false), title: "Fermer", ariaLabel: "Fermer le panneau" })));
    kids.push(
      el(
        "div",
        { class: "tabs" },
        ...LABS.map((l) => {
          const b = el("button", { class: "tab" }, l.name);
          b.setAttribute("aria-pressed", String(l.id === lab));
          b.title = l.blurb;
          b.onclick = () => {
            lab = l.id;
            render();
          };
          return b;
        }),
      ),
    );
    kids.push(
      el(
        "div",
        { class: "catalog" },
        ...inLab(lab).map((s) => {
          const add = el("button", { class: "pose" }, "Poser");
          add.onclick = () => pose(s.key);
          return el("div", { class: "item" }, el("div", {}, el("b", {}, s.name), ...(active ? [] : [el("small", {}, s.blurb)])), add);
        }),
      ),
    );

    if (active) {
      const eq = active;
      if (eqs.length > 1) {
        kids.push(
          el(
            "div",
            { class: "chips" },
            ...eqs.map((q) => {
              const c = el("button", { class: "chip" }, q.name);
              c.setAttribute("aria-pressed", String(q === eq));
              c.onclick = () => {
                active = q;
                render();
              };
              return c;
            }),
          ),
        );
      }
      const rm = el("button", { class: "rm" }, "Retirer");
      rm.onclick = () => remove(eq);
      kids.push(
        el("div", { class: "active" }, el("div", { class: "head" }, el("b", {}, eq.name), rm), expBox(eq), ...eq.params.map((p) => sliderRow(eq, p)), readoutBox),
      );
      readoutKey = "";
    }
    panel.replaceChildren(...kids);
    refreshReadout();
  }

  // Lien profond depuis l'accueil : lab.html?poser=<clé de l'équipement> ouvre le panneau et pose l'équipement.
  const wanted = new URLSearchParams(location.search).get("poser");
  const spec = wanted ? CATALOG.find((s) => s.key === wanted) : undefined;
  if (spec) {
    lab = spec.lab;
    show(true);
    pose(spec.key);
  }

  // Mesures en direct (vitesse, position d'une orbite…) et prise en compte d'un « Tout retirer ».
  window.setInterval(() => {
    if (panel.hidden) return;
    if (active && !stage.list().includes(active)) render();
    else refreshReadout();
  }, 200);
}

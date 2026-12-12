import { CATALOG } from "../labs/catalog";
import { LABS, type LabId } from "../labs/kit";
import { Showcase } from "./showcase";

const SHOWCASE = ["pendule", "pcr", "hohmann", "dosage", "poutre", "bras-robot", "molecule", "modulation"];
const PEEK: { key: string; title: string; text: string }[] = [
  { key: "pendule", title: "Période exacte ou petits angles ?", text: "Le mouvement est intégré sans approximation et la période est mesurée sur le mouvement lui-même." },
  { key: "pcr", title: "Six tubes, un seuil", text: "Chaque dilution franchit le seuil de fluorescence quelques cycles plus tard : mesurez l'écart." },
  { key: "dosage", title: "Le bon indicateur ?", text: "Dosez un acide, choisissez l'indicateur coloré et voyez l'erreur qu'il introduit sur le volume équivalent." },
  { key: "poutre", title: "Où la poutre travaille-t-elle ?", text: "La couleur montre la contrainte ; le coefficient de sécurité dit si la poutre tient." },
];

const labName = (id: LabId) => LABS.find((l) => l.id === id)?.name ?? id;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function thumb(key: string, alt: string, lazy = true): HTMLImageElement {
  const i = h("img");
  i.src = `/img/labs/${key}.webp`;
  i.width = 720;
  i.height = 405;
  i.alt = alt;
  if (lazy) {
    i.loading = "lazy";
    i.decoding = "async";
  }
  return i;
}

function renderCounts() {
  const counts: Record<string, number> = { equipment: CATALOG.length, labs: LABS.length };
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((n) => {
    const v = counts[n.dataset.count ?? ""];
    if (v !== undefined) n.textContent = String(v);
  });
}

function renderMarquee() {
  const ul = document.getElementById("marquee");
  if (!ul) return;
  const names = LABS.map((l) => l.name);
  // deux fois la liste : la boucle de défilement ne se voit pas
  ul.replaceChildren(...[...names, ...names].map((n, i) => {
    const li = h("li", undefined, n);
    if (i >= names.length) li.setAttribute("aria-hidden", "true");
    return li;
  }));
}

function renderPeek() {
  const box = document.getElementById("peek");
  if (!box) return;
  box.replaceChildren(
    ...PEEK.flatMap((p) => {
      const spec = CATALOG.find((s) => s.key === p.key);
      if (!spec) return [];
      const a = h("a");
      a.href = `/lab.html?poser=${spec.key}`;
      a.append(thumb(spec.key, `${spec.name} dans le laboratoire`), h("small", undefined, labName(spec.lab)), h("h3", undefined, p.title), h("p", undefined, p.text));
      return [a];
    }),
  );
}

function renderLibrary() {
  const chips = document.getElementById("chips");
  const grid = document.getElementById("grid");
  if (!chips || !grid) return;
  let current: LabId | "all" = "all";
  const draw = () => {
    const list = CATALOG.filter((s) => current === "all" || s.lab === current);
    grid.replaceChildren(
      ...list.map((s) => {
        const a = h("a", "card");
        a.href = `/lab.html?poser=${s.key}`;
        const body = h("div", "ct");
        body.append(h("span", "lab", labName(s.lab)), h("h3", undefined, s.name), h("p", undefined, s.blurb), h("span", "go", "Essayer →"));
        a.append(thumb(s.key, `${s.name}`), body);
        return a;
      }),
    );
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lab === current)));
  };
  const make = (id: LabId | "all", label: string) => {
    const b = h("button", "chip", label);
    b.type = "button";
    b.dataset.lab = id;
    b.addEventListener("click", () => {
      current = id;
      draw();
    });
    return b;
  };
  chips.replaceChildren(make("all", `Toutes (${CATALOG.length})`), ...LABS.map((l) => ({ l, n: CATALOG.filter((s) => s.lab === l.id).length })).filter((x) => x.n > 0).map((x) => make(x.l.id, `${x.l.name} (${x.n})`)));
  draw();
}

function startShowcase() {
  const host = document.getElementById("showcase");
  const canvas = document.getElementById("showcase-canvas") as HTMLCanvasElement | null;
  const img = document.getElementById("showcase-fallback") as HTMLImageElement | null;
  const nameEl = document.getElementById("showcase-name");
  const dots = document.getElementById("showcase-dots");
  if (!host || !canvas || !nameEl || !dots) return;
  const sc = Showcase.create(host, canvas);
  if (!sc) return; // pas de WebGL : on garde l'image fixe
  const keys = SHOWCASE.filter((k) => CATALOG.some((s) => s.key === k));
  const buttons = keys.map((k, i) => {
    const b = h("button");
    b.type = "button";
    b.setAttribute("aria-label", `Aperçu : ${CATALOG.find((s) => s.key === k)?.name}`);
    b.addEventListener("click", () => go(i, true));
    return b;
  });
  dots.replaceChildren(...buttons);
  let last = 0;
  const go = (i: number, manual = false) => {
    sc.index = i;
    nameEl.textContent = sc.show(keys[i]);
    buttons.forEach((b, j) => (j === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
    if (manual) last = performance.now() + 20000; // l'utilisateur a choisi : pas de défilement automatique pendant 20 s
    else last = performance.now();
  };
  go(0);
  canvas.hidden = false;
  img?.remove();
  sc.start();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setInterval(() => {
      if (!document.hidden && performance.now() - last > 7000) go((sc.index + 1) % keys.length);
    }, 1000);
  }
  window.addEventListener("pagehide", () => sc.dispose(), { once: true });
}

export function start() {
  renderCounts();
  renderMarquee();
  renderPeek();
  renderLibrary();
  startShowcase();
}

import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import { allenEggers, entree, type EntreeSetup } from "../sim/rentree";
import { ORBITES, VILLES, analyser, cercle, elevation, etat, lambdaEmpreinte, fractionSurface, periode } from "../sim/couverture";
import { couverture, instantane, positions, type ConstSetup } from "../sim/constellation";
import { capsuleProp, globeProp, nuageProp } from "./props-o";

const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const GREEN = "#6fdc8c";
const hm = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}`;

/* ================================================================== rentrée atmosphérique */
const entreeSetup = (v: Record<string, number>): EntreeSetup => ({ v: v.v, gamma: v.gamma, beta: v.beta, rn: v.rn });
interface EntS { setup: EntreeSetup; key: string; r: ReturnType<typeof entree> }
export const rentreeAtmospherique = bench<EntS>({
  key: "rentree-atmospherique",
  name: "Rentrée atmosphérique d'une capsule",
  lab: "spatial",
  blurb: "Un engin qui revient de l'espace pénètre dans l'atmosphère à 120 km d'altitude et se freine contre l'air. Le calcul intègre sa trajectoire sans portance : pesanteur en 1/r², air d'autant plus dense que l'on descend (ρ = ρ0·e^(−h/7,2 km)), traînée réglée par le coefficient balistique β = m/(Cd·A). On en tire la décélération maximale en g, le flux de chaleur au point d'arrêt (formule de Sutton-Graves) et la charge thermique totale. Un engin trop rasant ricoche hors de l'atmosphère. Le rayonnement du plasma, l'ablation, la portance et la rotation de la Terre ne sont pas modélisés.",
  experiment:
    "Pour une rentrée orbitale (7,8 km/s), augmente l'angle d'entrée de 2° à 40° : comment varient la décélération maximale et le flux de chaleur ? Compare avec la solution d'Allen-Eggers (décélération maximale v² sin γ / (2 e H) : elle ne dépend pas de β). Change β : où a lieu la décélération maximale ? Réduis le rayon du nez. À 11 km/s (retour de la Lune), cherche l'angle minimal qui évite le ricochet et l'angle maximal supportable pour un équipage (environ 10 g).",
  params: [
    { id: "v", label: "Vitesse d'entrée", min: 7, max: 12, step: 0.2, value: 7.8, unit: "km/s" },
    { id: "gamma", label: "Angle d'entrée sous l'horizon", min: 1, max: 60, step: 1, value: 2, unit: "°" },
    { id: "beta", label: "Coefficient balistique β", min: 50, max: 3000, step: 50, value: 300, unit: "kg/m²" },
    { id: "rn", label: "Rayon du nez", min: 0.1, max: 3, step: 0.1, value: 1, unit: "m" },
  ],
  short: { v: "Vitesse", gamma: "Angle", beta: "β", rn: "Rayon nez" },
  prop: (ctx, g, s) => {
    const p = capsuleProp(ctx, g);
    const st = () => ({ trace: s.r.trace.map((x) => ({ t: x.t, h: x.h, q: x.q })), qMax: s.r.qMax, hautMax: 120000 });
    return { update: () => p.update?.(st(), {}), tick: (dt) => p.tick?.(dt, st(), {}) };
  },
  init: () => { const setup = { v: 7.8, gamma: 2, beta: 300, rn: 1 }; return { setup, key: JSON.stringify(setup), r: entree(setup) }; },
  update(s, v) { s.setup = entreeSetup(v); const k = JSON.stringify(s.setup); if (k !== s.key) { s.key = k; s.r = entree(s.setup); } },
  draw(s, g, W, H) {
    const { setup, r } = s;
    title(g, W, H, `${fix(setup.v, 1)} km/s, ${setup.gamma}° sous l'horizon, β = ${setup.beta} kg/m²`);
    const gm = Math.max(2, Math.ceil(r.gMax / 2) * 2), qm = Math.max(1, Math.ceil(r.qMax / 1e6 / 1) * 1);
    const hs = r.trace.map((p) => p.h / 1000);
    const p1 = plot(g, { x: W * 0.09, y: H * 0.16, w: W * 0.38, h: H * 0.56 }, [0, gm], [0, 120], { xLabel: "décélération (g)", yLabel: "altitude (km)", nx: 4, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v)) });
    p1.line(r.trace.map((p) => p.g), hs, CYAN, 3);
    const p2 = plot(g, { x: W * 0.58, y: H * 0.16, w: W * 0.38, h: H * 0.56 }, [0, qm], [0, 120], { xLabel: "flux de chaleur (MW/m²)", yLabel: "altitude (km)", nx: 4, ny: 4, fmtX: (v) => String(Math.round(v * 10) / 10), fmtY: (v) => String(Math.round(v)) });
    p2.line(r.trace.map((p) => p.q / 1e6), hs, ORANGE, 3);
    g.fillStyle = ACC;
    g.beginPath(); g.arc(p1.px(r.gMax), p1.py(r.hGMax / 1000), 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(p2.px(r.qMax / 1e6), p2.py(r.hQMax / 1000), 6, 0, Math.PI * 2); g.fill();
    const bas = H * 0.9;
    txt(g, H, `g maximal ${fix(r.gMax, 1)} g à ${fix(r.hGMax / 1000, 0)} km`, W * 0.04, bas, 0.044, "#e8f1f7", "left", 700);
    txt(g, H, r.fin === "rebond" ? "ricochet : l'engin ressort de l'atmosphère" : `arrivée au sol à ${fix(r.vFin, 0)} m/s après ${fix(r.tFin / 60, 1)} min`, W * 0.04, bas + H * 0.065, 0.038, r.fin === "rebond" ? ORANGE : DIM, "left", 600);
    txt(g, H, `flux maximal ${fix(r.qMax / 1e6, 2)} MW/m²`, W * 0.58, bas, 0.044, ORANGE, "left", 700);
  },
  readout(s) {
    const { setup, r } = s, ae = allenEggers(setup);
    const out: Reading[] = [
      { label: "Réglages", value: `entrée à ${fix(setup.v, 1)} km/s, ${setup.gamma}° sous l'horizon, β = ${setup.beta} kg/m², rayon du nez ${fix(setup.rn, 1)} m` },
      { label: "Décélération maximale", value: `${fix(r.gMax, 2)} g à ${fix(r.hGMax / 1000, 1)} km d'altitude, à ${fix(r.vGMax / 1000, 2)} km/s` },
      { label: "Flux de chaleur maximal", value: `${fix(r.qMax / 1e6, 3)} MW/m² à ${fix(r.hQMax / 1000, 1)} km d'altitude (convectif, point d'arrêt)` },
      { label: "Charge thermique totale", value: `${fix(r.Q / 1e6, 1)} MJ/m²` },
      { label: "Fin de la rentrée", value: r.fin === "rebond" ? `ricochet après ${fix(r.tFin, 0)} s : l'engin ressort de l'atmosphère` : `arrivée à ${fix(r.vFin, 0)} m/s après ${fix(r.tFin / 60, 1)} min, ${fix(r.distance, 0)} km parcourus` },
      { label: "Solution d'Allen-Eggers (entrée raide)", value: `${fix(ae.gMax, 2)} g à ${fix(ae.hG / 1000, 1)} km ; flux ${fix(ae.qMax / 1e6, 3)} MW/m²` },
    ];
    if (r.fin === "rebond") out.push({ label: "Ricochet", value: "trop rasant : l'air ne freine pas assez pour garder l'engin dans l'atmosphère", warn: true });
    if (r.gMax > 10) out.push({ label: "Décélération élevée", value: "au-delà de 10 g un équipage non entraîné ne supporte pas longtemps", warn: true });
    if (setup.v > 10) out.push({ label: "Vitesse de retour lunaire", value: "au-dessus de 10 km/s le rayonnement du plasma devient important : le flux affiché (convectif seul) est sous-estimé", warn: true });
    return out;
  },
});

/* ================================================================== couverture d'un satellite */
interface CovS { orb: number; ville: number; eps: number; duree: number; t: number }
const carte = (g: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }) => {
  g.fillStyle = "#10222c"; g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = "#274456"; g.lineWidth = 1;
  for (let lo = -180; lo <= 180; lo += 60) { const x = b.x + ((lo + 180) / 360) * b.w; g.beginPath(); g.moveTo(x, b.y); g.lineTo(x, b.y + b.h); g.stroke(); }
  for (let la = -60; la <= 60; la += 30) { const y = b.y + ((90 - la) / 180) * b.h; g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + b.w, y); g.stroke(); }
  g.strokeStyle = DIM; g.strokeRect(b.x, b.y, b.w, b.h);
  return { X: (lo: number) => b.x + ((lo + 180) / 360) * b.w, Y: (la: number) => b.y + ((90 - la) / 180) * b.h };
};
const ligneCarte = (g: CanvasRenderingContext2D, pts: [number, number][], X: (l: number) => number, Y: (l: number) => number, fill = false) => {
  g.beginPath();
  pts.forEach(([la, lo], i) => { if (i === 0 || Math.abs(lo - pts[i - 1][1]) > 180) g.moveTo(X(lo), Y(la)); else g.lineTo(X(lo), Y(la)); });
  fill ? g.fill() : g.stroke();
};
export const couvertureSatellite = bench<CovS>({
  key: "couverture-satellite",
  name: "Couverture d'un satellite : basse orbite, GPS, GEO, Molniya",
  lab: "spatial",
  blurb: "Un satellite ne voit qu'une calotte de la Terre, son empreinte, d'autant plus large qu'il est haut. L'instrument propage cinq orbites types (képlériennes, sans aplatissement de la Terre) et trace leur trajectoire au sol sur la Terre qui tourne. Pour une ville choisie et un angle de visibilité minimal, il compte les passages, la fraction de temps où le satellite est visible, la plus longue durée sans satellite et l'élévation maximale. La basse orbite passe vite ; le géostationnaire reste immobile mais ne couvre pas les pôles ; l'orbite de Molniya, très elliptique, reste longtemps au-dessus des hautes latitudes. La Terre est sphérique.",
  experiment:
    "Pour Dakar et un angle minimal de 10°, relève pour chaque orbite le nombre de passages en 24 h, la durée du plus long et la plus longue durée sans satellite. Combien de satellites faudrait-il en basse orbite pour voir toujours au moins un d'eux ? Passe à Tromsø (69,7° N) : le géostationnaire est-il visible ? Quelle élévation obtient-on ? Compare avec Molniya, choisie par les Russes pour les hautes latitudes.",
  params: [
    { id: "orb", label: "Orbite", min: 0, max: ORBITES.length - 1, step: 1, value: 0, options: ORBITES.map((o) => o.nom) },
    { id: "ville", label: "Ville observatrice", min: 0, max: VILLES.length - 1, step: 1, value: 0, options: VILLES.map((v) => v.nom) },
    { id: "eps", label: "Angle de visibilité minimal", min: 0, max: 30, step: 5, value: 10, unit: "°" },
    { id: "duree", label: "Durée d'observation", min: 1, max: 48, step: 1, value: 24, unit: "h" },
    { id: "t", label: "Instant affiché", min: 0, max: 1440, step: 10, value: 0, unit: "min" },
  ],
  short: { orb: "Orbite", ville: "Ville", eps: "Angle min.", duree: "Durée", t: "Instant" },
  prop: (ctx, g, s) => {
    const p = globeProp(ctx, g);
    const st = () => {
      const o = ORBITES[s.orb], e = etat(o, s.t * 60), lam = lambdaEmpreinte(e.alt, s.eps), track: [number, number, number][] = [];
      const T = Math.min(periode(o) * (o.e > 0.5 ? 1 : 1), s.duree * 3600);
      for (let k = 0; k <= 160; k++) track.push(etat(o, (T * k) / 160 + s.t * 60).ecef);
      const ring = cercle(e.lat, e.lon, lam, 48).map(([la, lo]): [number, number, number] => [6371 * Math.cos(la * Math.PI / 180) * Math.cos(lo * Math.PI / 180), 6371 * Math.cos(la * Math.PI / 180) * Math.sin(lo * Math.PI / 180), 6371 * Math.sin(la * Math.PI / 180)]);
      return { track, pos: e.ecef, ring };
    };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ orb: 0, ville: 0, eps: 10, duree: 24, t: 0 }),
  update(s, v) { s.orb = v.orb; s.ville = v.ville; s.eps = v.eps; s.duree = v.duree; s.t = v.t; },
  draw(s, g, W, H) {
    const o = ORBITES[s.orb], v = VILLES[s.ville], e = etat(o, s.t * 60), lam = lambdaEmpreinte(e.alt, s.eps), a = analyser(o, s.ville, s.eps, s.duree);
    title(g, W, H, `${o.nom} — ${v.nom}`);
    const { X, Y } = carte(g, { x: W * 0.05, y: H * 0.14, w: W * 0.9, h: H * 0.5 });
    // trajectoire au sol sur la durée d'observation
    const pts: [number, number][] = [];
    for (let t = 0; t <= s.duree * 3600; t += 60) { const q = etat(o, t); pts.push([q.lat, q.lon]); }
    g.strokeStyle = "rgba(77,208,225,0.6)"; g.lineWidth = 1.5;
    ligneCarte(g, pts, X, Y);
    g.fillStyle = "rgba(111,220,140,0.25)"; g.strokeStyle = GREEN; g.lineWidth = 2;
    const ring = cercle(e.lat, e.lon, lam, 90);
    if (Math.abs(e.lat) + lam < 88) ligneCarte(g, ring, X, Y, true);
    ligneCarte(g, ring, X, Y);
    g.fillStyle = ORANGE; g.beginPath(); g.arc(X(e.lon), Y(e.lat), 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = ACC; g.fillRect(X(v.lon) - 5, Y(v.lat) - 5, 10, 10);
    txt(g, H, v.nom, X(v.lon) + 9, Y(v.lat) - 6, 0.034, ACC);
    // bande des passages
    const bx = W * 0.05, by = H * 0.76, bw = W * 0.9, bh = H * 0.06, tot = s.duree * 3600;
    g.fillStyle = "#10222c"; g.fillRect(bx, by, bw, bh);
    g.fillStyle = GREEN;
    for (const p of a.passages) g.fillRect(bx + (p.debut / tot) * bw, by, Math.max(2, ((p.fin - p.debut) / tot) * bw), bh);
    g.strokeStyle = DIM; g.strokeRect(bx, by, bw, bh);
    txt(g, H, `visibilité depuis ${v.nom} sur ${s.duree} h (vert : satellite au-dessus de ${s.eps}°)`, bx, by - H * 0.015, 0.034, DIM);
    txt(g, H, `${a.passages.length} passage${a.passages.length > 1 ? "s" : ""}, visible ${fix(a.visible * 100, 0)} % du temps, élévation max ${fix(a.elMaxi, 0)}°`, bx, H * 0.92, 0.042, "#e8f1f7", "left", 700);
  },
  readout(s) {
    const o = ORBITES[s.orb], v = VILLES[s.ville], e = etat(o, s.t * 60), a = analyser(o, s.ville, s.eps, s.duree);
    const hMax = (o.a * (1 + o.e) - 6371), hMin = o.a * (1 - o.e) - 6371;
    const out: Reading[] = [
      { label: "Réglages", value: `${o.nom} ; ville : ${v.nom} ; angle de visibilité minimal ${s.eps}° ; ${s.duree} h d'observation ; instant ${s.t} min` },
      { label: "Période orbitale", value: `${hm(periode(o))} (${fix(periode(o) / 60, 1)} min)` },
      { label: "Altitude", value: o.e > 0 ? `de ${fix(hMin, 0)} km à ${fix(hMax, 0)} km ; à l'instant choisi ${fix(e.alt, 0)} km` : `${fix(hMin, 0)} km` },
      { label: "Vitesse à l'instant choisi", value: `${fix(e.v, 2)} km/s` },
      { label: "Point sous le satellite", value: `latitude ${fix(e.lat, 1)}°, longitude ${fix(e.lon, 1)}°` },
      { label: "Empreinte à l'instant choisi", value: `demi-angle au centre ${fix(lambdaEmpreinte(e.alt, s.eps), 1)}°, soit ${fix(fractionSurface(e.alt, s.eps) * 100, 1)} % de la surface de la Terre` },
      { label: "Élévation actuelle vue de la ville", value: `${fix(elevation(e.ecef, v.lat, v.lon), 1)}°` },
      { label: "Passages au-dessus de l'angle minimal", value: `${a.passages.length} en ${s.duree} h, visible ${fix(a.visible * 100, 1)} % du temps` },
      { label: "Plus long passage", value: a.passages.length ? hm(a.plusLong) : "aucun" },
      { label: "Plus longue durée sans satellite", value: hm(a.trou) },
      { label: "Élévation maximale atteinte", value: `${fix(a.elMaxi, 1)}°` },
    ];
    if (!a.passages.length) out.push({ label: "Jamais visible", value: `depuis ${v.nom} avec ${s.eps}° minimum, ce satellite n'est jamais au-dessus de l'angle demandé sur la durée observée`, warn: true });
    return out;
  },
});

/* ================================================================== constellation de Walker */
const constSetup = (v: Record<string, number>): ConstSetup => ({ P: v.P, S: v.S, F: v.F, h: v.h, inc: v.inc, eps: v.eps });
interface ConS { setup: ConstSetup; key: string; c: ReturnType<typeof couverture>; snap: ReturnType<typeof instantane> }
export const constellationWalker = bench<ConS>({
  key: "constellation-walker",
  name: "Constellation de Walker : combien de satellites ?",
  lab: "spatial",
  blurb: "Une constellation répartit P plans orbitaux de S satellites chacun, de même altitude et de même inclinaison (notation de Walker T/P/F). Chaque satellite voit une calotte de la Terre selon son altitude et l'angle de visibilité minimal ; la couverture est la part de la surface (pondérée par l'aire) qui voit au moins un satellite, moyennée sur quatre instants. L'instrument donne aussi la part vue par deux et par quatre satellites (positionnement), la couverture selon la latitude et la comparaison avec la borne sans recouvrement. L'inclinaison fixe la latitude maximale servie. Précession des plans, excentricité et relief ne sont pas modélisés.",
  experiment:
    "Avec 55° d'inclinaison et 1200 km, augmente le nombre de plans puis le nombre de satellites par plan : combien faut-il de satellites pour couvrir 90 % de la surface ? Pourquoi le dernier pour cent coûte-t-il si cher ? Compare 55° et 90° d'inclinaison : quelles latitudes sont couvertes ? Relève le nombre minimal de satellites pour que 4 soient visibles presque partout (positionnement). Quel est l'effet d'un angle de visibilité de 5° et de 40° ?",
  params: [
    { id: "P", label: "Nombre de plans", min: 1, max: 24, step: 1, value: 8 },
    { id: "S", label: "Satellites par plan", min: 1, max: 24, step: 1, value: 8 },
    { id: "F", label: "Déphasage entre plans", min: 0, max: 11, step: 1, value: 1 },
    { id: "h", label: "Altitude", min: 400, max: 2000, step: 100, value: 1200, unit: "km" },
    { id: "inc", label: "Inclinaison", min: 30, max: 90, step: 5, value: 55, unit: "°" },
    { id: "eps", label: "Angle de visibilité minimal", min: 5, max: 40, step: 5, value: 10, unit: "°" },
  ],
  short: { P: "Plans", S: "Par plan", F: "Phase", h: "Altitude", inc: "Inclinaison", eps: "Angle min." },
  prop: (ctx, g, s) => {
    const p = nuageProp(ctx, g);
    const st = () => ({ sats: positions(s.setup, 0), rayon: 1 + s.setup.h / 6371 });
    return { update: () => p.update?.(st(), {}), tick: (dt) => p.tick?.(dt, st(), {}) };
  },
  init: () => { const setup = { P: 8, S: 8, F: 1, h: 1200, inc: 55, eps: 10 }; return { setup, key: JSON.stringify(setup), c: couverture(setup), snap: instantane(setup) }; },
  update(s, v) { s.setup = constSetup(v); const k = JSON.stringify(s.setup); if (k !== s.key) { s.key = k; s.c = couverture(s.setup); s.snap = instantane(s.setup); } },
  draw(s, g, W, H) {
    const { setup, c, snap } = s;
    title(g, W, H, `${setup.P * setup.S} satellites (${setup.P} plans de ${setup.S}), ${setup.h} km, ${setup.inc}°`);
    // carte : cases vues par au moins un satellite, et satellites
    const { X, Y } = carte(g, { x: W * 0.05, y: H * 0.14, w: W * 0.55, h: H * 0.4 });
    const dw = (W * 0.55) / 36, dh = (H * 0.4) / 36;
    snap.lats.forEach((la, i) => snap.lons.forEach((lo, j) => {
      const n = snap.n[i][j];
      if (n > 0) { g.fillStyle = n >= 4 ? "rgba(111,220,140,0.55)" : n >= 2 ? "rgba(111,220,140,0.35)" : "rgba(111,220,140,0.18)"; g.fillRect(X(lo > 180 ? lo - 360 : lo) - dw / 2, Y(la) - dh / 2, dw, dh); }
    }));
    g.fillStyle = ACC;
    for (const [la, lo] of snap.sats) g.fillRect(X(lo) - 2, Y(la) - 2, 4, 4);
    // couverture selon la latitude
    const p = plot(g, { x: W * 0.69, y: H * 0.16, w: W * 0.27, h: H * 0.36 }, [-90, 90], [0, 100], { xLabel: "latitude (°)", yLabel: "couverture (%)", nx: 4, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v)) });
    p.line(c.parLat.map((q) => q.lat), c.parLat.map((q) => q.c1 * 100), CYAN, 3);
    // barres de couverture
    const bars: [string, number, string][] = [["≥ 1 satellite", c.c1, GREEN], ["≥ 2 satellites", c.c2, CYAN], ["≥ 4 satellites", c.c4, ORANGE]];
    bars.forEach(([lab, val, col], i) => {
      const y = H * 0.7 + i * H * 0.085, x0 = W * 0.25, w = W * 0.6;
      txt(g, H, lab, W * 0.05, y + H * 0.035, 0.04, "#e8f1f7", "left", 600);
      g.fillStyle = "#10222c"; g.fillRect(x0, y, w, H * 0.05);
      g.fillStyle = col; g.fillRect(x0, y, w * val, H * 0.05);
      txt(g, H, `${fix(val * 100, 1)} %`, x0 + w + W * 0.015, y + H * 0.038, 0.042, col, "left", 700);
    });
    txt(g, H, "carte : couverture instantanée (vert) et satellites (jaune)", W * 0.05, H * 0.6, 0.034, DIM);
  },
  readout(s) {
    const { setup, c } = s;
    const out: Reading[] = [
      { label: "Réglages", value: `${setup.P * setup.S} satellites (${setup.P} plans de ${setup.S}, déphasage ${setup.F % Math.max(1, setup.P)}), ${setup.h} km, ${setup.inc}° d'inclinaison, angle de visibilité minimal ${setup.eps}°` },
      { label: "Période orbitale", value: `${fix(c.periode / 60, 1)} min` },
      { label: "Demi-angle de l'empreinte", value: `${fix(c.lambda, 1)}° au centre de la Terre, soit ${fix(c.unSeul * 100, 2)} % de la surface pour un seul satellite` },
      { label: "Couverture par au moins 1 satellite", value: `${fix(c.c1 * 100, 1)} % de la surface (pondérée par l'aire)` },
      { label: "Couverture par au moins 2 satellites", value: `${fix(c.c2 * 100, 1)} %` },
      { label: "Couverture par au moins 4 satellites", value: `${fix(c.c4 * 100, 1)} % (nécessaire pour un positionnement)` },
      { label: "Nombre moyen de satellites visibles", value: fix(c.moyenne, 2) },
      { label: "Borne sans recouvrement", value: `${fix(c.maxTheorique * 100, 1)} % : si les empreintes ne se chevauchaient jamais ; efficacité ${fix(c.maxTheorique > 0 ? (c.c1 / c.maxTheorique) * 100 : 0, 0)} %` },
      { label: "Latitude maximale servie", value: `environ ${fix(Math.min(90, setup.inc + c.lambda), 0)}° (inclinaison plus demi-angle de l'empreinte)` },
    ];
    if (c.c1 < 0.5) out.push({ label: "Couverture faible", value: "moins de la moitié de la surface est vue : ajoute des satellites ou monte en altitude", warn: true });
    return out;
  },
});

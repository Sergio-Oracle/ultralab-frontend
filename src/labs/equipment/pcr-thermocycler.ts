import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { sci } from "../plot";
import { at, block, cyl, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { copies, cycleSeconds, ctFraction, effectiveEfficiency, PLATEAU, PRIMER, primerTm, type PcrIn } from "../sim/pcr";

const TUBES = 6;
const MAXC = 40;
const cold = new THREE.Color(COLORS.blue), warm = new THREE.Color(COLORS.amber), hot = new THREE.Color(COLORS.red);
const dark = new THREE.Color(0x16222c), glow = new THREE.Color(COLORS.green);

export const pcrThermocycler: Spec = {
  key: "pcr",
  name: "Thermocycleur PCR (série de dilutions)",
  lab: "biologie",
  blurb: "Six tubes dilués d'un facteur 10 amplifient un même fragment d'ADN, cycle après cycle (95 °C, hybridation, 72 °C). La fluorescence monte avec le nombre de copies ; la courbe donne le cycle seuil Ct de chaque tube.",
  experiment:
    "Avec une efficacité de 100 %, chaque tube dix fois plus dilué franchit le seuil 3,32 cycles plus tard (log₂ 10) : vérifie-le avec les Ct. Baisse l'efficacité : l'écart grandit. Monte la température d'hybridation au-delà de la température de fusion de l'amorce : plus rien ne s'amplifie.",
  size: [9.0, 3.2, 2.6],
  center: [-0.1, 1.4, 0],
  fit: 5.4,
  params: [
    { id: "logN0", label: "Copies initiales du tube 1", min: 5, max: 9, step: 1, value: 7, unit: "10^x" },
    { id: "cycles", label: "Nombre de cycles", min: 10, max: MAXC, step: 1, value: 30 },
    { id: "eff", label: "Efficacité par cycle", min: 50, max: 100, step: 5, value: 90, unit: "%" },
    { id: "len", label: "Longueur du fragment", min: 100, max: 3000, step: 100, value: 500, unit: "pb" },
    { id: "ta", label: "Température d'hybridation", min: 40, max: 70, step: 1, value: 55, unit: "°C" },
    { id: "speed", label: "Vitesse", min: 1, max: 10, step: 1, value: 3, unit: "cycles/s" },
  ],
  build(ctx: BuildCtx) {
    const { group, label } = ctx;
    const white = ctx.plastic(0xe9edef, 0.4);
    const shell = ctx.plastic(0x1f262b, 0.5);
    const IX = -2.6; // centre de l'appareil

    // --- thermocycleur : coffre blanc, bloc d'aluminium à puits, couvercle chauffant relevé
    group.add(at(roundedBox(ctx, 3.8, 0.95, 2.1, 0.12, white), IX, 0.475, 0));
    group.add(at(block(ctx, 3.3, 0.06, 1.1, ctx.metal(0xb4bcc2, 0.28)), IX, 0.97, -0.2));
    const lid = new THREE.Group();
    lid.add(at(roundedBox(ctx, 3.5, 0.18, 1.5, 0.06, white), 0, 0.09, 0.75), at(block(ctx, 3.0, 0.05, 1.0, ctx.metal(0x8d979d, 0.4)), 0, -0.01, 0.7));
    lid.position.set(IX, 1.0, -0.85);
    lid.rotation.x = -1.75; // relevé : les tubes sont accessibles
    group.add(lid);
    const led = ctx.track(new THREE.MeshStandardMaterial({ color: 0x2f6fd1, emissive: 0x2f6fd1, emissiveIntensity: 1.4 }));
    group.add(at(block(ctx, 3.0, 0.05, 0.04, led), IX, 0.88, 1.06));
    const lcd = display(ctx, 1.6, 0.46, 320, "#b9c7a4");
    at(lcd.mesh, IX - 0.85, 0.55, 1.056);
    group.add(lcd.mesh, at(block(ctx, 1.75, 0.58, 0.02, shell), IX - 0.85, 0.55, 1.035));
    // quatre boutons : cycles, hybridation, efficacité, longueur
    const KN: { id: string; label: string; x: number }[] = [
      { id: "cycles", label: "Cycles", x: 0.3 },
      { id: "ta", label: "T hybrid.", x: 0.78 },
      { id: "eff", label: "Efficacité", x: 1.26 },
      { id: "len", label: "Longueur", x: 1.74 },
    ];
    const knobs = KN.map((q) => at(knob(ctx, 0.15, 0.08), IX + q.x, 0.55, 1.05));
    group.add(...knobs);
    KN.forEach((q) => group.add(at(label(q.label, 0.13), IX + q.x, 0.27, 1.12)));

    // --- six tubes en barrette dans les puits : verre, liquide qui s'illumine, bouchon plat
    const glass = ctx.glass(0.22, 0xdff1f7);
    const tubeGeo = ctx.track(new THREE.CylinderGeometry(0.15, 0.1, 0.6, 18, 1, true));
    const liqGeo = ctx.track(new THREE.CylinderGeometry(0.115, 0.085, 1, 16));
    const liqMats = Array.from({ length: TUBES }, () => ctx.liquid(0x16222c, 0.92));
    const rack = new THREE.Group();
    const liqs = liqMats.map((m, i) => {
      const x = (i - 2.5) * 0.46;
      const t = new THREE.Mesh(tubeGeo, glass);
      t.position.set(x, 0.33, 0);
      t.renderOrder = 3;
      const l = new THREE.Mesh(liqGeo, m);
      l.scale.y = 0.34;
      l.position.set(x, 0.1 + 0.17, 0);
      const cap = at(cyl(ctx, 0.15, 0.15, 0.04, ctx.plastic(0xe9edef, 0.5), 16), x + 0.0, 0.65, 0);
      cap.rotation.z = 0.5; // bouchon ouvert, rabattu
      cap.position.x = x + 0.17;
      rack.add(t, l, cap, at(label(`${i + 1}`, 0.14), x, -0.07, 0.25));
      return l;
    });
    rack.position.set(IX, 0.98, -0.2);
    group.add(rack);

    // --- ordinateur : courbes de fluorescence par tube, seuil à 10⁹ copies
    const MX = 2.2;
    const frame = block(ctx, 4.1, 2.5, 0.12, shell);
    at(frame, MX, 1.85, 0);
    const scr = display(ctx, 3.9, 2.3, 1024, "#0b1822");
    at(scr.mesh, MX, 1.85, 0.065);
    group.add(frame, scr.mesh, at(block(ctx, 0.35, 0.8, 0.14, ctx.metal(0x9aa5ab, 0.4)), MX, 0.4, -0.05), at(block(ctx, 1.9, 0.06, 1.0, ctx.metal(0x9aa5ab, 0.4)), MX, 0.03, 0.05));

    let p: PcrIn = { logN0: 7, cycles: 30, efficiency: 0.9, length: 500, anneal: 55 };
    let curves: number[][] = [];
    let speed = 3;
    let clock = 0;
    let c = 0;
    let temp = 95;
    let sinceDraw = 1;
    const colorOf = (i: number) => `hsl(${Math.round((0.48 - i * 0.045) * 360)} 70% 58%)`;
    const draw = () => {
      scr.draw((g, W, H) => {
        const x0 = 90, x1 = W - 40, y0 = H - 90, y1 = 70;
        const X = (cc: number) => x0 + (cc / MAXC) * (x1 - x0);
        const Y = (n: number) => y0 - (Math.min(13, Math.max(0, Math.log10(Math.max(1, n)))) / 13) * (y0 - y1);
        g.strokeStyle = "#2c4a5e";
        g.lineWidth = 1.5;
        g.fillStyle = "#8fa5b6";
        g.font = "600 24px system-ui, sans-serif";
        g.textAlign = "center";
        for (let cc = 0; cc <= MAXC; cc += 10) { g.beginPath(); g.moveTo(X(cc), y1); g.lineTo(X(cc), y0); g.stroke(); g.fillText(String(cc), X(cc), y0 + 32); }
        g.fillText("cycles", (x0 + x1) / 2, y0 + 66);
        g.textAlign = "right";
        for (let e = 0; e <= 12; e += 3) { g.beginPath(); g.moveTo(x0, Y(10 ** e)); g.lineTo(x1, Y(10 ** e)); g.stroke(); g.fillText(`10^${e}`, x0 - 10, Y(10 ** e) + 8); }
        g.textAlign = "left";
        g.fillText("copies (échelle log) — seuil 10⁹", x0, 40);
        g.strokeStyle = "#fab40e";
        g.setLineDash([10, 8]);
        g.beginPath(); g.moveTo(x0, Y(1e9)); g.lineTo(x1, Y(1e9)); g.stroke();
        g.setLineDash([]);
        curves.forEach((cv, i) => {
          g.strokeStyle = colorOf(i);
          g.lineWidth = 3.5;
          g.beginPath();
          cv.forEach((n, cc) => (cc ? g.lineTo(X(cc), Y(n)) : g.moveTo(X(cc), Y(n))));
          g.stroke();
        });
        g.strokeStyle = "rgba(255,255,255,.7)";
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(X(c), y1); g.lineTo(X(c), y0); g.stroke();
      });
    };
    const drawLcd = () =>
      lcd.draw((g, W, H) => {
        lcdText(g, W, H, `${temp}`, "°C", `cycle ${Math.floor(c)}/${p.cycles}`);
      });
    const show = () => {
      const i = c >= p.cycles ? p.cycles : Math.floor(c);
      const fr = c - i;
      liqs.forEach((_, k) => {
        const a = curves[k][i];
        const b = curves[k][Math.min(i + 1, p.cycles)];
        const logN = Math.log10(a) + (Math.log10(b) - Math.log10(a)) * (i >= p.cycles ? 0 : fr);
        const s = Math.min(1, Math.max(0, logN / 13));
        liqMats[k].color.copy(dark).lerp(glow, s);
        liqMats[k].emissive.copy(glow).multiplyScalar(0.7 * s);
      });
      const ph = c - Math.floor(c);
      temp = ph < 0.33 ? 95 : ph < 0.66 ? p.anneal : 72;
      const target = temp <= 60 ? cold : temp < 80 ? warm : hot;
      led.color.copy(target);
      led.emissive.copy(target);
    };
        return {
      handles: [
        ...KN.map((q, i) => ({
          id: q.id,
          label: `Bouton « ${q.label} » : tourne-le pour régler`,
          parts: [knobs[i]],
          param: q.id,
          track: () => [new THREE.Vector3(IX + q.x, 0.55, 1.05), new THREE.Vector3(IX + q.x + 1, 0.55, 1.05)] as [THREE.Vector3, THREE.Vector3],
          reach: 0.8,
        })),
        {
          id: "tubes",
          label: "Barrette de tubes : touche-la pour changer la quantité initiale d'ADN",
          parts: [rack],
          param: "logN0",
          track: () => [new THREE.Vector3(), new THREE.Vector3(1, 0, 0)] as [THREE.Vector3, THREE.Vector3],
          press: (v: Values) => (v.logN0 >= 9 ? 5 : v.logN0 + 1),
        },
      ],
      apply(v: Values) {
        p = { logN0: v.logN0, cycles: v.cycles, efficiency: v.eff / 100, length: v.len, anneal: v.ta };
        speed = v.speed;
        curves = Array.from({ length: TUBES }, (_, i) => copies({ ...p, logN0: Math.max(0, p.logN0 - i) }));
        c = Math.min(c, p.cycles);
        knobs.forEach((k, i) => {
          const spec = KN[i].id;
          const ps = { cycles: [10, MAXC], ta: [40, 70], eff: [50, 100], len: [100, 3000] }[spec]!;
          setKnob(k, (v[spec] - ps[0]) / (ps[1] - ps[0]));
        });
        show();
        draw();
        drawLcd();
      },
      tick(dt) {
        clock += dt * speed;
        c = Math.min(clock, p.cycles);
        if (clock > p.cycles + 4) clock = 0; // pause en fin de réaction, puis recommence
        show();
        sinceDraw += dt;
        if (sinceDraw > 0.1) {
          sinceDraw = 0;
          draw();
          drawLcd();
        }
      },
      readout() {
        const tm = primerTm(PRIMER);
        const e = effectiveEfficiency(p);
        const cts = curves.map((cv) => ctFraction(cv));
        const theo = e > 0 ? Math.log2(10) / Math.log2(1 + e) : null;
        const diffs: number[] = [];
        for (let i = 0; i < TUBES - 1; i++) if (cts[i] !== null && cts[i + 1] !== null && p.logN0 - i - 1 >= 0) diffs.push(cts[i + 1]! - cts[i]!);
        const meas = diffs.length ? diffs.reduce((s, x) => s + x, 0) / diffs.length : null;
        const final = curves[0][p.cycles];
        const whole = (p.cycles * cycleSeconds(p)) / 60;
        const spec = p.anneal < tm - 10;
        return [
          { label: "Cycle en cours", value: `${Math.floor(c)} / ${p.cycles} · bloc à ${temp} °C` },
          { label: "Tm de l'amorce (règle de Wallace) / hybridation", value: `${tm} °C / ${p.anneal} °C${p.anneal > tm ? " — trop chaud, les amorces ne se fixent pas" : spec ? " — trop froid, amplification non spécifique possible" : ""}`, warn: p.anneal > tm || spec },
          { label: "Copies finales (tube 1)", value: `${sci(final)}${final >= PLATEAU * 0.5 ? " — plateau atteint" : ""}`, warn: final >= PLATEAU * 0.5 },
          { label: "Multiplication (tube 1)", value: `× ${sci(final / Math.pow(10, p.logN0))}` },
          { label: "Ct (cycle où 10⁹ copies sont dépassées)", value: cts.map((x) => (x === null ? "—" : x.toFixed(1))).join(" · ") },
          { label: "Écart de Ct entre tubes (÷10) mesuré / théorique", value: `${meas === null ? "—" : meas.toFixed(2)} / ${theo === null ? "—" : theo.toFixed(2)} cycles` },
          { label: "Durée de la réaction", value: `${whole.toFixed(0)} min` },
        ];
      },
    };
  },
};

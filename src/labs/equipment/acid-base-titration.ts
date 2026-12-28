import * as THREE from "three";
import { COLORS, rod, type BuildCtx, type Reading, type Spec, type Values } from "../kit";
import { bossArm, display, feet, glassProfile, knob, lathe, retortStand, ringClamp, roundedBox } from "../parts";
import { dynLine, plotFrame, sphere } from "../plot";
import { FAULTS, INSTRUMENTS, compatible, exemplar, format, measure, normalizedError, propagate, rng, withFaults } from "../sim/metrology";
import { ACIDS, equivalence, indicatorColor, INDICATORS, pH, volumeAt, type Titration } from "../sim/titration";

const VMAX = 60; // volume maximal de la burette (mL)
// Écran d'acquisition (courbe pH = f(volume)) : repère en unités du modèle (1 unité ≈ 1 dm)
const SX = 3.35, SY = 3.0, SW = 4.7, SH = 3.7; // centre et taille de l'écran
const PX0 = 1.55, PX1 = 5.15, PY0 = 1.55, PY1 = 4.2;
const px = (v: number) => PX0 + (v / VMAX) * (PX1 - PX0);
const py = (ph: number) => PY0 + (Math.min(14, Math.max(0, ph)) / 14) * (PY1 - PY0);
// Montage : l'axe de la burette est en x = AX
const AX = -2.4;
const TIP = 2.55; // pointe de la burette
const GRAD_BOTTOM = TIP + 0.75; // trait « 60 mL »
const GRAD_LEN = 3.0;
const TOP = GRAD_BOTTOM + GRAD_LEN; // trait « 0 mL »
const FLASK_Y = 0.44; // fond de l'Erlenmeyer (sur l'agitateur)
const rIn = (h: number) => 0.71 + (0.17 - 0.71) * Math.min(1, Math.max(0, (h - 0.12) / 1.13)); // rayon intérieur du cône à la hauteur h

export const acidBaseTitration: Spec = {
  key: "dosage",
  name: "Dosage acide-base (burette)",
  lab: "chimie",
  blurb: "Un acide dosé par de la soude, avec un indicateur coloré. Le pH est calculé exactement (bilan de charges), pas par formules simplifiées ; la courbe est tracée sur l'écran de l'ordinateur d'acquisition.",
  experiment:
    "Dose l'acide éthanoïque avec la phénolphtaléine : le virage tombe à l'équivalence. Refais-le avec l'hélianthine : de combien se trompe-t-on ? Au demi-équivalent, le pH vaut le pKa : vérifie-le. Essaie l'acide cyanhydrique : pourquoi le saut de pH est-il si faible ?",
  size: [10.4, 7.3, 2.4],
  center: [0.55, 3.65, 0],
  fit: 5.2,
  params: [
    { id: "acid", label: "Acide dosé", min: 0, max: ACIDS.length - 1, step: 1, value: 2, options: ACIDS.map((a) => a.name) },
    { id: "ca", label: "Concentration de l'acide", min: 0.05, max: 0.2, step: 0.01, value: 0.1, unit: "mol/L" },
    { id: "va", label: "Volume d'acide prélevé", min: 10, max: 25, step: 1, value: 25, unit: "mL" },
    { id: "cb", label: "Concentration de la soude", min: 0.1, max: 0.2, step: 0.01, value: 0.1, unit: "mol/L" },
    { id: "ind", label: "Indicateur coloré", min: 0, max: INDICATORS.length - 1, step: 1, value: 2, options: INDICATORS.map((i) => `${i.name} (${i.lo}–${i.hi})`) },
    { id: "v", label: "Volume de soude versé", min: 0, max: VMAX, step: 0.1, value: 20, unit: "mL" },
    { id: "defaut", label: "Manipulation", min: 0, max: 3, step: 1, value: 0, options: ["Soignée", "Bulle dans la burette", "Pipette non rincée", "pH-mètre non étalonné"] },
  ],
  build(ctx: BuildCtx) {
    const { group } = ctx;
    const glass = ctx.glass(0.2);
    const white = ctx.plastic(0xe6eaec, 0.4);

    // --- paillasse : agitateur magnétique
    const stirrer = roundedBox(ctx, 2.1, 0.4, 2.1, 0.1, white);
    stirrer.position.set(AX, 0.2, 0);
    const plate = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.92, 0.92, 0.035, 40)), ctx.metal(0xb8c0c5, 0.35));
    plate.position.set(AX, 0.4 + 0.0175, 0);
    const k = knob(ctx, 0.13, 0.07);
    k.position.set(AX + 0.55, 0.2, 1.05);
    const led = new THREE.Mesh(ctx.track(new THREE.CircleGeometry(0.035, 12)), ctx.track(new THREE.MeshBasicMaterial({ color: 0x4cdc7a, toneMapped: false })));
    led.position.set(AX - 0.55, 0.2, 1.055);
    group.add(stirrer, plate, k, led, feet(ctx, 1.7, 1.7, 0, AX));

    // --- potence + noix + pince de burette
    const stand = retortStand(ctx, -4.0, 0, 7.3, { w: 1.7, d: 1.6 });
    group.add(stand);
    const rodPos = stand.userData.rod as THREE.Vector3;
    const clampY = TOP - 1.0;
    const arm = bossArm(ctx, new THREE.Vector3(rodPos.x, clampY, rodPos.z), new THREE.Vector3(AX - 0.16, clampY, 0));
    group.add(arm.group, ringClamp(ctx, AX, clampY, 0.13));
    const arm2 = bossArm(ctx, new THREE.Vector3(rodPos.x, clampY - 1.5, rodPos.z), new THREE.Vector3(AX - 0.16, clampY - 1.5, 0));
    group.add(arm2.group, ringClamp(ctx, AX, clampY - 1.5, 0.13));

    // --- burette graduée
    const buretteOuter: [number, number][] = [[0.022, TIP], [0.045, TIP + 0.2], [0.1, TIP + 0.52], [0.13, TIP + 0.75], [0.13, TOP + 0.35]];
    const burette = lathe(ctx, glassProfile(buretteOuter, 0.022), glass, 32);
    burette.position.set(AX, 0, 0);
    burette.renderOrder = 3;
    const tex = ctx.canvas(160, 1024, (g) => {
      g.clearRect(0, 0, 160, 1024);
      g.strokeStyle = "#0f3b52";
      g.fillStyle = "#0f3b52";
      g.font = "600 30px system-ui, sans-serif";
      g.textAlign = "left";
      const y0 = 22, y1 = 1002;
      for (let m = 0; m <= VMAX; m++) {
        const y = y0 + ((y1 - y0) * m) / VMAX;
        const len = m % 10 === 0 ? 70 : m % 5 === 0 ? 52 : 34;
        g.lineWidth = m % 10 === 0 ? 4 : 2.5;
        g.beginPath();
        g.moveTo(50, y);
        g.lineTo(50 + len, y);
        g.stroke();
        if (m % 10 === 0) g.fillText(String(m), 8, y + 10);
      }
    });
    const gradMat = ctx.track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    const grads = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.136, 0.136, GRAD_LEN * 1.02, 24, 1, true, -0.62, 1.24)), gradMat);
    grads.position.set(AX, GRAD_BOTTOM + GRAD_LEN / 2, 0);
    grads.renderOrder = 4;
    // robinet à clé de PTFE
    const cockBody = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 20)), glass);
    cockBody.rotation.x = Math.PI / 2;
    cockBody.position.set(AX, TIP + 0.5, 0);
    const key = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 16)), ctx.plastic(0xf2f4f5, 0.3));
    key.rotation.x = Math.PI / 2;
    key.position.set(AX, TIP + 0.5, 0.06);
    const handle = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.34, 0.07, 0.07)), ctx.plastic(COLORS.amber, 0.4));
    handle.position.set(AX + 0.12, TIP + 0.5, 0.33);
    group.add(burette, grads, cockBody, key, handle);

    // --- liquides : soude dans la burette, solution dans l'Erlenmeyer
    const burLiq = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.103, 0.103, 1, 24)), ctx.liquid(0xc7dff0, 0.55));
    burLiq.renderOrder = 1;
    const liqMat = ctx.liquid(0xe6f1f8, 0.82);
    const liq = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.4, 0.71, 1, 40)), liqMat);
    liq.renderOrder = 1;
    const meniscus = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.104, 0.009, 8, 28)), ctx.plastic(0x2a6f8f, 0.3));
    meniscus.rotation.x = Math.PI / 2;
    group.add(burLiq, liq, meniscus);

    // --- Erlenmeyer
    const flaskOuter: [number, number][] = [[0, 0], [0.64, 0], [0.75, 0.05], [0.745, 0.12], [0.2, 1.25], [0.2, 1.62], [0.27, 1.65], [0.27, 1.7]];
    const flask = lathe(ctx, glassProfile(flaskOuter, 0.03), glass, 48);
    flask.position.set(AX, FLASK_Y, 0);
    flask.renderOrder = 3;
    const bar = new THREE.Mesh(ctx.track(new THREE.CapsuleGeometry(0.05, 0.3, 4, 10)), ctx.plastic(0xf5f7f8, 0.3));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(AX, FLASK_Y + 0.1, 0);
    group.add(flask, bar);

    // --- goutte qui tombe
    const drop = sphere(ctx, 0.035, ctx.liquid(0xd6e8f4, 0.9));
    drop.visible = false;
    group.add(drop);

    // --- pH-mètre et électrode
    const phBody = roundedBox(ctx, 1.5, 0.62, 1.1, 0.08, white);
    phBody.position.set(-0.45, 0.31, 0.3);
    const lcd = display(ctx, 1.12, 0.42, 256, "#b9c7a4");
    lcd.mesh.position.set(-0.45, 0.4, 0.3 + 0.55 + 0.002);
    lcd.mesh.rotation.x = -0.12;
    const bezel = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(1.2, 0.5, 0.02)), ctx.plastic(0x1b2126, 0.5));
    bezel.position.set(-0.45, 0.4, 0.3 + 0.55 - 0.004);
    group.add(phBody, bezel, lcd.mesh, feet(ctx, 1.2, 0.8, 0, -0.45, 0.3));
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14)), ctx.plastic(i === 0 ? 0x2f7fb8 : 0x8a949a, 0.45));
      b.rotation.x = Math.PI / 2;
      b.position.set(-0.75 + i * 0.3, 0.1, 0.3 + 0.555);
      group.add(b);
    }
    const eBulb = new THREE.Vector3(AX + 0.12, FLASK_Y + 0.3, 0.0);
    const eHead = new THREE.Vector3(AX + 0.2, 3.2, 0.04);
    const eBody = rod(eBulb, eHead, 0.045, ctx.glass(0.45, 0xbcd7e3));
    const eCap = rod(eBulb.clone().lerp(eHead, 0.8), eHead, 0.06, ctx.plastic(0x15191c, 0.5));
    const cable = new THREE.Mesh(
      ctx.track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([eHead, new THREE.Vector3(-1.8, 3.55, 0.15), new THREE.Vector3(-1.0, 3.1, 0.4), new THREE.Vector3(-0.55, 1.6, 0.45), new THREE.Vector3(-0.35, 0.62, 0.35)]), 48, 0.022, 8)),
      ctx.plastic(0x101417, 0.7),
    );
    group.add(eBody, eCap, cable);

    // --- ordinateur d'acquisition : écran, pied, base
    const housing = roundedBox(ctx, SW + 0.3, SH + 0.3, 0.22, 0.07, ctx.plastic(0x1a2026, 0.45));
    housing.position.set(SX, SY, 0);
    const neck = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.34, 1.2, 0.14)), ctx.metal(0x9aa5ab, 0.35));
    neck.position.set(SX, 0.7, -0.05);
    const baseM = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(1.8, 0.07, 1.0)), ctx.metal(0x9aa5ab, 0.35));
    baseM.position.set(SX, 0.035, 0);
    const scr = display(ctx, SW, SH, 1024, "#07141d");
    scr.mesh.position.set(SX, SY, 0.115);
    const tx = (x: number) => ((x - (SX - SW / 2)) / SW) * 1024;
    const ty = (y: number) => (1 - (y - (SY - SH / 2)) / SH) * (1024 * (SH / SW));
    scr.draw((g) => {
      g.fillStyle = "#8fa5b6";
      g.font = "600 30px system-ui, sans-serif";
      g.textAlign = "left";
      g.fillText("Dosage pH-métrique", tx(SX - SW / 2) + 30, ty(SY + SH / 2) + 52);
      g.font = "500 24px system-ui, sans-serif";
      g.fillStyle = "#6f8799";
      for (const [ph, t] of [[0, "0"], [7, "7"], [14, "14"]] as const) g.fillText(`pH ${t}`, tx(PX0) - 105, ty(py(ph)) + 8);
      g.textAlign = "center";
      for (const v of [0, 20, 40, 60]) g.fillText(`${v}`, tx(px(v)), ty(PY0) + 38);
      g.fillText("volume de soude versé (mL)", tx((PX0 + PX1) / 2), ty(PY0) + 74);
    });
    group.add(housing, neck, baseM, scr.mesh);
    const plot = new THREE.Group();
    plot.position.z = 0.125;
    plot.add(plotFrame(ctx, PX0, PY0, PX1, PY1, 6, 7));
    const curve = dynLine(ctx, 241, COLORS.teal);
    const eq = dynLine(ctx, 2, COLORS.amber, 0.8);
    const zoneLo = dynLine(ctx, 2, COLORS.slate, 0.5);
    const zoneHi = dynLine(ctx, 2, COLORS.slate, 0.5);
    const dot = sphere(ctx, 0.07, ctx.track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
    plot.add(curve.line, eq.line, zoneLo.line, zoneHi.line, dot);
    group.add(plot);

    let t: Titration = { acid: 2, ca: 0.1, va: 25, cb: 0.1 };
    let ind = 2, v = 0, fault = 0;
    let flow = 0; // temps restant pendant lequel la burette goutte (après un changement de volume)
    let dropY = TIP;
    let dropV = 0;
    const setGeo = (m: THREE.Mesh, g: THREE.BufferGeometry) => {
      m.geometry.dispose();
      m.geometry = g;
    };
    return {
      apply(vals: Values) {
        const prevV = v;
        t = { acid: vals.acid, ca: vals.ca, va: vals.va, cb: vals.cb };
        ind = vals.ind;
        fault = vals.defaut ?? 0;
        v = vals.v;
        if (Math.abs(v - prevV) > 1e-9) flow = 1.4;
        curve.set(Array.from({ length: 241 }, (_, i) => [px((i / 240) * VMAX), py(pH(t, (i / 240) * VMAX))]));
        const ve = equivalence(t);
        eq.set([[px(Math.min(ve, VMAX)), PY0], [px(Math.min(ve, VMAX)), PY1]], 0.01);
        const I = INDICATORS[ind];
        zoneLo.set([[PX0, py(I.lo)], [PX1, py(I.lo)]], 0.01);
        zoneHi.set([[PX0, py(I.hi)], [PX1, py(I.hi)]], 0.01);
        const ph = pH(t, v);
        dot.position.set(px(v), py(ph), 0.02);
        // burette : le niveau baisse avec le volume versé
        const level = TOP - (v / VMAX) * GRAD_LEN;
        const bot = TIP + 0.06;
        burLiq.scale.y = Math.max(0.001, level - bot);
        burLiq.position.set(AX, bot + burLiq.scale.y / 2, 0);
        meniscus.position.set(AX, level, 0);
        // Erlenmeyer : le niveau monte avec le volume total
        const hL = 0.3 + (Math.min(85, t.va + v) / 85) * 0.75;
        const h = hL - 0.05;
        setGeo(liq, new THREE.CylinderGeometry(rIn(hL), 0.7, h, 40));
        liq.position.set(AX, FLASK_Y + 0.05 + h / 2, 0);
        liqMat.color.setHex(indicatorColor(ind, ph));
        // afficheur du pH-mètre
        lcd.draw((g, W, H) => {
          g.fillStyle = "#1e2a1a";
          g.textAlign = "right";
          g.font = `700 ${Math.round(H * 0.62)}px ui-monospace, Menlo, monospace`;
          g.fillText(ph.toFixed(2), W - 56, H * 0.66);
          g.font = `600 ${Math.round(H * 0.24)}px system-ui, sans-serif`;
          g.textAlign = "left";
          g.fillText("pH", W - 50, H * 0.66);
          g.font = `500 ${Math.round(H * 0.17)}px system-ui, sans-serif`;
          g.fillText("25,0 °C", 14, H * 0.92);
          g.fillText("AUTO", 14, H * 0.2);
        });
      },
      handles: [
        {
          id: "robinet",
          label: "Robinet de la burette : tire le levier vers le bas pour verser, vers le haut pour reprendre",
          parts: [handle, key],
          param: "v",
          // glisser vers le bas verse de la soude : 60 mL sur environ 4 unités de glissé
          track: () => [new THREE.Vector3(AX + 0.12, TIP + 0.5, 0.33), new THREE.Vector3(AX + 0.12, TIP + 0.5 - 4.2, 0.33)],
          ends: [0, VMAX],
        },
      ],
      tick(dt) {
        bar.rotation.y += dt * 14; // l'agitateur tourne en permanence
        // le levier du robinet se met en travers du tube pendant que la burette coule, puis se referme
        handle.rotation.z = (-Math.PI / 2) * Math.min(1, Math.max(0, flow) / 0.4);
        handle.position.set(AX + 0.12 * Math.cos(handle.rotation.z), TIP + 0.5 + 0.12 * Math.sin(handle.rotation.z), 0.33); // pivote autour de l'axe de la clé
        if (flow > 0) {
          flow -= dt;
          drop.visible = true;
          dropV += 7 * dt;
          dropY -= dropV * dt;
          const hL = FLASK_Y + 0.3 + (Math.min(85, t.va + v) / 85) * 0.75;
          if (dropY < hL) {
            dropY = TIP;
            dropV = 0;
          }
          drop.position.set(AX, dropY, 0);
        } else drop.visible = false;
      },
      readout() {
        const ph = pH(t, v);
        const I = INDICATORS[ind];
        const ve = equivalence(t);
        const mid = (I.lo + I.hi) / 2;
        const vir = volumeAt(t, mid, VMAX);
        const err = vir === null ? null : ((vir - ve) / ve) * 100;
        const jump = pH(t, ve * 1.01) - pH(t, ve * 0.99);
        // chaîne de mesure réaliste : burette, pipette jaugée, pH-mètre (exemplaires fixes), erreurs de manipulation choisies
        const faults = [fault === 1 ? FAULTS.bubble(0.4) : null].filter((f) => f !== null);
        const rand = rng(Math.round(v * 20) * 7 + fault * 1009 + t.acid);
        const tReal: Titration = fault === 2 ? { ...t, ca: FAULTS.unrinsedPipette(0.04).apply(t.ca) } : t;
        const phBias = fault === 3 ? { offset: 0.32, gain: -0.015 } : exemplar(INSTRUMENTS.phmetre, 5);
        const phRead = measure(pH(tReal, v), INSTRUMENTS.phmetre, phBias, rand);
        const vRead = measure(withFaults(v, faults), INSTRUMENTS.burette, exemplar(INSTRUMENTS.burette, 3), rand);
        const virReal = volumeAt(tReal, mid, VMAX);
        const extra: Reading[] = [
          { label: "Volume lu à la burette", value: format(vRead.value, vRead.U, "mL") },
          { label: "pH lu au pH-mètre", value: phRead.text.replace(/ ?$/, ""), warn: fault === 3 },
        ];
        if (virReal !== null && t.va > 0) {
          const ve = measure(withFaults(virReal, faults), INSTRUMENTS.burette, exemplar(INSTRUMENTS.burette, 3), rand);
          const va = measure(t.va, { ...INSTRUMENTS.pipette10, resolution: 0.01, digits: 2 }, exemplar(INSTRUMENTS.pipette10, 4), rand);
          // Ca = Cb·Ve / Va ; Cb connue à 0,5 % (fiole jaugée)
          const r = propagate((cb, vb, vp) => (cb * vb) / vp, [t.cb, ve.value, va.value], [0.005 * t.cb, ve.u, va.u]);
          const U = 2 * r.u;
          const En = normalizedError(r.y, U, t.ca, 0);
          extra.push({ label: "Concentration déduite Cb·Ve/Va", value: format(r.y, U, "mol/L") });
          extra.push({
            label: "Accord avec la solution préparée",
            value: compatible(r.y, U, t.ca, 0) ? `compatible (En = ${En.toFixed(2).replace(".", ",")})` : `incompatible (En = ${En.toFixed(1).replace(".", ",")}) — cherche une erreur de manipulation`,
            warn: !compatible(r.y, U, t.ca, 0),
          });
        }
        const zone = ph < I.lo ? "teinte acide" : ph > I.hi ? "teinte basique" : "dans la zone de virage";
        return [
          { label: "pH de la solution", value: `${ph.toFixed(2)} (${zone})` },
          { label: "Volume équivalent théorique Ca·Va/Cb", value: `${ve.toFixed(2)} mL${ve > VMAX ? " — hors burette" : ""}`, warn: ve > VMAX },
          { label: "pH à l'équivalence", value: pH(t, ve).toFixed(2) },
          { label: "Saut de pH pour ±1 % du volume équivalent", value: `${jump.toFixed(2)} unité${jump >= 2 ? "s" : ""}`, warn: jump < 2 },
          { label: `Virage de l'indicateur (pH ${mid.toFixed(1)})`, value: vir === null ? "jamais avant 60 mL" : `${vir.toFixed(2)} mL`, warn: vir === null },
          ...extra,
          { label: "Erreur sur le volume équivalent", value: err === null ? "—" : `${err >= 0 ? "+" : ""}${err.toFixed(1)} %${Math.abs(err) > 2 ? " — indicateur mal choisi" : ""}`, warn: err === null || Math.abs(err) > 2 },
        ];
      },
    };
  },
};

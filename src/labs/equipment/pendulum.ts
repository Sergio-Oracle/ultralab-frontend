import * as THREE from "three";
import { rod, type BuildCtx, type Spec, type Values } from "../kit";
import { bossArm, display, feet, retortStand, roundedBox } from "../parts";
import { dynLine, sphere } from "../plot";
import { exactPeriod, PendulumRun, PLANETS, smallAnglePeriod } from "../sim/pendulum";

const TRAIL = 90;
const RP = 3.3; // rayon du rapporteur
const STAND_X = -3.4;
export const pendulum: Spec = {
  key: "pendule",
  name: "Pendule simple",
  lab: "physique",
  blurb: "Une masse au bout d'un fil. L'équation du mouvement est intégrée sans approximation (Runge-Kutta d'ordre 4) et la période est mesurée sur le mouvement lui-même.",
  experiment:
    "À 5° la période mesurée colle à 2π√(L/g). Monte l'amplitude à 90° puis 120° : de combien la formule des petits angles se trompe-t-elle ? Change de planète : la période ne dépend pas de la masse, mais de g. Ajoute du frottement et suis l'énergie.",
  size: [9.0, 5.4, 1.6],
  center: [-0.1, 2.7, 0],
  fit: 5.0,
  params: [
    { id: "L", label: "Longueur du fil", min: 0.2, max: 3, step: 0.1, value: 1, unit: "m" },
    { id: "planet", label: "Astre", min: 0, max: PLANETS.length - 1, step: 1, value: 0, options: PLANETS.map((p) => `${p.name} (g = ${p.g})`) },
    { id: "theta", label: "Amplitude de départ", min: 5, max: 120, step: 5, value: 60, unit: "°" },
    { id: "damping", label: "Frottement", min: 0, max: 1, step: 0.05, value: 0, unit: "s⁻¹" },
    { id: "speed", label: "Vitesse du temps", min: 0.25, max: 2, step: 0.25, value: 1, unit: "×" },
  ],
  build(ctx: BuildCtx) {
    const { group } = ctx;
    // --- potence : socle en fonte, tige chromée, noix et bras horizontal dont la hauteur suit la longueur du fil
    const stand = retortStand(ctx, STAND_X, 0, 5.2, { w: 1.7, d: 1.3 });
    group.add(stand);
    const rodPos = stand.userData.rod as THREE.Vector3;
    const boss = bossArm(ctx, new THREE.Vector3(rodPos.x, 3, rodPos.z), new THREE.Vector3(0.3, 3, 0));
    group.add(boss.group);
    const clamp = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.16, 0.14, 0.16)), ctx.metal(0x2b3035, 0.5));
    group.add(clamp);

    // --- tout ce qui est repéré par rapport au point d'attache : rapporteur, fil, masse
    const rig = new THREE.Group();
    group.add(rig);
    // rapporteur en acrylique transparent : 0° en bas, graduations tous les 5°
    const tex = ctx.canvas(1024, 1024, (g) => {
      g.clearRect(0, 0, 1024, 1024);
      g.fillStyle = "rgba(220,238,246,0.16)";
      g.beginPath();
      g.arc(512, 512, 506, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(235,246,250,0.85)";
      g.fillStyle = "rgba(235,246,250,0.95)";
      g.font = "600 30px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.beginPath();
      g.arc(512, 512, 500, 0, Math.PI * 2);
      g.lineWidth = 3;
      g.stroke();
      for (let a = -150; a <= 150; a += 5) {
        const r = (a * Math.PI) / 180;
        const len = a % 10 === 0 ? 34 : 18;
        g.lineWidth = a % 10 === 0 ? 3 : 2;
        g.beginPath();
        g.moveTo(512 + Math.sin(r) * 500, 512 + Math.cos(r) * 500);
        g.lineTo(512 + Math.sin(r) * (500 - len), 512 + Math.cos(r) * (500 - len));
        g.stroke();
        if (a % 30 === 0 && a !== 0) g.fillText(`${Math.abs(a)}°`, 512 + Math.sin(r) * 436, 512 + Math.cos(r) * 436);
      }
      g.fillText("0°", 512, 512 + 436);
    });
    const proto = new THREE.Mesh(ctx.track(new THREE.PlaneGeometry(RP * 2, RP * 2)), ctx.track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })));
    proto.position.z = -0.14;
    proto.renderOrder = 2;
    const wire = rod(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0.012, ctx.plastic(0xe9e3d0, 0.7));
    const bob = sphere(ctx, 0.17, ctx.metal(0xc99a3e, 0.25));
    const trail = dynLine(ctx, TRAIL, 0xf0b24a, 0.45);
    const vertical = dynLine(ctx, 2, 0xe6f1f8, 0.35);
    const mark = [sphere(ctx, 0.05, ctx.plastic(0xe5604d, 0.4)), sphere(ctx, 0.05, ctx.plastic(0xe5604d, 0.4))];
    rig.add(proto, wire, bob, trail.line, vertical.line, ...mark);

    // --- chronomètre numérique
    const chrono = roundedBox(ctx, 1.5, 0.5, 0.9, 0.08, ctx.plastic(0x2a3138, 0.5));
    chrono.position.set(3.7, 0.25, 0.4);
    const lcd = display(ctx, 1.2, 0.34, 256, "#b9c7a4");
    lcd.mesh.position.set(3.7, 0.28, 0.4 + 0.45 + 0.002);
    group.add(chrono, lcd.mesh, feet(ctx, 1.2, 0.6, 0, 3.7, 0.4));

    let run = new PendulumRun(1, 9.81, 1, 0);
    let held = false; // la masse est tenue à la main : le mouvement est figé
    let key = "";
    let speed = 1;
    let e0 = 1;
    let sinceLcd = 1;
    const pts: [number, number][] = [];
    const drawLcd = () =>
      lcd.draw((g, W, H) => {
        const T = run.measuredPeriod;
        g.fillStyle = "#1e2a1a";
        g.textAlign = "right";
        g.font = `700 ${Math.round(H * 0.5)}px ui-monospace, Menlo, monospace`;
        g.fillText(T === null ? "--.---" : T.toFixed(3), W - 48, H * 0.62);
        g.font = `600 ${Math.round(H * 0.22)}px system-ui, sans-serif`;
        g.textAlign = "left";
        g.fillText("s", W - 40, H * 0.62);
        g.font = `500 ${Math.round(H * 0.18)}px system-ui, sans-serif`;
        g.fillText(`T mesurée · ${run.periods.length} osc.`, 14, H * 0.9);
      });
    const place = () => {
      const x = run.L * Math.sin(run.theta);
      const y = -run.L * Math.cos(run.theta);
      bob.position.set(x, y, 0);
      rod(new THREE.Vector3(), new THREE.Vector3(x, y, 0), 0.012, wire.material as THREE.Material, wire);
      pts.push([x, y]);
      if (pts.length > TRAIL) pts.shift();
      trail.set(pts);
    };
    return {
      apply(v: Values) {
        const g = PLANETS[v.planet].g;
        const th = (v.theta * Math.PI) / 180;
        speed = v.speed;
        const k = `${v.L}|${v.planet}|${v.theta}|${v.damping}`;
        if (k !== key) {
          key = k;
          run = new PendulumRun(v.L, g, th, v.damping);
          e0 = run.energy;
          pts.length = 0;
          // la noix monte ou descend : la masse reste juste au-dessus de la table
          const py = v.L + 0.6;
          rig.position.y = py;
          proto.scale.setScalar((v.L + 0.3) / RP); // le rapporteur épouse la course de la masse, sans passer sous la table
          rod(new THREE.Vector3(rodPos.x, py, rodPos.z), new THREE.Vector3(0.3, py, 0), 0.03, boss.arm.material as THREE.Material, boss.arm);
          boss.boss.position.set(rodPos.x, py, rodPos.z);
          clamp.position.set(0, py, 0);
          vertical.set([[0, 0], [0, -v.L]]);
          mark[0].position.set(v.L * Math.sin(th), -v.L * Math.cos(th), 0);
          mark[1].position.set(-v.L * Math.sin(th), -v.L * Math.cos(th), 0);
        }
        place();
        drawLcd();
      },
      handles: [
        {
          id: "masse",
          label: "Masse du pendule : tire-la de côté pour fixer l'amplitude",
          parts: [bob],
          param: "theta",
          // la masse décrit un arc : la corde entre 5° et 120° donne le sens du glissé
          track: (v) => [new THREE.Vector3(v.L * Math.sin(0.0873), v.L + 0.6 - v.L * Math.cos(0.0873), 0), new THREE.Vector3(v.L * Math.sin(2.0944), v.L + 0.6 - v.L * Math.cos(2.0944), 0)],
          ends: [5, 120],
          grabValue: () => Math.min(120, Math.max(5, (Math.abs(run.theta) * 180) / Math.PI)),
          hold(on) {
            held = on;
          },
        },
        {
          id: "noix",
          label: "Noix de la potence : monte-la pour allonger le fil",
          parts: [boss.group, clamp],
          param: "L",
          track: () => [new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(0, 3.6, 0)],
          ends: [0.2, 3],
          hold(on) {
            held = on;
          },
        },
      ],
      tick(dt) {
        if (held) return;
        run.step(dt * speed);
        place();
        sinceLcd += dt;
        if (sinceLcd > 0.15) {
          sinceLcd = 0;
          drawLcd();
        }
      },
      readout(v: Values) {
        const g = PLANETS[v.planet].g;
        const th = (v.theta * Math.PI) / 180;
        const t0 = smallAnglePeriod(v.L, g);
        const tx = exactPeriod(v.L, g, th);
        const gap = (tx / t0 - 1) * 100;
        const measured = run.measuredPeriod;
        const vmax = Math.sqrt(2 * g * v.L * (1 - Math.cos(th)));
        return [
          { label: "Période, petits angles 2π√(L/g)", value: `${t0.toFixed(3)} s` },
          { label: `Période exacte (sans frottement, ${v.theta}°)`, value: `${tx.toFixed(3)} s` },
          { label: "Période mesurée sur le mouvement", value: measured === null ? "mesure en cours…" : `${measured.toFixed(3)} s (${run.periods.length} oscillation${run.periods.length > 1 ? "s" : ""})` },
          { label: "Erreur de la formule des petits angles", value: `${gap.toFixed(2)} %`, warn: gap > 1 },
          { label: "Vitesse maximale (en bas)", value: `${vmax.toFixed(2)} m/s` },
          { label: "Angle / vitesse angulaire", value: `${((run.theta * 180) / Math.PI).toFixed(1)}° · ${run.omega.toFixed(2)} rad/s` },
          { label: "Énergie restante", value: `${((run.energy / e0) * 100).toFixed(1)} %`, warn: v.damping > 0 && run.energy / e0 < 0.5 },
        ];
      },
    };
  },
};

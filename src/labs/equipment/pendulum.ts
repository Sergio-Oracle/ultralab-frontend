import * as THREE from "three";
import { COLORS, rod, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, sphere } from "../plot";
import { exactPeriod, PendulumRun, PLANETS, smallAnglePeriod } from "../sim/pendulum";

const TRAIL = 90;

export const pendulum: Spec = {
  key: "pendule",
  name: "Pendule simple",
  lab: "physique",
  blurb: "Une masse au bout d'un fil. L'équation du mouvement est intégrée sans approximation (Runge-Kutta d'ordre 4) et la période est mesurée sur le mouvement lui-même.",
  experiment:
    "À 5° la période mesurée colle à 2π√(L/g). Monte l'amplitude à 90° puis 120° : de combien la formule des petits angles se trompe-t-elle ? Change de planète : la période ne dépend pas de la masse, mais de g. Ajoute du frottement et suis l'énergie.",
  size: [6.4, 4.6, 0.6],
  center: [0, -0.75, 0],
  fit: 3.2,
  params: [
    { id: "L", label: "Longueur du fil", min: 0.2, max: 3, step: 0.1, value: 1, unit: "m" },
    { id: "planet", label: "Astre", min: 0, max: PLANETS.length - 1, step: 1, value: 0, options: PLANETS.map((p) => `${p.name} (g = ${p.g})`) },
    { id: "theta", label: "Amplitude de départ", min: 5, max: 120, step: 5, value: 60, unit: "°" },
    { id: "damping", label: "Frottement", min: 0, max: 1, step: 0.05, value: 0, unit: "s⁻¹" },
    { id: "speed", label: "Vitesse du temps", min: 0.25, max: 2, step: 0.25, value: 1, unit: "×" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    const bar = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(1.6, 0.14, 0.4)), mat(COLORS.slate, { metal: 0.6 }));
    bar.position.y = 0.07;
    const wire = rod(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0.018, mat(COLORS.white));
    const bob = sphere(ctx, 0.17, mat(COLORS.amber, { metal: 0.6, rough: 0.3 }));
    const arc = dynLine(ctx, 41, COLORS.slate, 0.7);
    const trail = dynLine(ctx, TRAIL, COLORS.amber, 0.45);
    const vertical = dynLine(ctx, 2, COLORS.slate, 0.35);
    const mark = [sphere(ctx, 0.05, mat(COLORS.teal, { emissive: COLORS.teal })), sphere(ctx, 0.05, mat(COLORS.teal, { emissive: COLORS.teal }))];
    group.add(bar, wire, bob, arc.line, trail.line, vertical.line, ...mark);

    let run = new PendulumRun(1, 9.81, 1, 0);
    let key = "";
    let speed = 1;
    let e0 = 1;
    const pts: [number, number][] = [];
    const place = () => {
      const x = run.L * Math.sin(run.theta);
      const y = -run.L * Math.cos(run.theta);
      bob.position.set(x, y, 0);
      rod(new THREE.Vector3(), new THREE.Vector3(x, y, 0), 0.018, wire.material as THREE.Material, wire);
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
          const a: [number, number][] = Array.from({ length: 41 }, (_, i) => {
            const t = -th + (2 * th * i) / 40;
            return [0.45 * v.L * Math.sin(t) * 1, -0.45 * v.L * Math.cos(t)];
          });
          arc.set(a);
          vertical.set([[0, 0], [0, -v.L]]);
          mark[0].position.set(v.L * Math.sin(th), -v.L * Math.cos(th), 0);
          mark[1].position.set(-v.L * Math.sin(th), -v.L * Math.cos(th), 0);
        }
        place();
      },
      tick(dt) {
        run.step(dt * speed);
        place();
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

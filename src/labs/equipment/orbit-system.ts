import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec } from "../kit";
import { at, cyl, knob, roundedBox, setKnob } from "../parts";
import { aphelion, orbitAt, period, perihelion } from "../sim/orbit";

const S = 0.22; // unités de scène par UA
const N = 160;

export const orbitSystem: Spec = {
  key: "orbite",
  name: "Orbite autour du Soleil",
  lab: "spatial",
  blurb: "Lois de Kepler : une orbite elliptique, le Soleil à l'un des foyers.",
  experiment: "Compare la vitesse au périhélie et à l'aphélie quand l'excentricité augmente. Règle a = 1 UA et e = 0 : tu retrouves la Terre (1 an, 29,8 km/s). Vérifie que la période ne dépend que de a.",
  size: [5.0, 3.0, 3.4],
  center: [-0.3, -0.9, 0],
  fit: 3.6,
  params: [
    { id: "a", label: "Demi-grand axe a", min: 0.4, max: 5.2, step: 0.1, value: 1.5, unit: "UA" },
    { id: "e", label: "Excentricité e", min: 0, max: 0.8, step: 0.05, value: 0.3 },
    { id: "speed", label: "Vitesse du temps", min: 0.05, max: 2, step: 0.05, value: 0.5, unit: "an/s" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track } = ctx;
    // planétaire de paillasse : socle en bois, tige qui porte le Soleil, bouton du temps
    const BASE_Y = -2.1;
    group.add(at(roundedBox(ctx, 4.8, 0.3, 3.2, 0.1, ctx.plastic(0x8a6a45, 0.6)), -0.3, BASE_Y, 0));
    group.add(at(cyl(ctx, 0.035, 0.035, 2.0, ctx.metal(0xc9d1d6, 0.2), 10), 0, BASE_Y + 1.05, 0));
    const kT = at(knob(ctx, 0.18, 0.1), -2.2, BASE_Y, 1.55);
    group.add(kT, at(ctx.label("Temps", 0.2), -2.2, BASE_Y + 0.32, 1.65));
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.9; // le plan de l'orbite est incliné vers le spectateur
    tilt.updateMatrix();
    group.add(tilt);
    const sphere = (r: number, m: THREE.Material) => new THREE.Mesh(track(new THREE.SphereGeometry(r, 24, 16)), m);
    const sun = sphere(0.2, mat(COLORS.amber, { emissive: COLORS.amber }));
    const planet = sphere(0.1, mat(COLORS.teal, { emissive: 0x0b4a44 }));
    const peri = sphere(0.04, mat(COLORS.white));
    const aph = sphere(0.04, mat(COLORS.white));

    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
    const orbitLine = new THREE.Line(geo, track(new THREE.LineBasicMaterial({ color: COLORS.slate })));
    const earthPts = Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * S, 0, Math.sin((i / 96) * Math.PI * 2) * S));
    const earth = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(earthPts)), track(new THREE.LineBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.5 })));
    const arrow = track(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.4, COLORS.amber, 0.1, 0.06));
    tilt.add(sun, planet, orbitLine, earth, peri, aph, arrow);

    let a = 1.5, e = 0.3, speed = 0.5, t = 0;
    const place = () => {
      const p = orbitAt(a, e, t);
      planet.position.set(p.x * S, 0, p.y * S);
      const q = orbitAt(a, e, t + 0.002);
      const dir = new THREE.Vector3((q.x - p.x) * S, 0, (q.y - p.y) * S).normalize();
      arrow.position.copy(planet.position);
      arrow.setDirection(dir);
      arrow.setLength(0.15 + (p.v / 60) * 1.0, 0.1, 0.06);
      return p;
    };
    const along = (f: () => THREE.Vector3, d: THREE.Vector3) => () => {
      const p = f().applyMatrix4(tilt.matrix);
      return [p, p.clone().add(d.clone().transformDirection(tilt.matrix).multiplyScalar(1))] as [THREE.Vector3, THREE.Vector3];
    };
    return {
      handles: [
        { id: "planete", label: "Planète : éloigne-la ou rapproche-la du Soleil pour changer le demi-grand axe", parts: [planet], param: "a", track: along(() => planet.position.clone(), new THREE.Vector3(1, 0, 0)), reach: 1.0 },
        { id: "aphelie", label: "Repère d'aphélie : tire-le pour aplatir l'orbite (excentricité)", parts: [aph], param: "e", track: along(() => aph.position.clone(), new THREE.Vector3(-1, 0, 0)), reach: 0.9 },
        { id: "temps", label: "Bouton du temps : tourne pour accélérer ou ralentir", parts: [kT], param: "speed", track: () => [new THREE.Vector3(-2.2, BASE_Y, 1.55), new THREE.Vector3(-1.2, BASE_Y, 1.55)] as [THREE.Vector3, THREE.Vector3], reach: 0.8 },
      ],
      apply(v) {
        ({ a, e, speed } = v as { a: number; e: number; speed: number });
        setKnob(kT, (speed - 0.05) / 1.95);
        const pos = geo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i <= N; i++) {
          const E = (i / N) * Math.PI * 2;
          pos.setXYZ(i, a * (Math.cos(E) - e) * S, 0, a * Math.sqrt(1 - e * e) * Math.sin(E) * S);
        }
        pos.needsUpdate = true;
        geo.computeBoundingSphere();
        peri.position.set(perihelion(a, e) * S, 0, 0);
        aph.position.set(-aphelion(a, e) * S, 0, 0);
        place();
      },
      tick(dt) {
        t += dt * speed;
        place();
      },
      readout() {
        const p = orbitAt(a, e, t);
        return [
          { label: "Période", value: `${period(a).toFixed(2)} an${period(a) >= 2 ? "s" : ""}` },
          { label: "Périhélie / aphélie", value: `${perihelion(a, e).toFixed(2)} / ${aphelion(a, e).toFixed(2)} UA` },
          { label: "Distance au Soleil", value: `${p.r.toFixed(2)} UA` },
          { label: "Vitesse", value: `${p.v.toFixed(1)} km/s` },
          { label: "Repère", value: "cercle bleu = orbite de la Terre (1 UA)" },
        ];
      },
    };
  },
};

import * as THREE from "three";
import { COLORS, type Spec } from "../kit";
import { aphelion, orbitAt, period, perihelion } from "../sim/orbit";

const S = 0.22; // unités de scène par UA
const N = 160;

export const orbitSystem: Spec = {
  key: "orbite",
  name: "Orbite autour du Soleil",
  lab: "spatial",
  blurb: "Lois de Kepler : une orbite elliptique, le Soleil à l'un des foyers.",
  experiment: "Compare la vitesse au périhélie et à l'aphélie quand l'excentricité augmente. Règle a = 1 UA et e = 0 : tu retrouves la Terre (1 an, 29,8 km/s). Vérifie que la période ne dépend que de a.",
  size: [4.4, 0.6, 2.8],
  center: [-0.4, 0, 0],
  fit: 2.6,
  params: [
    { id: "a", label: "Demi-grand axe a", min: 0.4, max: 5.2, step: 0.1, value: 1.5, unit: "UA" },
    { id: "e", label: "Excentricité e", min: 0, max: 0.8, step: 0.05, value: 0.3 },
    { id: "speed", label: "Vitesse du temps", min: 0.05, max: 2, step: 0.05, value: 0.5, unit: "an/s" },
  ],
  build({ group, mat, track }) {
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.9; // le plan de l'orbite est incliné vers le spectateur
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
    return {
      apply(v) {
        ({ a, e, speed } = v as { a: number; e: number; speed: number });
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

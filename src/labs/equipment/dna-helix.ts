import * as THREE from "three";
import { clearGroup, COLORS, rod, shared, type BuildCtx, type Spec } from "../kit";
import { at, cyl, knob, roundedBox, setKnob } from "../parts";
import { BP_PER_TURN, complement, meltingTemp, sequence, stats, type Base } from "../sim/dna";

const BASE_COLOR: Record<Base, number> = { A: COLORS.green, T: COLORS.blue, G: COLORS.amber, C: COLORS.teal };
const RISE = 0.07; // hauteur par paire dans le dessin (exagérée par rapport au rayon)
const R = 0.35;
const TWIST = (2 * Math.PI) / BP_PER_TURN;

export const dnaHelix: Spec = {
  key: "adn",
  name: "ADN (double hélice)",
  lab: "biologie",
  blurb: "Deux brins complémentaires : A–T (2 liaisons hydrogène) et G–C (3). Un tour d'hélice = 10,5 paires, soit 3,57 nm.",
  experiment: "Augmente la part de G–C et observe la température de fusion : pourquoi les séquences riches en G–C sont-elles plus stables ? Compte les tours pour 21 paires (2 exactement). Chaque couleur est une base : A vert, T bleu, G ambre, C turquoise.",
  size: [1.9, 3.6, 1.5],
  center: [0, -0.75, 0],
  fit: 3.2,
  params: [
    { id: "n", label: "Paires de bases", min: 8, max: 60, step: 1, value: 24 },
    { id: "gc", label: "Part de G–C", min: 0, max: 100, step: 5, value: 50, unit: "%" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track } = ctx;
    // support de paillasse : socle, tige de maintien sous l'hélice, coiffe en haut et bouton de la part de G–C
    const BASE_Y = -2.35;
    group.add(at(roundedBox(ctx, 1.9, 0.3, 1.5, 0.08, ctx.plastic(0xe6eaec, 0.4)), 0, BASE_Y, 0));
    const post = cyl(ctx, 0.03, 0.03, 1, ctx.metal(0xc9d1d6, 0.2), 10);
    group.add(post);
    const cap = at(cyl(ctx, 0.09, 0.09, 0.12, ctx.metal(0x8d979d, 0.3), 18), 0, 2.3, 0);
    group.add(cap);
    const kGc = at(knob(ctx, 0.16, 0.1), 0.55, BASE_Y, 0.7);
    group.add(kGc, at(ctx.label("G–C", 0.18), 0.55, BASE_Y + 0.3, 0.8));
    const baseMats = { A: mat(BASE_COLOR.A), T: mat(BASE_COLOR.T), G: mat(BASE_COLOR.G), C: mat(BASE_COLOR.C) };
    const backbone = mat(COLORS.slate, { metal: 0.4 });
    const ball = track(new THREE.SphereGeometry(0.07, 12, 8));
    const bar = track(new THREE.CylinderGeometry(0.035, 0.035, 1, 8));
    const holder = new THREE.Group();
    group.add(holder);
    let seq: Base[] = [];
    return {
      handles: [
        {
          id: "coiffe",
          label: "Coiffe : tire-la vers le haut pour allonger l'hélice",
          parts: [cap],
          param: "n",
          track: () => [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)] as [THREE.Vector3, THREE.Vector3],
          reach: 1.2,
        },
        {
          id: "gc",
          label: "Bouton G–C : tourne pour enrichir ou appauvrir la séquence en G–C",
          parts: [kGc],
          param: "gc",
          track: () => [new THREE.Vector3(0.55, BASE_Y, 0.7), new THREE.Vector3(1.55, BASE_Y, 0.7)] as [THREE.Vector3, THREE.Vector3],
          reach: 0.8,
        },
      ],
      apply(v) {
        clearGroup(holder);
        setKnob(kGc, v.gc / 100);
        const top = ((v.n - 1) * RISE) / 2;
        cap.position.y = top + 0.18;
        post.scale.y = Math.max(0.1, -top - BASE_Y - 0.15);
        post.position.y = BASE_Y + 0.15 + post.scale.y / 2;
        seq = sequence(v.n, v.gc);
        const H = (seq.length - 1) * RISE;
        const prev: [THREE.Vector3 | null, THREE.Vector3 | null] = [null, null];
        seq.forEach((b, i) => {
          const y = i * RISE - H / 2;
          const th = i * TWIST;
          const p1 = new THREE.Vector3(R * Math.cos(th), y, R * Math.sin(th));
          const p2 = new THREE.Vector3(R * Math.cos(th + 2.4), y, R * Math.sin(th + 2.4)); // sillons inégaux, comme dans la forme B
          // chaque moitié de barreau est colorée par sa base, du brin vers l'axe
          const mix = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
          const h1 = shared(new THREE.Mesh(bar, baseMats[b]));
          const h2 = shared(new THREE.Mesh(bar, baseMats[complement(b)]));
          rod(p1, mix, 1, baseMats[b], h1);
          rod(mix, p2, 1, baseMats[complement(b)], h2);
          const s1 = shared(new THREE.Mesh(ball, backbone));
          const s2 = shared(new THREE.Mesh(ball, backbone));
          s1.position.copy(p1);
          s2.position.copy(p2);
          holder.add(h1, h2, s1, s2);
          [p1, p2].forEach((p, k) => {
            if (prev[k]) {
              const link = shared(new THREE.Mesh(bar, backbone));
              rod(prev[k]!, p, 1, backbone, link);
              link.scale.x = link.scale.z = 0.8;
              holder.add(link);
            }
            prev[k] = p;
          });
        });
      },
      readout() {
        const s = stats(seq);
        const shown = seq.slice(0, 20).join("") + (seq.length > 20 ? "…" : "");
        return [
          { label: "Longueur", value: `${s.lengthNm.toFixed(1)} nm` },
          { label: "Tours d'hélice", value: s.turns.toFixed(2) },
          { label: "Part de G–C réelle", value: `${s.gcPercent.toFixed(0)} %` },
          { label: "Température de fusion", value: `≈ ${meltingTemp(seq).toFixed(0)} °C` },
          { label: "Masse", value: `${s.massKDa.toFixed(1)} kDa` },
          { label: "Brin 1 (début)", value: shown },
        ];
      },
    };
  },
};

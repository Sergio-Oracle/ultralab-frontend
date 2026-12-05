import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { asciiOf, bits } from "../sim/alu";
import { decrypt, encrypt, EXPONENTS, factorByTrial, makeKeys, PRIMES, type Keys } from "../sim/rsa";

const BITS = 14;
const bitsOf = (n: number) => Array.from({ length: BITS }, (_, i) => (n >> (BITS - 1 - i)) & 1);

function key(ctx: BuildCtx, color: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.22, 0.06, 10, 24)), color);
  ring.position.x = -0.55;
  const shaft = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 10)), color);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.1;
  g.add(ring, shaft);
  for (const dx of [0.45, 0.25]) {
    const tooth = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.1, 0.28, 0.1)), color);
    tooth.position.set(dx, -0.14, 0);
    g.add(tooth);
  }
  return g;
}

export const rsaKeys: Spec = {
  key: "rsa",
  name: "Chiffrement RSA (clés publique et privée)",
  lab: "cybersecurite",
  blurb: "Le chiffrement RSA avec de très petits nombres premiers, calculé exactement : on construit les clés, on chiffre un caractère, on le déchiffre, puis on attaque en retrouvant les facteurs. Pédagogique : ces clés ne protègent rien.",
  experiment:
    "Prends p = 61, q = 53, e = 17 : tu dois trouver n = 3233 et d = 2753, et le caractère « A » (65) chiffré en 2790. Choisis e = 3 avec p = 11 et q = 13 : pourquoi n'y a-t-il pas de clé privée ? Combien d'essais suffisent pour casser un n aussi petit ?",
  size: [7.4, 3.8, 0.6],
  fit: 3.4,
  params: [
    { id: "p", label: "Premier p", min: 0, max: PRIMES.length - 1, step: 1, value: 13, options: PRIMES.map(String) },
    { id: "q", label: "Premier q", min: 0, max: PRIMES.length - 1, step: 1, value: 11, options: PRIMES.map(String) },
    { id: "e", label: "Exposant public e", min: 0, max: EXPONENTS.length - 1, step: 1, value: 3, options: EXPONENTS.map(String) },
    { id: "m", label: "Message (code du caractère)", min: 0, max: 126, step: 1, value: 65 },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label, track } = ctx;
    const panel = new THREE.Mesh(track(new THREE.BoxGeometry(7.4, 3.8, 0.2)), mat(COLORS.dark, { metal: 0.5 }));
    panel.position.z = -0.2;
    group.add(panel);
    const lampGeo = track(new THREE.SphereGeometry(0.13, 16, 12));
    const off = mat(0x16222c, { rough: 0.9 });
    const rows = ([["n", 1.35, COLORS.blue], ["m", 0.45, COLORS.amber], ["c", -0.45, COLORS.teal], ["m'", -1.35, COLORS.amber]] as const).map(([name, y, color]) => {
      const t = label(name, 0.34);
      t.position.set(-3.1, y, 0.1);
      group.add(t);
      const on = mat(color, { emissive: color });
      return Array.from({ length: BITS }, (_, i) => {
        const l = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(lampGeo, off);
        l.position.set(-2.4 + i * 0.32, y, 0.05);
        group.add(l);
        return { l, on };
      });
    });
    const pub = key(ctx, mat(COLORS.green, { metal: 0.7, rough: 0.3 }));
    const priv = key(ctx, mat(COLORS.amber, { metal: 0.7, rough: 0.3 }));
    const none = mat(COLORS.red, { metal: 0.3, emissive: 0x401510 });
    const privMat = (priv.children[0] as THREE.Mesh).material as THREE.Material;
    pub.position.set(3.0, 0.9, 0.1);
    priv.position.set(3.0, -0.9, 0.1);
    pub.scale.setScalar(0.85);
    priv.scale.setScalar(0.85);
    group.add(pub, priv);
    const lp = label("clé publique", 0.2);
    lp.position.set(3.0, 1.45, 0.1);
    const lv = label("clé privée", 0.2);
    lv.position.set(3.0, -0.3, 0.1);
    group.add(lp, lv);
    const set = (row: (typeof rows)[number], n: number | null) => bitsOf(n ?? 0).forEach((b, i) => (row[i].l.material = n !== null && b ? row[i].on : off));

    let k: Keys = makeKeys(61, 53, 17);
    let m = 65;
    return {
      apply(v: Values) {
        k = makeKeys(PRIMES[v.p], PRIMES[v.q], EXPONENTS[v.e]);
        m = v.m;
        const c = encrypt(m, k);
        const back = decrypt(c, k);
        set(rows[0], k.n);
        set(rows[1], m);
        set(rows[2], c);
        set(rows[3], back);
        priv.children.forEach((ch) => ((ch as THREE.Mesh).material = k.d === null ? none : privMat));
      },
      readout() {
        const c = encrypt(m, k);
        const back = decrypt(c, k);
        const atk = factorByTrial(k.n);
        void bits;
        return [
          { label: "Module n = p·q", value: `${k.p} × ${k.q} = ${k.n} (${Math.ceil(Math.log2(k.n))} bits)` },
          { label: "φ(n) = (p−1)(q−1)", value: String(k.phi) },
          { label: "Clé publique (n, e)", value: `(${k.n}, ${k.e})` },
          { label: "Clé privée d = e⁻¹ mod φ(n)", value: k.p === k.q ? "impossible : p doit différer de q" : k.d === null ? `aucune : e n'est pas premier avec φ(n) = ${k.phi}` : `d = ${k.d}`, warn: k.d === null },
          { label: `Message m (« ${asciiOf(m)} »)`, value: String(m) },
          { label: "Chiffré c = m^e mod n", value: String(c) },
          { label: "Déchiffré c^d mod n", value: back === null ? "impossible sans clé privée" : `${back} (« ${asciiOf(back)} ») — ${back === m ? "message retrouvé" : "ERREUR"}`, warn: back === null || back !== m },
          { label: "Attaque : essais de division pour trouver p ou q", value: `${atk.steps} division${atk.steps > 1 ? "s" : ""} (un module RSA réel fait 2048 bits)`, warn: true },
        ];
      },
    };
  },
};

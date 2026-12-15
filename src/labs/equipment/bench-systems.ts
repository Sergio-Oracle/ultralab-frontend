import { bench, fmt, plot, title, txt } from "../bench";
import { ALGOS, makeData, sortSteps, type Algo, type Op } from "../sim/sorting";
import { addresses, Cache, PATTERNS } from "../sim/cache";
import { simulateTcp } from "../sim/tcp";
import { filter, type Packet, type Rule } from "../sim/firewall";
import { hamming, hex, sha256 } from "../sim/sha256";
import { breakCaesar, caesar, coincidence, frequencies, FR_FREQ, vigenere } from "../sim/classic";
import { solve, warren } from "../sim/truss";
import { E_STEEL, FIXITIES, K_FACTOR, limitLoad } from "../sim/buckling";
import { step as driveStep, ultrasound, type Pose } from "../sim/diffdrive";

const COL = { a: "#4fc3f7", b: "#ffb74d", c: "#81c784", d: "#ef9a9a", dim: "#8fb3c8" };

/* ------------------------------------------------------------------ tris */
interface SortState { algo: Algo; run: ReturnType<typeof sortSteps>; arr: number[]; i: number; hot: [number, number] | null; done: boolean; data: number[] }
export const sortingBench = bench<SortState>({
  key: "algorithmes-tri",
  name: "Banc d'algorithmes de tri",
  lab: "informatique",
  blurb: "Cinq algorithmes de tri trient les mêmes barres. Chaque comparaison et chaque échange sont comptés et animés : la différence entre un algorithme quadratique et un algorithme en n·log n devient visible.",
  experiment: "Trie 40 barres au hasard avec chaque algorithme et note le nombre de comparaisons. Recommence avec des données déjà triées, puis inversées : lequel s'effondre ? lequel reste efficace ? Accélère l'animation pour comparer les durées.",
  params: [
    { id: "algo", label: "Algorithme", min: 0, max: 4, step: 1, value: 3, options: ALGOS.map((a) => `Tri ${a}`) },
    { id: "kind", label: "Données de départ", min: 0, max: 3, step: 1, value: 0, options: ["Aléatoires", "Déjà triées", "Inversées", "Presque triées"] },
    { id: "n", label: "Nombre de barres", min: 8, max: 64, step: 8, value: 32 },
    { id: "speed", label: "Vitesse", min: 1, max: 10, step: 1, value: 4 },
    { id: "gorun", label: "Relancer le tri", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { algo: "Algo", kind: "Données", n: "Barres", speed: "Vitesse", gorun: "Relancer" },
  init: () => init({ algo: 3, kind: 0, n: 32 }),
  update(s, v, go) {
    const algo = ALGOS[v.algo];
    const kind = (["aléatoire", "trié", "inversé", "presque trié"] as const)[v.kind];
    const data = makeData(v.n, kind, 7 + (go ? Math.floor(Math.random() * 100) : 0));
    if (go || algo !== s.algo || data.length !== s.data.length || data.some((x, k) => x !== s.data[k]) === true) Object.assign(s, init({ algo: v.algo, kind: v.kind, n: v.n, data }));
  },
  step(s, dt, v) {
    if (s.done) return false;
    let k = Math.max(1, Math.round(v.speed * v.speed * 0.35 + dt * 60 * (v.speed / 3)));
    while (k-- > 0 && s.i < s.run.ops.length) {
      const op = s.run.ops[s.i++];
      apply(s.arr, op);
      s.hot = [op.i, op.k === "set" ? op.i : op.j];
    }
    if (s.i >= s.run.ops.length) {
      s.done = true;
      s.hot = null;
    }
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, `Tri ${s.algo} : ${s.done ? "terminé" : "en cours"}`);
    const n = s.arr.length;
    const bw = (W * 0.92) / n;
    const max = Math.max(...s.arr);
    s.arr.forEach((x, i) => {
      const h = (H * 0.76 * x) / max;
      const hot = s.hot && (i === s.hot[0] || i === s.hot[1]);
      g.fillStyle = s.done ? COL.c : hot ? COL.d : COL.a;
      g.fillRect(W * 0.04 + i * bw, H * 0.9 - h, bw * 0.85, h);
    });
    const done = s.i, total = s.run.ops.length;
    txt(g, H, `${done} / ${total} opérations`, W * 0.96, H * 0.07, 0.045, COL.dim, "right");
  },
  readout: (s) => {
    const n = s.arr.length;
    const upTo = s.run.ops.slice(0, s.i);
    return [
      { label: "Comparaisons (total du tri)", value: `${s.run.comparisons}` },
      { label: "Échanges ou écritures (total)", value: `${s.run.moves}` },
      { label: "Rapport à n²/2", value: `${fmt(s.run.comparisons / ((n * n) / 2), 3)}` },
      { label: "État", value: s.done ? "trié" : `${upTo.length} opérations faites` },
    ];
  },
});
function init(o: { algo: number; kind: number; n: number; data?: number[] }): SortState {
  const algo = ALGOS[o.algo];
  const kind = (["aléatoire", "trié", "inversé", "presque trié"] as const)[o.kind];
  const data = o.data ?? makeData(o.n, kind, 7);
  return { algo, run: sortSteps(algo, data), arr: [...data], i: 0, hot: null, done: false, data };
}
function apply(a: number[], op: Op) {
  if (op.k === "swap") [a[op.i], a[op.j]] = [a[op.j], a[op.i]];
  else if (op.k === "set") a[op.i] = op.v;
}

/* ------------------------------------------------------------------ mémoire cache */
export const cacheBench = bench<{ v: Record<string, number> }>({
  key: "memoire-cache",
  name: "Simulateur de mémoire cache du processeur",
  lab: "informatique",
  blurb: "Le processeur lit la mémoire par blocs ; les blocs récents sont gardés dans un cache à ensembles avec remplacement du moins récemment utilisé. La vitesse d'un programme dépend de la manière dont il parcourt ses données.",
  experiment: "Parcours un tableau séquentiellement : la plupart des lectures sont servies par le cache. Saute de 64 octets en 64 octets : aucune lecture n'est réutilisée. Parcours une matrice par colonnes puis par lignes. Augmente la taille du cache pour que la boucle de 8 Ko y tienne.",
  params: [
    { id: "pattern", label: "Parcours de la mémoire", min: 0, max: 4, step: 1, value: 0, options: PATTERNS.map((p) => p[0].toUpperCase() + p.slice(1)) },
    { id: "size", label: "Taille du cache", min: 0, max: 4, step: 1, value: 1, options: ["2 Ko", "4 Ko", "8 Ko", "16 Ko", "32 Ko"] },
    { id: "block", label: "Taille d'un bloc", min: 0, max: 2, step: 1, value: 1, options: ["32 octets", "64 octets", "128 octets"] },
    { id: "ways", label: "Voies par ensemble", min: 0, max: 3, step: 1, value: 2, options: ["1 (direct)", "2 voies", "4 voies", "8 voies"] },
  ],
  short: { pattern: "Parcours", size: "Cache", block: "Bloc", ways: "Voies" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const r = runCache(v);
    title(g, W, H, `${PATTERNS[v.pattern]} : succès du cache en fonction des accès`);
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.55 }, [0, r.curve.length], [0, 100], { xLabel: "accès mémoire (×100)", yLabel: "succès (%)", nx: 5, ny: 4 });
    p.line(r.curve.map((_, i) => i), r.curve.map((x) => x * 100), COL.c, 4);
    // contenu des ensembles à la fin : grille
    txt(g, H, `${r.cache.sets} ensembles × ${r.cache.o.ways} voies`, W * 0.04, H * 0.78, 0.045, COL.dim);
    const cols = Math.min(32, r.cache.sets);
    const cw = (W * 0.9) / cols;
    for (let i = 0; i < cols; i++) {
      g.fillStyle = "#37474f";
      g.fillRect(W * 0.05 + i * cw, H * 0.82, cw * 0.85, H * 0.1);
    }
    txt(g, H, `${fmt(r.cache.hitRate * 100, 3)} % de succès`, W * 0.96, H * 0.78, 0.06, r.cache.hitRate > 0.5 ? COL.c : COL.d, "right", 700);
  },
  readout: (_s, v) => {
    const r = runCache(v);
    // temps moyen d'accès avec 1 ns pour un succès et 60 ns pour un échec
    const avg = r.cache.hitRate * 1 + (1 - r.cache.hitRate) * 60;
    return [
      { label: "Taux de succès", value: `${fmt(r.cache.hitRate * 100, 3)} %`, warn: r.cache.hitRate < 0.5 },
      { label: "Temps moyen d'accès (1 ns / 60 ns)", value: `${fmt(avg, 3)} ns` },
      { label: "Ralentissement par rapport à un cache parfait", value: `× ${fmt(avg, 3)}` },
    ];
  },
});
function runCache(v: Record<string, number>) {
  const size = 2048 * 2 ** v.size;
  const block = 32 * 2 ** v.block;
  const ways = 2 ** v.ways;
  const cache = new Cache({ sizeBytes: size, blockBytes: block, ways });
  const adr = addresses(PATTERNS[v.pattern], 6000);
  const curve: number[] = [];
  adr.forEach((a, i) => {
    cache.access(a);
    if ((i + 1) % 100 === 0) curve.push(cache.hitRate);
  });
  return { cache, curve };
}

/* ------------------------------------------------------------------ TCP */
export const tcpBench = bench<{ v: Record<string, number> }>({
  key: "tcp-congestion",
  name: "Analyseur de congestion TCP",
  lab: "reseaux",
  blurb: "TCP augmente sa fenêtre d'émission jusqu'à saturer la file d'attente du routeur, puis la réduit de moitié : c'est la dent de scie du contrôle de congestion. Le produit débit × délai dit combien de paquets le lien contient.",
  experiment: "Sur un lien à 10 Mb/s et 50 ms, observe la dent de scie. Passe à 100 Mb/s et 200 ms (lien satellite) avec un petit tampon : le lien n'est jamais rempli. Agrandis le tampon : le débit remonte, mais le délai de file aussi.",
  params: [
    { id: "bw", label: "Débit du lien", min: 1, max: 200, step: 1, value: 10, unit: "Mb/s" },
    { id: "rtt", label: "Délai aller-retour", min: 5, max: 600, step: 5, value: 50, unit: "ms" },
    { id: "buf", label: "Tampon du routeur", min: 1, max: 500, step: 1, value: 20, unit: "paquets" },
  ],
  short: { bw: "Débit", rtt: "Délai", buf: "Tampon" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const r = simulateTcp({ bandwidthMbps: v.bw, rttMs: v.rtt, bufferPackets: v.buf }, 150);
    title(g, W, H, "Fenêtre d'émission TCP (paquets en vol)");
    const ymax = Math.max(10, Math.ceil((r.bdp + v.buf) * 1.4));
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, 150], [0, ymax], { xLabel: "aller-retour n°", yLabel: "paquets", nx: 6, ny: 4 });
    p.line([0, 150], [r.bdp, r.bdp], "#546e7a", 2);
    p.line([0, 150], [r.bdp + v.buf, r.bdp + v.buf], COL.d, 2);
    p.line(r.rtt, r.cwnd, COL.b, 4);
    txt(g, H, "lien plein (produit débit × délai)", W * 0.5, p.py(r.bdp) - 8, 0.04, "#78909c");
    txt(g, H, "perte : le tampon déborde", W * 0.5, p.py(r.bdp + v.buf) - 8, 0.04, COL.d);
  },
  readout: (_s, v) => {
    const r = simulateTcp({ bandwidthMbps: v.bw, rttMs: v.rtt, bufferPackets: v.buf }, 150);
    return [
      { label: "Produit débit × délai", value: `${fmt(r.bdp, 3)} paquets` },
      { label: "Débit moyen obtenu", value: `${fmt(r.avgMbps, 3)} Mb/s` },
      { label: "Utilisation du lien", value: `${fmt((r.avgMbps / v.bw) * 100, 3)} %`, warn: r.avgMbps / v.bw < 0.6 },
      { label: "Pertes", value: `${r.loss.filter(Boolean).length}` },
    ];
  },
});

/* ------------------------------------------------------------------ pare-feu */
const RULES: Rule[] = [
  { action: "ACCEPT", proto: "tcp", src: "any", dst: "10.0.0.10", dport: 443, label: "HTTPS vers le serveur web" },
  { action: "ACCEPT", proto: "tcp", src: "192.168.1.0/24", dst: "10.0.0.10", dport: 22, label: "SSH depuis le réseau d'administration" },
  { action: "DROP", proto: "any", src: "203.0.113.0/24", dst: "any", dport: "any", label: "réseau hostile" },
  { action: "ACCEPT", proto: "icmp", src: "any", dst: "any", dport: "any", label: "ping autorisé" },
];
const PACKETS: Packet[] = [
  { name: "Visiteur → site web (HTTPS)", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.10", dport: 443 },
  { name: "Administrateur → SSH", proto: "tcp", src: "192.168.1.20", dst: "10.0.0.10", dport: 22 },
  { name: "Inconnu → SSH", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.10", dport: 22 },
  { name: "Attaquant (réseau hostile) → HTTPS", proto: "tcp", src: "203.0.113.50", dst: "10.0.0.10", dport: 443 },
  { name: "Scan de la base de données", proto: "tcp", src: "198.51.100.7", dst: "10.0.0.20", dport: 3306 },
  { name: "Ping depuis Internet", proto: "icmp", src: "198.51.100.7", dst: "10.0.0.10", dport: 0 },
  { name: "Réponse à une navigation sortante", proto: "tcp", src: "93.184.216.34", dst: "10.0.0.55", dport: 51234, established: true },
  { name: "Trafic UDP DNS vers le serveur", proto: "udp", src: "198.51.100.7", dst: "10.0.0.10", dport: 53 },
];
export const firewallBench = bench<{ v: Record<string, number> }>({
  key: "pare-feu-acl",
  name: "Pare-feu à règles : filtrage de paquets",
  lab: "reseaux",
  blurb: "Un pare-feu examine chaque paquet et applique la première règle qui lui correspond ; sans règle, c'est la politique par défaut. Le suivi d'état laisse revenir les réponses aux connexions sortantes. Huit paquets typiques sont jugés.",
  experiment: "Politique par défaut en refus : seul ce qui est expressément autorisé passe. Passe-la en acceptation : l'attaquant du réseau hostile est quand même arrêté mais le scan de la base de données passe. Coupe le suivi d'état : les réponses à la navigation sont refusées. Que montre l'ordre des règles ?",
  params: [
    { id: "policy", label: "Politique par défaut", min: 0, max: 1, step: 1, value: 0, options: ["Refuser tout (DROP)", "Tout accepter (ACCEPT)"] },
    { id: "state", label: "Suivi des connexions", min: 0, max: 1, step: 1, value: 1, options: ["Désactivé", "Activé"] },
    { id: "order", label: "Règle « réseau hostile »", min: 0, max: 1, step: 1, value: 0, options: ["Placée en tête", "Placée après les autorisations"] },
    { id: "icmp", label: "Ping", min: 0, max: 1, step: 1, value: 1, options: ["Interdit", "Autorisé"] },
  ],
  short: { policy: "Politique", state: "État", order: "Ordre", icmp: "Ping" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const res = judge(v);
    title(g, W, H, "Règles (dans l'ordre) et verdict de chaque paquet");
    const rules = rulesOf(v);
    rules.forEach((r, i) => {
      txt(g, H, `${i + 1}. ${r.action === "ACCEPT" ? "Autoriser" : "Refuser"} ${r.label}`, W * 0.03, H * 0.15 + i * H * 0.065, 0.042, r.action === "ACCEPT" ? COL.c : COL.d);
    });
    txt(g, H, `Sinon : ${v.policy === 0 ? "refuser" : "accepter"}`, W * 0.03, H * 0.15 + rules.length * H * 0.065, 0.042, COL.dim);
    PACKETS.forEach((p, i) => {
      const y = H * 0.5 + i * H * 0.057;
      const r = res[i];
      g.fillStyle = r.action === "ACCEPT" ? "#1f4d3a" : "#5a2a2a";
      g.fillRect(W * 0.03, y - H * 0.04, W * 0.94, H * 0.052);
      txt(g, H, r.action === "ACCEPT" ? "PASSE" : "BLOQUÉ", W * 0.04, y, 0.04, "#fff", "left", 700);
      txt(g, H, p.name, W * 0.17, y, 0.04, "#fff");
      txt(g, H, r.why, W * 0.96, y, 0.034, COL.dim, "right");
    });
  },
  readout: (_s, v) => {
    const res = judge(v);
    const pass = res.filter((r) => r.action === "ACCEPT").length;
    const bad = [3, 4].filter((i) => res[i].action === "ACCEPT").length;
    return [
      { label: "Paquets acceptés", value: `${pass} sur ${PACKETS.length}` },
      { label: "Paquets hostiles qui passent", value: `${bad} sur 2`, warn: bad > 0 },
      { label: "Réponse web sortante", value: res[6].action === "ACCEPT" ? "reçue" : "bloquée", warn: res[6].action === "DROP" },
    ];
  },
});
function rulesOf(v: Record<string, number>): Rule[] {
  const r = RULES.filter((x) => x.proto !== "icmp" || v.icmp === 1);
  const hostile = r.find((x) => x.label === "réseau hostile")!;
  const rest = r.filter((x) => x !== hostile);
  return v.order === 0 ? [hostile, ...rest] : [...rest, hostile];
}
function judge(v: Record<string, number>) {
  return PACKETS.map((p) => filter(rulesOf(v), v.policy === 0 ? "DROP" : "ACCEPT", p, v.state === 1));
}

/* ------------------------------------------------------------------ SHA-256 */
const MESSAGES = ["bonjour", "Bonjour", "bonjour.", "ultralab", "mot de passe", "123456"];
export const hashBench = bench<{ v: Record<string, number> }>({
  key: "empreinte-sha256",
  name: "Calculateur d'empreintes SHA-256",
  lab: "cybersecurite",
  blurb: "SHA-256 transforme n'importe quel message en une empreinte de 256 bits. Changer un seul bit du message change environ la moitié de l'empreinte (effet d'avalanche) : c'est ce qui rend l'empreinte infalsifiable. Le calcul est le vrai SHA-256.",
  experiment: "Compare l'empreinte de « bonjour » et de « Bonjour » : combien de bits ont changé ? Retourne un bit précis du message avec le réglage et compte les bits différents. Pourquoi ne peut-on pas retrouver le message à partir de l'empreinte ?",
  params: [
    { id: "msg", label: "Message", min: 0, max: MESSAGES.length - 1, step: 1, value: 0, options: MESSAGES },
    { id: "bit", label: "Bit retourné dans le message (0 = aucun)", min: 0, max: 56, step: 1, value: 1 },
  ],
  short: { msg: "Message", bit: "Bit" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const { a, b, diff } = hashes(v);
    title(g, W, H, `Empreinte de « ${MESSAGES[v.msg]} »`);
    const row = (bytes: Uint8Array, y: number, other?: Uint8Array) => {
      const cell = (W * 0.9) / 32;
      for (let i = 0; i < 256; i++) {
        const bit = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
        const changed = other && ((other[i >> 3] >> (7 - (i & 7))) & 1) !== bit;
        const cx = W * 0.05 + (i % 32) * cell;
        const cy = y + Math.floor(i / 32) * cell;
        g.fillStyle = changed ? COL.d : bit ? "#4fc3f7" : "#263845";
        g.fillRect(cx, cy, cell - 2, cell - 2);
      }
    };
    txt(g, H, "Original", W * 0.05, H * 0.16, 0.04, COL.dim);
    row(a, H * 0.19);
    txt(g, H, v.bit ? "Après le retournement d'un bit (rouge : bits qui ont changé)" : "Aucun bit retourné", W * 0.05, H * 0.5, 0.04, COL.dim);
    row(b, H * 0.53, a);
    txt(g, H, `${diff} bits sur 256 ont changé (${fmt((diff / 256) * 100, 3)} %)`, W * 0.05, H * 0.9, 0.055, diff > 90 ? COL.b : COL.dim, "left", 700);
  },
  readout: (_s, v) => {
    const { a, diff } = hashes(v);
    return [
      { label: "Empreinte (début)", value: hex(a).slice(0, 24) + "…" },
      { label: "Bits modifiés", value: `${diff} sur 256` },
      { label: "Attendu pour un bon hachage", value: "≈ 128 sur 256" },
    ];
  },
});
function hashes(v: Record<string, number>) {
  const bytes = new TextEncoder().encode(MESSAGES[v.msg]);
  const flip = Uint8Array.from(bytes);
  if (v.bit > 0 && Math.floor((v.bit - 1) / 8) < flip.length) flip[Math.floor((v.bit - 1) / 8)] ^= 1 << ((v.bit - 1) % 8);
  const a = sha256(bytes);
  const b = sha256(flip);
  return { a, b, diff: hamming(a, b) };
}

/* ------------------------------------------------------------------ chiffrements classiques */
const PLAIN = "La cryptographie est l'art de proteger les messages en les rendant illisibles pour ceux qui ne possedent pas la cle de chiffrement utilisee par les deux correspondants";
export const classicCipher = bench<{ v: Record<string, number> }>({
  key: "chiffrement-classique",
  name: "Atelier de cryptanalyse : César et Vigenère",
  lab: "cybersecurite",
  blurb: "Un message est chiffré par décalage (César) ou par une clé répétée (Vigenère). L'histogramme des lettres du texte chiffré se compare à celui du français : un décalage unique se devine, une clé qui varie aplatit l'histogramme.",
  experiment: "Chiffre avec un décalage de 7 : les pics du texte chiffré sont ceux du français, glissés de 7 lettres. Passe à Vigenère : l'histogramme s'aplatit et l'indice de coïncidence chute. Lance l'attaque : seul César se casse par l'analyse de fréquences.",
  params: [
    { id: "mode", label: "Chiffrement", min: 0, max: 1, step: 1, value: 0, options: ["César", "Vigenère (clé SECRET)"] },
    { id: "shift", label: "Décalage de César", min: 1, max: 25, step: 1, value: 7 },
  ],
  short: { mode: "Mode", shift: "Décalage" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const c = cipher(v);
    title(g, W, H, v.mode === 0 ? "Histogramme des lettres chiffrées" : "Histogramme des lettres chiffrées (Vigenère)");
    const f = frequencies(c);
    const bw = (W * 0.9) / 26;
    for (let i = 0; i < 26; i++) {
      g.fillStyle = "#37474f";
      g.fillRect(W * 0.05 + i * bw, H * 0.78 - (FR_FREQ[i] / 16) * H * 0.55, bw * 0.4, (FR_FREQ[i] / 16) * H * 0.55);
      g.fillStyle = COL.b;
      g.fillRect(W * 0.05 + i * bw + bw * 0.42, H * 0.78 - (f[i] / 16) * H * 0.55, bw * 0.4, (f[i] / 16) * H * 0.55);
      txt(g, H, String.fromCharCode(65 + i), W * 0.05 + i * bw + bw * 0.4, H * 0.84, 0.04, COL.dim, "center");
    }
    txt(g, H, "gris : français", W * 0.62, H * 0.16, 0.04, "#90a4ae");
    txt(g, H, "orange : texte chiffré", W * 0.62, H * 0.22, 0.04, COL.b);
    txt(g, H, c.slice(0, 44) + "…", W * 0.05, H * 0.93, 0.045, "#e8f1f7", "left", 700);
  },
  readout: (_s, v) => {
    const c = cipher(v);
    const br = breakCaesar(c);
    return [
      { label: "Indice de coïncidence", value: `${fmt(coincidence(c), 3)} (français ≈ 0,074)` },
      { label: "Décalage deviné par les fréquences", value: `${br.shift}`, warn: v.mode === 1 },
      { label: "Attaque", value: v.mode === 0 ? (br.shift === v.shift ? "réussie : texte retrouvé" : "échec") : "échec : la clé change à chaque lettre", warn: v.mode === 1 },
    ];
  },
});
function cipher(v: Record<string, number>) {
  return v.mode === 0 ? caesar(PLAIN, v.shift) : vigenere(PLAIN, "SECRET");
}

/* ------------------------------------------------------------------ treillis */
export const trussBench = bench<{ v: Record<string, number> }>({
  key: "treillis-pont",
  name: "Banc d'essai de treillis (pont de Warren)",
  lab: "batiment",
  blurb: "Un pont à treillis est composé de barres articulées qui ne travaillent qu'en traction ou en compression. Les efforts de chaque barre sont obtenus en écrivant l'équilibre de chaque nœud. Rouge : barre comprimée ; bleu : barre tendue.",
  experiment: "Place la charge au milieu : repère les barres les plus sollicitées (membrures et diagonales proches des appuis). Déplace la charge vers un appui : les réactions changent. Augmente la hauteur du treillis : les membrures se détendent, les diagonales aussi. Le matériau (acier, bois) fixe la charge de rupture.",
  params: [
    { id: "panels", label: "Nombre de panneaux", min: 2, max: 8, step: 1, value: 4 },
    { id: "h", label: "Hauteur du treillis", min: 1, max: 5, step: 0.5, value: 2.5, unit: "m" },
    { id: "load", label: "Charge appliquée", min: 1, max: 100, step: 1, value: 20, unit: "kN" },
    { id: "pos", label: "Position de la charge", min: 0, max: 10, step: 1, value: 5 },
  ],
  short: { panels: "Panneaux", h: "Hauteur", load: "Charge", pos: "Position" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const { t, s, load, node } = truss(v);
    title(g, W, H, `Treillis de ${v.panels} panneaux sous ${v.load} kN`);
    const L = 12;
    const sc = Math.min((W * 0.86) / L, (H * 0.5) / v.h);
    const ox = W * 0.07, oy = H * 0.72;
    const X = (x: number) => ox + x * sc;
    const Y = (y: number) => oy - y * sc;
    const fmax = Math.max(1, ...s.forces.map(Math.abs));
    t.members.forEach((m, i) => {
      const f = s.forces[i];
      g.strokeStyle = Math.abs(f) < 1e-6 * fmax ? "#78909c" : f > 0 ? "#4fc3f7" : "#ef5350";
      g.lineWidth = 3 + 9 * (Math.abs(f) / fmax);
      g.beginPath();
      g.moveTo(X(t.nodes[m.a].x), Y(t.nodes[m.a].y));
      g.lineTo(X(t.nodes[m.b].x), Y(t.nodes[m.b].y));
      g.stroke();
    });
    t.nodes.forEach((n) => {
      g.fillStyle = "#e8f1f7";
      g.beginPath();
      g.arc(X(n.x), Y(n.y), 7, 0, Math.PI * 2);
      g.fill();
    });
    // charge
    const n = t.nodes[node];
    g.strokeStyle = COL.b;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(X(n.x), Y(n.y) - 90);
    g.lineTo(X(n.x), Y(n.y) - 14);
    g.stroke();
    g.fillStyle = COL.b;
    g.beginPath();
    g.moveTo(X(n.x) - 12, Y(n.y) - 20);
    g.lineTo(X(n.x) + 12, Y(n.y) - 20);
    g.lineTo(X(n.x), Y(n.y) - 2);
    g.fill();
    txt(g, H, `${load} kN`, X(n.x) + 16, Y(n.y) - 70, 0.045, COL.b, "left", 700);
    // appuis
    txt(g, H, `appui ${fmt(s.reactions.pin[1] / 1000, 3)} kN`, X(0), Y(0) + 54, 0.04, COL.dim, "center");
    txt(g, H, `appui ${fmt(s.reactions.roller / 1000, 3)} kN`, X(L), Y(0) + 54, 0.04, COL.dim, "center");
    txt(g, H, "bleu : tendue    rouge : comprimée    épaisseur : intensité de l'effort", W * 0.5, H * 0.95, 0.04, COL.dim, "center");
  },
  readout: (_s, v) => {
    const { s } = truss(v);
    const comp = Math.min(...s.forces);
    const tens = Math.max(...s.forces);
    return [
      { label: "Barre la plus tendue", value: `${fmt(tens / 1000, 3)} kN` },
      { label: "Barre la plus comprimée", value: `${fmt(comp / 1000, 3)} kN` },
      { label: "Réactions des appuis", value: `${fmt(s.reactions.pin[1] / 1000, 3)} / ${fmt(s.reactions.roller / 1000, 3)} kN` },
      { label: "Résolution", value: s.ok ? "équilibre des nœuds vérifié" : "treillis instable", warn: !s.ok },
    ];
  },
});
function truss(v: Record<string, number>) {
  const t = warren(v.panels, 12, v.h);
  const nb = t.nodes.length;
  const loads = Array.from({ length: nb }, () => [0, 0] as [number, number]);
  // la charge est appliquée au nœud inférieur le plus proche de la position (0..10 → 0..panneaux)
  const node = Math.min(v.panels, Math.max(0, Math.round((v.pos / 10) * v.panels)));
  loads[node] = [0, -v.load * 1000];
  return { t, s: solve(t, loads), load: v.load, node };
}

/* ------------------------------------------------------------------ flambement */
export const bucklingBench = bench<{ v: Record<string, number> }>({
  key: "flambement-poteau",
  name: "Machine d'essai de flambement d'un poteau",
  lab: "batiment",
  blurb: "Un poteau d'acier comprimé s'écrase s'il est court et flambe s'il est élancé : la charge critique d'Euler dépend de la longueur au carré et de la façon dont les extrémités sont tenues. Le poteau se déforme visiblement sous la charge.",
  experiment: "Pour un poteau de 5 cm de côté, double la longueur : la charge critique est divisée par quatre. Passe de « articulé–articulé » à « encastré–encastré » : elle est multipliée par quatre. À quelle longueur le poteau cesse-t-il de s'écraser pour flamber ?",
  params: [
    { id: "L", label: "Longueur du poteau", min: 0.5, max: 8, step: 0.25, value: 3, unit: "m" },
    { id: "a", label: "Côté de la section carrée", min: 2, max: 15, step: 0.5, value: 5, unit: "cm" },
    { id: "fix", label: "Appuis aux extrémités", min: 0, max: 3, step: 1, value: 0, options: FIXITIES },
    { id: "P", label: "Charge appliquée", min: 0, max: 500, step: 5, value: 50, unit: "kN" },
  ],
  short: { L: "Longueur", a: "Section", fix: "Appuis", P: "Charge" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const r = limitLoad(E_STEEL, 250e6, v.a / 100, v.L, K_FACTOR[FIXITIES[v.fix]]);
    const ratio = v.P * 1000 / r.p;
    title(g, W, H, `Poteau de ${v.L} m, ${v.a} cm de côté : ${ratio >= 1 ? "rupture" : "sous charge"}`);
    const x0 = W * 0.2, top = H * 0.26, bot = H * 0.85;
    const bow = Math.min(1, ratio) ** 2 * H * 0.09 * (r.mode === "flambement" ? 1 : 0.2) + (ratio >= 1 && r.mode === "flambement" ? H * 0.12 : 0);
    g.strokeStyle = ratio >= 1 ? COL.d : COL.a;
    g.lineWidth = Math.max(6, v.a * 1.4);
    g.beginPath();
    const fixTop = v.fix === 1 || v.fix === 2 || v.fix === 3;
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const shape = v.fix === 1 ? 1 - Math.cos((Math.PI * u) / 2) : Math.sin(Math.PI * u);
      const x = x0 + bow * shape;
      const y = bot - (bot - top) * u * (ratio >= 1 && r.mode === "écrasement" ? 0.9 : 1);
      (i ? g.lineTo : g.moveTo).call(g, x, y);
    }
    g.stroke();
    void fixTop;
    g.fillStyle = COL.b;
    g.beginPath();
    g.moveTo(x0 - 24, top - 30);
    g.lineTo(x0 + 24 + bow * (v.fix === 1 ? 1 : 0), top - 30);
    g.lineTo(x0 + bow * (v.fix === 1 ? 1 : 0), top - 4);
    g.fill();
    txt(g, H, `${v.P} kN`, x0 + 40, top - 36, 0.05, COL.b, "left", 700);
    // jauge
    const gx = W * 0.5, gw = W * 0.42;
    txt(g, H, "Charge / charge limite", gx, H * 0.2, 0.05, "#e8f1f7", "left", 600);
    g.fillStyle = "#37474f";
    g.fillRect(gx, H * 0.24, gw, H * 0.07);
    g.fillStyle = ratio >= 1 ? COL.d : ratio > 0.7 ? COL.b : COL.c;
    g.fillRect(gx, H * 0.24, gw * Math.min(1, ratio), H * 0.07);
    txt(g, H, `${fmt(ratio * 100, 3)} %`, gx + gw, H * 0.37, 0.05, "#fff", "right", 700);
    txt(g, H, `Euler : ${fmt(r.pe / 1000, 3)} kN`, gx, H * 0.5, 0.05, r.mode === "flambement" ? COL.b : COL.dim, "left", r.mode === "flambement" ? 700 : 500);
    txt(g, H, `Écrasement : ${fmt(r.pc / 1000, 3)} kN`, gx, H * 0.58, 0.05, r.mode === "écrasement" ? COL.b : COL.dim, "left", r.mode === "écrasement" ? 700 : 500);
    txt(g, H, `Élancement : ${fmt(r.lambda, 3)}`, gx, H * 0.66, 0.05, COL.dim);
  },
  readout: (_s, v) => {
    const r = limitLoad(E_STEEL, 250e6, v.a / 100, v.L, K_FACTOR[FIXITIES[v.fix]]);
    return [
      { label: "Charge limite", value: `${fmt(r.p / 1000, 3)} kN (${r.mode})` },
      { label: "Charge appliquée / limite", value: `${fmt(((v.P * 1000) / r.p) * 100, 3)} %`, warn: v.P * 1000 >= r.p },
      { label: "Élancement", value: fmt(r.lambda, 3) },
    ];
  },
});

/* ------------------------------------------------------------------ robot mobile */
interface DriveState { pose: Pose; trail: [number, number][]; t: number; mode: number; hit: boolean }
const OBST = [{ x: 0.8, y: 0.3, r: 0.25 }, { x: -0.6, y: -0.5, r: 0.3 }, { x: 0.2, y: -1.1, r: 0.2 }];
const HALF = 1.6;
export const diffDrive = bench<DriveState>({
  key: "robot-mobile",
  name: "Robot mobile à deux roues et capteur à ultrasons",
  lab: "robotique",
  blurb: "Deux roues motrices indépendantes font avancer et tourner le robot : si elles tournent à la même vitesse, il va droit ; sinon il décrit un arc. Un capteur à ultrasons mesure la distance à l'obstacle devant et déclenche l'évitement.",
  experiment: "Règle deux vitesses différentes : observe l'arc. Mets des vitesses opposées : le robot tourne sur place. Active l'évitement : il s'arrête devant un obstacle et tourne, sinon il le heurte. Mesure la distance lue par le capteur.",
  params: [
    { id: "vl", label: "Roue gauche", min: -0.5, max: 0.5, step: 0.05, value: 0.3, unit: "m/s" },
    { id: "vr", label: "Roue droite", min: -0.5, max: 0.5, step: 0.05, value: 0.3, unit: "m/s" },
    { id: "avoid", label: "Évitement d'obstacle", min: 0, max: 1, step: 1, value: 1, options: ["Désactivé", "Activé"] },
    { id: "goreset", label: "Replacer le robot", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { vl: "Roue G", vr: "Roue D", avoid: "Évitement", goreset: "Départ" },
  init: () => ({ pose: { x: -1.2, y: 0.9, th: -0.4 }, trail: [], t: 0, mode: 0, hit: false }),
  update(s, _v, go) {
    if (go) Object.assign(s, { pose: { x: -1.2, y: 0.9, th: -0.4 }, trail: [], t: 0, hit: false });
  },
  step(s, dt, v) {
    let vl = v.vl, vr = v.vr;
    const d = ultrasound(s.pose, OBST, HALF, 1.5);
    if (v.avoid === 1 && d < 0.45) {
      vl = 0.25;
      vr = -0.25; // demi-tour sur place
    }
    const hit = OBST.some((o) => Math.hypot(s.pose.x - o.x, s.pose.y - o.y) < o.r + 0.09) || Math.abs(s.pose.x) > HALF - 0.09 || Math.abs(s.pose.y) > HALF - 0.09;
    if (hit) {
      s.hit = true;
      return true;
    }
    s.hit = false;
    s.pose = driveStep(s.pose, vl, vr, 0.2, dt);
    s.t += dt;
    if (!s.trail.length || Math.hypot(s.pose.x - s.trail[s.trail.length - 1][0], s.pose.y - s.trail[s.trail.length - 1][1]) > 0.03) s.trail.push([s.pose.x, s.pose.y]);
    if (s.trail.length > 300) s.trail.shift();
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, s.hit ? "Collision : le robot est bloqué" : "Arène vue de dessus");
    const sc = (H * 0.78) / (2 * HALF);
    const ox = W * 0.5, oy = H * 0.52;
    const X = (x: number) => ox + x * sc;
    const Y = (y: number) => oy - y * sc;
    g.strokeStyle = "#78909c";
    g.lineWidth = 6;
    g.strokeRect(X(-HALF), Y(HALF), 2 * HALF * sc, 2 * HALF * sc);
    for (const o of OBST) {
      g.fillStyle = "#6d4c41";
      g.beginPath();
      g.arc(X(o.x), Y(o.y), o.r * sc, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#4fc3f755";
    g.lineWidth = 3;
    g.beginPath();
    s.trail.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, X(x), Y(y)));
    g.stroke();
    const d = ultrasound(s.pose, OBST, HALF, 1.5);
    g.strokeStyle = d < 0.45 ? COL.d : COL.c;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(s.pose.x), Y(s.pose.y));
    g.lineTo(X(s.pose.x + Math.cos(s.pose.th) * d), Y(s.pose.y + Math.sin(s.pose.th) * d));
    g.stroke();
    g.save();
    g.translate(X(s.pose.x), Y(s.pose.y));
    g.rotate(-s.pose.th);
    g.fillStyle = COL.b;
    g.fillRect(-0.12 * sc, -0.09 * sc, 0.24 * sc, 0.18 * sc);
    g.fillStyle = "#fff";
    g.fillRect(0.06 * sc, -0.04 * sc, 0.06 * sc, 0.08 * sc);
    g.restore();
  },
  readout: (s, v) => {
    const d = ultrasound(s.pose, OBST, HALF, 1.5);
    const w = ((v.vr - v.vl) / 0.2) * (180 / Math.PI);
    return [
      { label: "Distance lue par le capteur", value: d >= 1.5 ? "> 1,5 m" : `${fmt(d * 100, 3)} cm`, warn: d < 0.45 },
      { label: "Vitesse d'avance", value: `${fmt((v.vl + v.vr) / 2, 3)} m/s` },
      { label: "Vitesse de rotation", value: `${fmt(w, 3)} °/s` },
      { label: "Rayon de l'arc", value: Math.abs(v.vr - v.vl) < 1e-9 ? "droit" : `${fmt(Math.abs(0.1 * (v.vr + v.vl) / (v.vr - v.vl)), 3)} m` },
    ];
  },
});

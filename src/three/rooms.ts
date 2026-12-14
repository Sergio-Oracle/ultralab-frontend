import * as THREE from "three";
import type { LabId } from "../labs/kit";
import { bottle, canvasTex } from "./roomkit";

/** Outils donnés au décor d'une salle : tout ce qui est créé ici est libéré avec la salle. */
export interface RoomKit {
  group: THREE.Group;
  WALL_Z: number;
  BENCH_Y: number;
  shadows: boolean;
  keep<T extends { dispose(): void }>(x: T): T;
  std(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  phys(o: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial;
  box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, recv?: boolean): THREE.Mesh;
  /** Plan dessiné sur un canevas (affiche, tableau, écran), posé contre le mur du fond. */
  panel(w: number, h: number, px: number, py: number, x: number, y: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, z?: number): THREE.Mesh;
  /** Étagère murale d'une longueur donnée ; renvoie la hauteur de sa planche. */
  shelf(x0: number, x1: number, y: number): number;
  mesh(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh;
}

export interface RoomTheme {
  name: string;
  blurb: string;
  /** Peinture du haut du mur (et fond de la scène). */
  wall: number;
  /** Revêtement bas du mur : dessiné sur une tuile de 512 px répétée. */
  lower: (g: CanvasRenderingContext2D) => void;
  lowerRepeat: [number, number];
  lowerGloss: number;
  floor: [string, string];
  bench: number;
  cabinet: string;
  /** Fenêtre et étagère de réactifs : seule la salle de chimie les garde telles quelles. */
  classic?: boolean;
  window?: boolean;
  decor?: (k: RoomKit) => void;
}

// ---------------------------------------------------------------------------------------------------------------------
// Revêtements du bas des murs
const tiles = (joint: string, a: string, b: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = joint;
  g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    g.fillStyle = (i + j) % 7 === 0 ? b : a;
    g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
  }
};
const panels = (seam: string, base: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = seam;
  g.fillRect(0, 0, 512, 5);
  g.fillRect(0, 0, 5, 512);
  g.fillRect(256, 0, 3, 512);
};
const concrete = (base: string, hole: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "70,76,80"},.05)`;
    g.fillRect((i * 97) % 512, (i * 53) % 512, 14 + (i % 9), 10 + (i % 7));
  }
  g.fillStyle = hole;
  for (const [x, y] of [[64, 64], [192, 64], [320, 64], [448, 64], [64, 192], [192, 192], [320, 192], [448, 192]] as const) {
    g.beginPath();
    g.arc(x, y + 128 * (y > 100 ? 1 : 0), 7, 0, 7);
    g.fill();
  }
  g.fillStyle = "rgba(60,64,68,.35)";
  g.fillRect(0, 0, 512, 3);
};
const pegboard = (base: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(40,48,54,.55)";
  for (let y = 16; y < 512; y += 32) for (let x = 16; x < 512; x += 32) {
    g.beginPath();
    g.arc(x, y, 4.5, 0, 7);
    g.fill();
  }
};
const plaster = (base: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${i % 2 ? "255,245,225" : "120,96,60"},.07)`;
    g.fillRect((i * 71) % 512, (i * 113) % 512, 20 + (i % 13), 12 + (i % 8));
  }
};

// ---------------------------------------------------------------------------------------------------------------------
// Dessins d'affiches et d'écrans
const frameText = (g: CanvasRenderingContext2D, x: number, y: number, t: string, size: number, color: string, align: CanvasTextAlign = "left", weight = 600) => {
  g.fillStyle = color;
  g.textAlign = align;
  g.font = `${weight} ${size}px system-ui, sans-serif`;
  g.fillText(t, x, y);
};
const poster = (title: string, bar: string, bullets: string[]) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#f6f7f3";
  g.fillRect(0, 0, W, H);
  g.fillStyle = bar;
  g.fillRect(0, 0, W, 62);
  frameText(g, W / 2, 42, title, 30, "#fff", "center", 700);
  bullets.forEach((t, i) => {
    g.fillStyle = ["#2f7fb8", "#c8553d", "#1f7a4c"][i % 3];
    g.beginPath();
    g.arc(34, 108 + i * 42, 12, 0, 7);
    g.fill();
    frameText(g, 58, 116 + i * 42, t, 21, "#26323a");
  });
};
const screenText = (lines: string[], fg: string, bg: string) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.font = "600 22px ui-monospace, Menlo, monospace";
  g.textAlign = "left";
  lines.forEach((t, i) => {
    g.fillStyle = i % 4 === 3 ? "#fab40e" : fg;
    g.fillText(t, 22, 40 + i * 32);
  });
};

// ---------------------------------------------------------------------------------------------------------------------
// Petits objets de décor
function rack(k: RoomKit, x: number, h: number, kind: "serveurs" | "reseau"): void {
  const body = k.std({ color: 0xcfd5d9, roughness: 0.5 });
  const y0 = -4.9 + h / 2;
  k.box(1.25, h, 1.0, body, x, y0, k.WALL_Z + 0.65);
  const face = k.panel(1.1, h - 0.3, 220, Math.round(220 * ((h - 0.3) / 1.1)), x, y0, (g, W, H) => {
    g.fillStyle = "#2a3238";
    g.fillRect(0, 0, W, H);
    const rows = 14;
    for (let i = 0; i < rows; i++) {
      const y = 10 + i * ((H - 20) / rows);
      g.fillStyle = i % 5 === 4 ? "#3d4852" : "#56636d";
      g.fillRect(10, y, W - 20, (H - 20) / rows - 6);
      for (let j = 0; j < 6; j++) {
        g.fillStyle = (i * 7 + j * 3) % 4 === 0 ? "#fab40e" : "#3ddc84";
        g.fillRect(W - 24 - j * 14, y + 6, 7, 7);
      }
      if (kind === "reseau") {
        for (let j = 0; j < 12; j++) {
          g.fillStyle = ["#2f7fb8", "#c8553d", "#fab40e", "#1f7a4c"][(i + j) % 4];
          g.fillRect(16 + j * 11, y + 6, 6, 12);
        }
      }
    }
  }, k.WALL_Z + 1.16);
  face.position.z = k.WALL_Z + 1.17;
}

function tubeBundle(k: RoomKit, x: number, y: number, n: number): void {
  const colors = [0x2f7fb8, 0xc8553d, 0xe0a53a, 0x1f7a4c, 0x7a8791];
  for (let i = 0; i < n; i++) {
    const m = k.std({ color: colors[i % colors.length], roughness: 0.5 });
    const c = k.mesh(k.keep(new THREE.CylinderGeometry(0.03, 0.03, 1.2 + (i % 3) * 0.3, 8)), m, x + i * 0.09, y - 0.6 - (i % 3) * 0.15, k.WALL_Z + 0.12);
    c.castShadow = false;
  }
}

function pot(k: RoomKit, x: number, y: number, kind: number): void {
  const prof = [
    [[0, 0], [0.16, 0], [0.2, 0.05], [0.3, 0.32], [0.22, 0.6], [0.12, 0.7], [0.14, 0.82], [0.2, 0.88]],
    [[0, 0], [0.14, 0], [0.34, 0.12], [0.36, 0.3], [0.3, 0.36]],
    [[0, 0], [0.12, 0], [0.18, 0.08], [0.2, 0.4], [0.14, 0.62], [0.16, 0.7]],
  ][kind % 3].map(([a, b]) => new THREE.Vector2(a, b));
  const m = k.mesh(k.keep(new THREE.LatheGeometry(prof, 24)), k.std({ color: [0xc8793a, 0xb5653a, 0xd29a5c][kind % 3], roughness: 0.8, side: THREE.DoubleSide }), x, y, k.WALL_Z + 0.36);
  m.castShadow = true;
}

function hardHat(k: RoomKit, x: number, y: number): void {
  const m = k.mesh(k.keep(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), k.std({ color: 0xf2c200, roughness: 0.45 }), x, y, k.WALL_Z + 0.3);
  m.castShadow = true;
  k.mesh(k.keep(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24)), k.std({ color: 0xf2c200, roughness: 0.45 }), x, y, k.WALL_Z + 0.3);
}

const rocket = (k: RoomKit, x: number, y: number, s: number, color: number): void => {
  const body = k.std({ color, roughness: 0.4 });
  const white = k.std({ color: 0xf4f6f7, roughness: 0.4 });
  k.mesh(k.keep(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.8 * s, 16)), white, x, y + 0.4 * s, k.WALL_Z + 0.36);
  k.mesh(k.keep(new THREE.ConeGeometry(0.1 * s, 0.28 * s, 16)), body, x, y + 0.94 * s, k.WALL_Z + 0.36);
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const fin = k.mesh(k.keep(new THREE.BoxGeometry(0.02 * s, 0.22 * s, 0.14 * s)), body, x + Math.cos(a) * 0.12 * s, y + 0.1 * s, k.WALL_Z + 0.36 + Math.sin(a) * 0.12 * s);
    fin.rotation.y = -a;
  }
};

function microscope(k: RoomKit, x: number, y: number): void {
  const w = k.std({ color: 0xeceff0, roughness: 0.4 });
  const d = k.std({ color: 0x2a3238, roughness: 0.5 });
  k.mesh(k.keep(new THREE.BoxGeometry(0.5, 0.06, 0.4)), w, x, y + 0.03, k.WALL_Z + 0.36);
  k.mesh(k.keep(new THREE.BoxGeometry(0.08, 0.6, 0.08)), w, x - 0.12, y + 0.34, k.WALL_Z + 0.36);
  const tube = k.mesh(k.keep(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 14)), d, x + 0.02, y + 0.55, k.WALL_Z + 0.36);
  tube.rotation.z = -0.35;
  k.mesh(k.keep(new THREE.BoxGeometry(0.3, 0.025, 0.22)), d, x + 0.06, y + 0.24, k.WALL_Z + 0.36);
}

// ---------------------------------------------------------------------------------------------------------------------
const metal = (k: RoomKit) => k.std({ color: 0x8e9ba3, metalness: 0.7, roughness: 0.4 });

export const ROOM_THEMES: Record<LabId, RoomTheme> = {
  chimie: {
    name: "Laboratoire de chimie",
    blurb: "Paillasse en résine, faïence, étagère de réactifs",
    wall: 0x7f95a3,
    lower: tiles("#8d9ba3", "#cfdadf", "#c4d0d6"),
    lowerRepeat: [14, 5],
    lowerGloss: 0.6,
    floor: ["#68757c", "#5a666c"],
    bench: 0x66737c,
    cabinet: "#cfd6da",
    classic: true,
    window: true,
  },
  biologie: {
    name: "Laboratoire de biologie",
    blurb: "Murs clairs, microscope, boîtes de Pétri, affiche d'ADN",
    wall: 0xb9d3cc,
    lower: tiles("#a9c3bd", "#e6f1ee", "#dcebe7"),
    lowerRepeat: [14, 5],
    lowerGloss: 0.5,
    floor: ["#8fb0ad", "#7ea09d"],
    bench: 0xdfe6e5,
    cabinet: "#e4ecea",
    window: true,
    decor(k) {
      const y = k.shelf(0.2, 8.4, 3.15);
      microscope(k, 6.9, y);
      const glass = k.phys({ color: 0xcfe6ee, transparent: true, opacity: 0.38, roughness: 0.06, clearcoat: 1, depthWrite: false });
      const agar = k.phys({ color: 0xe9b86a, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false });
      for (let s = 0; s < 3; s++) for (let i = 0; i < 4; i++) {
        const p = k.mesh(k.keep(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 28)), i === 0 ? agar : glass, 0.9 + s * 0.85, y + 0.03 + i * 0.055, k.WALL_Z + 0.36);
        p.castShadow = false;
      }
      const cap = k.std({ color: 0x2f7fb8, roughness: 0.5 });
      const liquid = k.phys({ color: 0x8cc9a2, transparent: true, opacity: 0.6, roughness: 0.1, depthWrite: false });
      for (let i = 0; i < 4; i++) {
        const b = bottle(glass, liquid, cap, 0.16, 0.6);
        b.position.set(4.0 + i * 0.5, y, k.WALL_Z + 0.36);
        k.group.add(b);
      }
      k.panel(1.5, 2.0, 270, 360, -8.1, 2.6, (g, W, H) => {
        g.fillStyle = "#f6f7f3";
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#1f7a4c";
        g.fillRect(0, 0, W, 56);
        frameText(g, W / 2, 38, "ADN", 30, "#fff", "center", 700);
        for (const [c, ph] of [["#2f7fb8", 0], ["#c8553d", Math.PI]] as const) {
          g.strokeStyle = c;
          g.lineWidth = 7;
          g.beginPath();
          for (let t = 0; t <= H - 90; t += 4) {
            const x = W / 2 + Math.sin(t / 22 + ph) * 62;
            if (t === 0) g.moveTo(x, 80 + t); else g.lineTo(x, 80 + t);
          }
          g.stroke();
        }
        g.strokeStyle = "#e0a53a";
        g.lineWidth = 4;
        for (let t = 0; t <= H - 90; t += 22) {
          g.beginPath();
          g.moveTo(W / 2 + Math.sin(t / 22) * 62, 80 + t);
          g.lineTo(W / 2 + Math.sin(t / 22 + Math.PI) * 62, 80 + t);
          g.stroke();
        }
      });
    },
  },
  physique: {
    name: "Salle de physique",
    blurb: "Tableau de formules, banc d'optique, masses marquées",
    wall: 0xd9dfe2,
    lower: panels("#aeb8be", "#c9d1d6"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.3,
    floor: ["#9aa5aa", "#8a969c"],
    bench: 0x2c3a40,
    cabinet: "#d6dcdf",
    decor(k) {
      k.box(4.6, 2.6, 0.08, k.std({ color: 0x8a6a45, roughness: 0.6 }), -4.4, 2.6, k.WALL_Z + 0.03);
      k.panel(4.4, 2.4, 700, 382, -4.4, 2.6, (g, W, H) => {
        g.fillStyle = "#2f4a3f";
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 0.9;
        frameText(g, 40, 70, "F = m · a", 46, "#f1f4ef");
        frameText(g, 40, 140, "U = R · I", 46, "#f1f4ef");
        frameText(g, 40, 210, "1/f = 1/p + 1/p′", 46, "#f1f4ef");
        frameText(g, 40, 280, "T = 2π √(L/g)", 46, "#f1f4ef");
        frameText(g, 40, 350, "E = ½ m v²", 46, "#f1f4ef");
        g.strokeStyle = "#f1f4ef";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(470, 300); g.lineTo(650, 300); g.moveTo(470, 300); g.lineTo(470, 90);
        g.stroke();
        g.beginPath();
        for (let x = 0; x <= 180; x += 4) g.lineTo(470 + x, 300 - Math.abs(Math.sin(x / 28)) * 170 * Math.exp(-x / 160));
        g.stroke();
      });
      k.box(4.2, 0.08, 0.14, k.std({ color: 0x8a6a45, roughness: 0.6 }), -4.4, 1.34, k.WALL_Z + 0.1);
      const y = k.shelf(0.2, 8.4, 3.15);
      const brass = k.std({ color: 0xc8a24a, metalness: 0.85, roughness: 0.3 });
      for (let i = 0; i < 6; i++) k.mesh(k.keep(new THREE.CylinderGeometry(0.15, 0.15, 0.16 + i * 0.04, 20)), brass, 0.7 + i * 0.5, y + 0.1 + i * 0.02, k.WALL_Z + 0.36).castShadow = true;
      const prism = k.mesh(k.keep(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 3)), k.phys({ color: 0xd8ecf5, transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1, depthWrite: false }), 4.6, y + 0.25, k.WALL_Z + 0.36);
      prism.rotation.z = Math.PI / 2;
      prism.rotation.y = Math.PI / 2;
      for (let i = 0; i < 7; i++) k.mesh(k.keep(new THREE.TorusGeometry(0.1, 0.018, 8, 20)), metal(k), 5.8, y + 0.1 + i * 0.07, k.WALL_Z + 0.36).rotation.x = Math.PI / 2;
      k.panel(1.5, 2.0, 270, 360, -8.4, 2.6, poster("OPTIQUE", "#2f7fb8", ["Lentille convergente", "Foyer et distance focale", "Image réelle / virtuelle", "Grandissement"]));
    },
  },
  robotique: {
    name: "Atelier de robotique",
    blurb: "Panneau d'outils, cage de sécurité, bandes de danger",
    wall: 0xc9ced1,
    lower: pegboard("#b9c1c6"),
    lowerRepeat: [14, 5],
    lowerGloss: 0.2,
    floor: ["#8f979b", "#848c90"],
    bench: 0x4b5961,
    cabinet: "#b4bcc1",
    decor(k) {
      // bande de danger le long du mur
      k.panel(40, 0.22, 2400, 14, 0, 1.58, (g, W, H) => {
        for (let x = -H; x < W; x += H * 2) {
          g.fillStyle = "#f2c200";
          g.fillRect(0, 0, W, H);
          break;
        }
        g.fillStyle = "#1f262b";
        for (let x = -H; x < W; x += H * 2) {
          g.beginPath();
          g.moveTo(x, H); g.lineTo(x + H, 0); g.lineTo(x + H * 2, 0); g.lineTo(x + H, H);
          g.fill();
        }
      }, k.WALL_Z + 0.03);
      // cage de sécurité grillagée
      const cage = k.panel(3.2, 3.2, 320, 320, -6.8, 2.0, (g, W, H) => {
        g.clearRect(0, 0, W, H);
        g.strokeStyle = "rgba(60,70,76,.85)";
        g.lineWidth = 2;
        for (let x = 0; x <= W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        for (let y = 0; y <= H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        g.fillStyle = "#f2c200";
        g.fillRect(0, 0, W, 12);
        g.fillRect(0, 0, 12, H);
        g.fillRect(W - 12, 0, 12, H);
      }, k.WALL_Z + 0.5);
      (cage.material as THREE.MeshBasicMaterial).transparent = true;
      (cage.material as THREE.MeshBasicMaterial).alphaTest = 0.2;
      (cage.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
      const y = k.shelf(0.2, 8.4, 3.15);
      const gear = k.std({ color: 0x6b757b, metalness: 0.7, roughness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const g = k.mesh(k.keep(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12)), gear, 0.8 + i * 0.75, y + 0.28, k.WALL_Z + 0.36);
        g.rotation.x = Math.PI / 2;
        g.castShadow = true;
        k.mesh(k.keep(new THREE.BoxGeometry(0.3, 0.3, 0.3)), k.std({ color: 0xe8741e, roughness: 0.45 }), 0.8 + i * 0.75 + 0.5, y + 0.15, k.WALL_Z + 0.36).castShadow = true;
      }
      k.panel(1.5, 2.0, 270, 360, -3.2, 2.6, poster("ROBOT 3 AXES", "#e8741e", ["Base : rotation", "Épaule : élévation", "Coude : extension", "Pince : prise"]));
    },
  },
  spatial: {
    name: "Salle d'ingénierie spatiale",
    blurb: "Panneaux blancs, écran de trajectoires, maquettes de fusées",
    wall: 0xdde6ee,
    lower: panels("#9fb4c6", "#f0f4f7"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.5,
    floor: ["#aab9c6", "#9aabb9"],
    bench: 0xe7ecef,
    cabinet: "#eef2f5",
    decor(k) {
      k.box(5.2, 3.0, 0.08, k.std({ color: 0x3a4650, roughness: 0.5 }), -4.0, 2.7, k.WALL_Z + 0.03);
      k.panel(5.0, 2.8, 800, 448, -4.0, 2.7, (g, W, H) => {
        g.fillStyle = "#0e1c2c";
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect((i * 83) % W, (i * 47) % H, 2, 2); }
        g.fillStyle = "#f0b24a";
        g.beginPath(); g.arc(W * 0.45, H * 0.52, 22, 0, 7); g.fill();
        g.strokeStyle = "#3ddc84"; g.lineWidth = 3;
        for (const [rx, ry, a] of [[130, 90, 0.2], [230, 150, 0.2], [330, 210, 0.2]] as const) { g.beginPath(); g.ellipse(W * 0.45 + 30, H * 0.52, rx, ry, a, 0, 7); g.stroke(); }
        frameText(g, 24, 40, "TRANSFERT DE HOHMANN", 26, "#cfe3f5");
        frameText(g, 24, H - 24, "Δv = 3,89 km/s", 26, "#fab40e");
      });
      const y = k.shelf(0.2, 8.4, 3.15);
      rocket(k, 1.0, y, 1, 0xc8553d);
      rocket(k, 2.1, y, 0.8, 0x2f7fb8);
      rocket(k, 3.1, y, 1.2, 0xe8741e);
      const globe = k.mesh(k.keep(new THREE.SphereGeometry(0.32, 28, 18)), k.std({ color: 0x2f7fb8, roughness: 0.6 }), 5.0, y + 0.42, k.WALL_Z + 0.36);
      globe.castShadow = true;
      k.mesh(k.keep(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 20)), metal(k), 5.0, y + 0.05, k.WALL_Z + 0.36);
      k.panel(1.5, 1.5, 300, 300, 1.9, 4.5, (g, W, H) => {
        g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#003c6e"; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 8, 0, 7); g.fill();
        g.fillStyle = "#fab40e"; g.beginPath(); g.arc(W / 2, H / 2, 42, 0, 7); g.fill();
        g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.ellipse(W / 2, H / 2, 98, 52, -0.5, 0, 7); g.stroke();
      });
    },
  },
  archeologie: {
    name: "Atelier d'archéologie",
    blurb: "Plâtre sablé, poteries, caisses de fouille, coupe stratigraphique",
    wall: 0xe4d6bb,
    lower: plaster("#cdb58f"),
    lowerRepeat: [6, 3],
    lowerGloss: 0.05,
    floor: ["#8a7456", "#7b6649"],
    bench: 0x9a7b55,
    cabinet: "#a98a62",
    window: true,
    decor(k) {
      const y = k.shelf(0.2, 8.4, 3.15);
      for (let i = 0; i < 8; i++) pot(k, 0.7 + i * 0.95, y + 0.045, i);
      const y2 = k.shelf(0.2, 5.4, 1.95);
      for (let i = 0; i < 5; i++) pot(k, 0.9 + i * 0.95, y2 + 0.045, i + 1);
      for (let i = 0; i < 3; i++) k.box(0.7, 0.45, 0.5, k.std({ color: 0xb48b55 - i * 0x080808, roughness: 0.8 }), 6.4 + i * 0.82, -4.9 + 0.23 + (i % 2) * 0.46, k.WALL_Z + 0.5);
      k.panel(2.2, 2.5, 330, 375, -8.1, 2.4, (g, W, H) => {
        const cols = ["#d9c9a6", "#b99763", "#8f6b3e", "#6e5230", "#9d8f77"];
        cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 60 + i * 62); for (let x = 0; x <= W; x += 20) g.lineTo(x, 60 + i * 62 + Math.sin(x / 40 + i) * 12); g.lineTo(W, H); g.lineTo(0, H); g.fill(); });
        g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2;
        for (let x = 0; x <= W; x += 55) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, H); g.stroke(); }
        for (let y = 40; y <= H; y += 55) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        g.fillStyle = "#26323a"; g.fillRect(0, 0, W, 40);
        frameText(g, W / 2, 28, "COUPE STRATIGRAPHIQUE", 20, "#fff", "center", 700);
      });
    },
  },
  informatique: {
    name: "Salle informatique",
    blurb: "Baies de serveurs, écrans de code, affiche binaire",
    wall: 0xe3e8ec,
    lower: panels("#b4bec5", "#d3dade"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.3,
    floor: ["#8fa0ad", "#7f909d"],
    bench: 0xcfd6db,
    cabinet: "#dde2e6",
    decor(k) {
      rack(k, 6.4, 6.4, "serveurs");
      rack(k, 7.8, 6.4, "serveurs");
      for (const [x, lines] of [[-4.6, ["def pgcd(a, b):", "    while b:", "        a, b = b, a % b", "    return a", "", "print(pgcd(48, 18))", "# 6"]], [-1.4, ["01000001  65  A", "01000010  66  B", "11001000  200", "+ 01100100 100", "-----------------", "100101100  300", "retenue C = 1"]]] as const) {
        k.box(3.0, 1.9, 0.08, k.std({ color: 0x3a4650, roughness: 0.5 }), x, 2.7, k.WALL_Z + 0.03);
        k.panel(2.85, 1.75, 570, 350, x, 2.7, screenText([...lines], "#3ddc84", "#0e1c24"));
      }
      k.panel(1.5, 2.0, 270, 360, -8.1, 2.6, (g, W, H) => {
        g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#2f7fb8"; g.fillRect(0, 0, W, 56);
        frameText(g, W / 2, 38, "BINAIRE", 30, "#fff", "center", 700);
        ["0 0 0 0 = 0", "0 0 0 1 = 1", "0 0 1 0 = 2", "0 0 1 1 = 3", "0 1 0 0 = 4", "0 1 0 1 = 5", "1 1 1 1 = 15"].forEach((t, i) => frameText(g, 28, 100 + i * 36, t, 24, "#26323a", "left", 600));
      });
      const y = k.shelf(0.2, 5.0, 3.15);
      for (let i = 0; i < 6; i++) k.box(0.55, 0.1 + (i % 2) * 0.04, 0.4, k.std({ color: i % 2 ? 0x56636d : 0x8e9ba3, roughness: 0.4, metalness: 0.5 }), 0.8 + i * 0.7, y + 0.08, k.WALL_Z + 0.36).castShadow = true;
    },
  },
  telecoms: {
    name: "Laboratoire de télécommunications",
    blurb: "Antenne parabolique, spectre électromagnétique, analyseur",
    wall: 0xdde5ea,
    lower: panels("#a8b6bf", "#cdd7dd"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.3,
    floor: ["#94a3ad", "#85949e"],
    bench: 0x3a4750,
    cabinet: "#d4dce1",
    decor(k) {
      k.panel(5.6, 1.7, 896, 272, -4.2, 3.0, (g, W, H) => {
        g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
        const bands = [["Radio", "#c8553d"], ["Micro-ondes", "#e0a53a"], ["Infrarouge", "#d8c640"], ["Visible", "#3fa86a"], ["UV", "#2f7fb8"], ["X", "#5a5fb8"], ["γ", "#7a8791"]];
        bands.forEach(([t, c], i) => { g.fillStyle = c; g.fillRect(14 + i * 124, 70, 120, 90); frameText(g, 74 + i * 124, 124, t, 22, "#fff", "center", 700); });
        frameText(g, W / 2, 44, "SPECTRE ÉLECTROMAGNÉTIQUE", 28, "#26323a", "center", 700);
        frameText(g, 14, 230, "← grandes longueurs d'onde", 20, "#4a5b68");
        frameText(g, W - 14, 230, "hautes fréquences →", 20, "#4a5b68", "right");
      });
      const dish = new THREE.Mesh(k.keep(new THREE.SphereGeometry(0.8, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), k.std({ color: 0xe6eaec, roughness: 0.35, side: THREE.DoubleSide }));
      dish.rotation.x = Math.PI / 2;
      dish.position.set(5.6, 2.6, k.WALL_Z + 0.55);
      dish.castShadow = true;
      k.group.add(dish);
      k.mesh(k.keep(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8)), metal(k), 5.6, 2.6, k.WALL_Z + 0.95).rotation.x = Math.PI / 2;
      k.box(0.12, 1.6, 0.12, metal(k), 5.6, 1.9, k.WALL_Z + 0.2);
      const y = k.shelf(0.2, 3.8, 1.95);
      for (let i = 0; i < 3; i++) {
        k.mesh(k.keep(new THREE.CylinderGeometry(0.02, 0.02, 0.9 + i * 0.25, 8)), metal(k), 0.9 + i * 0.8, y + 0.5 + i * 0.12, k.WALL_Z + 0.36);
        k.mesh(k.keep(new THREE.BoxGeometry(0.25, 0.1, 0.25)), k.std({ color: 0x2a3238, roughness: 0.5 }), 0.9 + i * 0.8, y + 0.05, k.WALL_Z + 0.36);
      }
    },
  },
  reseaux: {
    name: "Salle réseaux",
    blurb: "Baies de brassage, câbles colorés, schéma de topologie",
    wall: 0xe3e9ee,
    lower: panels("#b4bec5", "#d3dade"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.3,
    floor: ["#8fa0ad", "#7f909d"],
    bench: 0x56646d,
    cabinet: "#dde2e6",
    decor(k) {
      rack(k, 6.3, 6.4, "reseau");
      rack(k, 7.7, 6.4, "reseau");
      k.box(40, 0.18, 0.5, k.std({ color: 0x9aa6ad, metalness: 0.6, roughness: 0.5 }), 0, 4.1, k.WALL_Z + 0.3);
      for (let i = 0; i < 14; i++) tubeBundle(k, -8.5 + i * 1.3, 4.0, 4);
      k.box(4.4, 2.3, 0.08, k.std({ color: 0x3a4650, roughness: 0.5 }), -3.6, 2.2, k.WALL_Z + 0.03);
      k.panel(4.25, 2.15, 680, 344, -3.6, 2.2, (g, W, H) => {
        g.fillStyle = "#f4f8fb"; g.fillRect(0, 0, W, H);
        const n: [number, number, string][] = [[90, 180, "Client"], [220, 180, "Switch"], [350, 180, "R1"], [490, 130, "R2"], [490, 250, "R3"], [610, 180, "Serveur"]];
        g.strokeStyle = "#2f7fb8"; g.lineWidth = 4;
        for (const [a, b] of [[0, 1], [1, 2], [2, 3], [2, 4], [3, 4], [3, 5], [4, 5]] as const) { g.beginPath(); g.moveTo(n[a][0], n[a][1]); g.lineTo(n[b][0], n[b][1]); g.stroke(); }
        n.forEach(([x, y, t]) => { g.fillStyle = "#003c6e"; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); frameText(g, x, y + 44, t, 20, "#26323a", "center", 700); });
        frameText(g, 24, 38, "TOPOLOGIE DU RÉSEAU", 24, "#003c6e", "left", 700);
      });
      k.panel(1.5, 2.0, 270, 360, -8.1, 2.6, poster("ADRESSAGE IPv4", "#2f7fb8", ["192.168.1.0/24", "255.255.255.0", "254 machines", "Passerelle : .1"]));
    },
  },
  cybersecurite: {
    name: "Centre de cybersécurité",
    blurb: "Murs d'écrans de surveillance, baies, affiche cadenas",
    wall: 0xdfe5ea,
    lower: panels("#aab6be", "#c6cfd5"),
    lowerRepeat: [12, 5],
    lowerGloss: 0.3,
    floor: ["#8c9ba7", "#7d8c98"],
    bench: 0x3d4a52,
    cabinet: "#d6dce0",
    decor(k) {
      rack(k, 7.4, 6.4, "serveurs");
      for (const [x, y, lines] of [[-6.2, 3.1, ["$ nmap -sS 10.0.0.0/24", "22/tcp  open  ssh", "80/tcp  open  http", "443/tcp open  https", "", "[ALERTE] 3 échecs de connexion"]], [-3.2, 3.1, ["scrypt$16384$8$1$a91c…", "sha256  e3b0c442…", "RSA  n = 3233  e = 17", "", "m = 65 → c = 2790", "c^d mod n = 65  ✔"]], [-6.2, 1.5, ["12:01 connexion admin OK", "12:03 mot de passe faux ×3", "12:03 compte verrouillé", "12:07 pare-feu : bloqué", "", "Menaces : 0 active"]], [-3.2, 1.5, ["ENTROPIE  52,4 bits", "Force brute : 9 ans", "Longueur : 8", "Alphabet : 94", "", "Verdict : moyen"]]] as const) {
        k.box(2.85, 1.45, 0.08, k.std({ color: 0x3a4650, roughness: 0.5 }), x, y, k.WALL_Z + 0.03);
        k.panel(2.7, 1.3, 540, 260, x, y, screenText([...lines], "#3ddc84", "#0e1c24"));
      }
      k.panel(1.6, 2.0, 270, 340, -0.4, 2.6, (g, W, H) => {
        g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#003c6e"; g.fillRect(0, 0, W, 56);
        frameText(g, W / 2, 38, "SÉCURITÉ", 30, "#fff", "center", 700);
        g.fillStyle = "#e0a53a"; g.beginPath(); g.roundRect(70, 150, 130, 110, 14); g.fill();
        g.strokeStyle = "#56636d"; g.lineWidth = 16; g.beginPath(); g.arc(135, 150, 46, Math.PI, 0); g.stroke();
        g.fillStyle = "#26323a"; g.beginPath(); g.arc(135, 200, 14, 0, 7); g.fill(); g.fillRect(130, 205, 10, 30);
        frameText(g, W / 2, 310, "Mot de passe long = fort", 20, "#26323a", "center");
      });
    },
  },
  batiment: {
    name: "Laboratoire de génie civil",
    blurb: "Béton brut, éprouvettes, casques, plan d'architecte",
    wall: 0xb4bcc0,
    lower: concrete("#a7afb3", "#7e878c"),
    lowerRepeat: [8, 3],
    lowerGloss: 0.1,
    floor: ["#9a9f9f", "#8c9191"],
    bench: 0x6b757b,
    cabinet: "#c1c7ca",
    decor(k) {
      k.panel(40, 0.2, 2400, 12, 0, 1.58, (g, W, H) => {
        g.fillStyle = "#f2c200"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#1f262b";
        for (let x = -H; x < W; x += H * 2) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.lineTo(x + H * 2, 0); g.lineTo(x + H, H); g.fill(); }
      }, k.WALL_Z + 0.03);
      const y = k.shelf(0.2, 8.4, 3.15);
      const conc = k.std({ color: 0x9aa1a4, roughness: 0.9 });
      for (let i = 0; i < 5; i++) k.mesh(k.keep(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 20)), conc, 0.8 + i * 0.55, y + 0.16, k.WALL_Z + 0.36).castShadow = true;
      for (let i = 0; i < 4; i++) k.box(0.3, 0.3, 0.3, conc, 3.8 + i * 0.5, y + 0.15, k.WALL_Z + 0.36).castShadow = true;
      for (let i = 0; i < 6; i++) hardHat(k, -1.2 + i * 1.0, 2.15);
      k.panel(3.4, 2.4, 680, 480, -4.6, 2.9, (g, W, H) => {
        g.fillStyle = "#1f5fa8"; g.fillRect(0, 0, W, H);
        g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 3;
        g.strokeRect(60, 90, 560, 300);
        g.beginPath(); g.moveTo(60, 240); g.lineTo(330, 240); g.moveTo(330, 90); g.lineTo(330, 390); g.moveTo(460, 240); g.lineTo(460, 390); g.stroke();
        g.setLineDash([12, 8]); g.strokeRect(120, 140, 160, 90); g.setLineDash([]);
        frameText(g, 60, 62, "PLAN — RÉSIDENCE ÉTUDIANTE · R+1", 26, "#fff", "left", 700);
        frameText(g, 620, 440, "éch. 1/100", 20, "#cfe3f5", "right");
      });
      const bar = k.std({ color: 0x7a5a3a, metalness: 0.6, roughness: 0.6 });
      for (let i = 0; i < 6; i++) k.mesh(k.keep(new THREE.CylinderGeometry(0.03, 0.03, 4.2, 8)), bar, 8.2 + (i % 3) * 0.09, -2.7, k.WALL_Z + 0.2 + (i % 2) * 0.08);
    },
  },
};

/** Ordre d'affichage dans le menu : du plus général aux spécialités. */
export const ROOM_ORDER: LabId[] = ["chimie", "biologie", "physique", "robotique", "spatial", "informatique", "reseaux", "telecoms", "cybersecurite", "archeologie", "batiment"];
void canvasTex;

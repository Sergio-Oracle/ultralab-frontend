import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** Hauteur du plan de la paillasse : les équipements y sont posés. */
export const BENCH_Y = -1.85;

/**
 * Éclairage « studio » : tonalité neutre qui garde les vraies couleurs, environnement réfléchi (le métal et le verre
 * ne sont réalistes que s'ils ont quelque chose à refléter) et ombres douces. Sert à la salle et à l'aperçu de l'accueil.
 */
export function applyStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, shadows: boolean): () => void {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  const rt = pmrem.fromScene(env, 0.04);
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.5;
  env.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return () => {
    rt.dispose();
    scene.environment = null;
  };
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Bouteille de réactif : lathe (épaule, goulot) + bouchon. */
function bottle(glass: THREE.Material, liquid: THREE.Material, cap: THREE.Material, r: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const prof = [
    [0, 0], [r * 0.92, 0], [r, h * 0.04], [r, h * 0.62], [r * 0.9, h * 0.76], [r * 0.38, h * 0.86], [r * 0.34, h * 0.98],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), glass);
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h * 0.5, 20), liquid);
  fill.position.y = h * 0.28;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.4, r * 0.4, h * 0.1, 16), cap);
  top.position.y = h * 1.0;
  body.castShadow = true;
  g.add(fill, body, top);
  return g;
}

/**
 * Salle de travaux pratiques : paillasse en résine, carrelage mural, fenêtre, étagère de réactifs, horloge, affiche de sécurité.
 * Le plan de travail est à `BENCH_Y` ; le mur du fond à z = −3,4. Tout est du maillage simple (peu coûteux), éclairé par l'environnement.
 */
export function createRoom(scene: THREE.Scene, shadows: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group();
  group.name = "salle";
  const res: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => (res.push(x), x);
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial(o));
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, recv = true) => {
    const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = recv;
    group.add(mesh);
    return mesh;
  };
  scene.background = new THREE.Color(0x7f95a3);

  // --- murs : faïence blanche à mi-hauteur, peinture au-dessus
  const WALL_Z = -3.4;
  const tiles = canvasTex(
    512,
    512,
    (g) => {
      g.fillStyle = "#8d9ba3"; // joints
      g.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          g.fillStyle = (i + j) % 7 === 0 ? "#c4d0d6" : "#cfdadf";
          g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
        }
      }
    },
    [14, 5],
  );
  keep(tiles);
  const tileWall = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 5.4)), phys({ map: tiles, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  tileWall.position.set(0, -1.2 + 0.0, WALL_Z);
  tileWall.receiveShadow = true;
  const paint = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 7)), std({ color: 0x7f95a3, roughness: 0.95 }));
  paint.position.set(0, 4.9, WALL_Z);
  paint.receiveShadow = true;
  const rail = box(40, 0.07, 0.07, std({ color: 0xe9eef0, metalness: 0.2, roughness: 0.4 }), 0, 1.5, WALL_Z + 0.04);
  group.add(tileWall, paint);
  void rail;

  // --- sol
  const floor = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(40, 30)),
    std({
      map: keep(
        canvasTex(256, 256, (g) => {
          g.fillStyle = "#68757c";
          g.fillRect(0, 0, 256, 256);
          g.strokeStyle = "#5a666c";
          g.lineWidth = 3;
          g.strokeRect(0, 0, 256, 256);
        }, [20, 15]),
      ),
      roughness: 0.55,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -4.9, -2);
  floor.receiveShadow = true;
  group.add(floor);

  // --- paillasse : plan de travail en résine époxy noire, chant aluminium, caissons blancs
  const top = box(40, 0.14, 3.8, phys({ color: 0x3a444b, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 0, BENCH_Y - 0.07, -0.05);
  top.castShadow = false;
  box(40, 0.05, 0.05, std({ color: 0xc4ccd1, metalness: 1, roughness: 0.3 }), 0, BENCH_Y - 0.13, 1.87, false);
  const doors = canvasTex(
    512,
    256,
    (g) => {
      g.fillStyle = "#cfd6da";
      g.fillRect(0, 0, 512, 256);
      g.strokeStyle = "#b4bdc2";
      g.lineWidth = 4;
      for (let i = 0; i < 2; i++) g.strokeRect(i * 256 + 6, 8, 244, 240);
      g.fillStyle = "#9aa4aa";
      g.fillRect(120, 20, 12, 52);
      g.fillRect(256 + 120, 20, 12, 52);
    },
    [12, 1],
  );
  keep(doors);
  const cab = new THREE.Mesh(keep(new THREE.BoxGeometry(40, 3.0, 3.5)), std({ map: doors, roughness: 0.6 }));
  cab.position.set(0, BENCH_Y - 0.14 - 1.5, 0);
  cab.receiveShadow = true;
  group.add(cab);

  // --- fenêtre (le ciel est une surface lumineuse : elle ne dépend d'aucune lumière)
  const WIN = { x: -4.7, y: 2.9, w: 3.4, h: 2.6 };
  const sky = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(WIN.w, WIN.h)),
    keep(
      new THREE.MeshBasicMaterial({
        map: keep(
          canvasTex(64, 128, (g) => {
            const gr = g.createLinearGradient(0, 0, 0, 128);
            gr.addColorStop(0, "#9fd0f2");
            gr.addColorStop(1, "#eaf6ff");
            g.fillStyle = gr;
            g.fillRect(0, 0, 64, 128);
          }),
        ),
        toneMapped: false,
      }),
    ),
  );
  sky.position.set(WIN.x, WIN.y, WALL_Z + 0.01);
  group.add(sky);
  const frameM = std({ color: 0xf2f4f5, roughness: 0.5 });
  const fr = 0.12;
  box(WIN.w + fr * 2, fr, 0.16, frameM, WIN.x, WIN.y + WIN.h / 2 + fr / 2, WALL_Z + 0.06);
  box(WIN.w + fr * 2, fr, 0.16, frameM, WIN.x, WIN.y - WIN.h / 2 - fr / 2, WALL_Z + 0.06);
  box(fr, WIN.h, 0.16, frameM, WIN.x - WIN.w / 2 - fr / 2, WIN.y, WALL_Z + 0.06);
  box(fr, WIN.h, 0.16, frameM, WIN.x + WIN.w / 2 + fr / 2, WIN.y, WALL_Z + 0.06);
  box(0.07, WIN.h, 0.1, frameM, WIN.x, WIN.y, WALL_Z + 0.05);
  box(WIN.w, 0.07, 0.1, frameM, WIN.x, WIN.y + 0.3, WALL_Z + 0.05);
  // store vénitien relevé aux deux tiers
  for (let i = 0; i < 6; i++) box(WIN.w, 0.045, 0.05, std({ color: 0xdfe4e6, roughness: 0.6 }), WIN.x, WIN.y + WIN.h / 2 - 0.1 - i * 0.1, WALL_Z + 0.1, false);

  // --- étagère de réactifs
  const glass = phys({ color: 0xcfe6ee, transparent: true, opacity: 0.38, roughness: 0.06, clearcoat: 1, depthWrite: false });
  const amber = phys({ color: 0x8a4b12, transparent: true, opacity: 0.8, roughness: 0.1, depthWrite: false });
  const caps = [std({ color: 0x1d2a33, roughness: 0.5 }), std({ color: 0xc8553d, roughness: 0.5 }), std({ color: 0x2f7fb8, roughness: 0.5 })];
  const liquids = [
    phys({ color: 0x7fb6d6, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false }),
    phys({ color: 0xe9e9e4, transparent: true, opacity: 0.6, roughness: 0.1, depthWrite: false }),
    phys({ color: 0xe0a53a, transparent: true, opacity: 0.6, roughness: 0.1, depthWrite: false }),
    phys({ color: 0x8cc9a2, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false }),
  ];
  const SHELF_Y = 3.15;
  box(8.4, 0.09, 0.62, std({ color: 0xcdb48d, roughness: 0.7 }), 3.4, SHELF_Y, WALL_Z + 0.34);
  box(0.07, 0.62, 0.6, std({ color: 0x8e9ba3, metalness: 0.7, roughness: 0.4 }), -0.7, SHELF_Y - 0.33, WALL_Z + 0.31, false);
  box(0.07, 0.62, 0.6, std({ color: 0x8e9ba3, metalness: 0.7, roughness: 0.4 }), 7.5, SHELF_Y - 0.33, WALL_Z + 0.31, false);
  for (let i = 0; i < 12; i++) {
    const h = 0.5 + ((i * 37) % 5) * 0.06;
    const r = 0.13 + ((i * 11) % 3) * 0.02;
    const b = bottle(i % 3 === 0 ? amber : glass, liquids[i % liquids.length], caps[i % caps.length], r, h);
    b.position.set(-0.3 + i * 0.68, SHELF_Y + 0.045, WALL_Z + 0.36);
    group.add(b);
    b.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
    keep({ dispose: () => b.traverse((o) => (o as THREE.Mesh).geometry?.dispose()) });
  }

  // --- horloge
  const clock = new THREE.Mesh(
    keep(new THREE.CircleGeometry(0.42, 40)),
    keep(
      new THREE.MeshBasicMaterial({
        toneMapped: false,
        map: keep(
          canvasTex(256, 256, (g) => {
            g.fillStyle = "#f7f9f9";
            g.beginPath();
            g.arc(128, 128, 126, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = "#2a3238";
            g.lineWidth = 8;
            g.stroke();
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2;
              g.lineWidth = i % 3 === 0 ? 8 : 4;
              g.beginPath();
              g.moveTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104);
              g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118);
              g.stroke();
            }
            g.lineCap = "round";
            g.lineWidth = 9;
            g.beginPath();
            g.moveTo(128, 128);
            g.lineTo(128 + Math.sin(2.1) * 62, 128 - Math.cos(2.1) * 62);
            g.stroke();
            g.lineWidth = 6;
            g.beginPath();
            g.moveTo(128, 128);
            g.lineTo(128 + Math.sin(0.2) * 92, 128 - Math.cos(0.2) * 92);
            g.stroke();
          }),
        ),
      }),
    ),
  );
  clock.position.set(1.2, 4.7, WALL_Z + 0.02);
  group.add(clock);

  // --- affiche de sécurité
  const poster = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(1.35, 1.8)),
    keep(
      new THREE.MeshBasicMaterial({
        toneMapped: false,
        map: keep(
          canvasTex(270, 360, (g) => {
            g.fillStyle = "#f6f7f3";
            g.fillRect(0, 0, 270, 360);
            g.fillStyle = "#1f7a4c";
            g.fillRect(0, 0, 270, 62);
            g.fillStyle = "#fff";
            g.font = "700 30px system-ui, sans-serif";
            g.textAlign = "center";
            g.fillText("SÉCURITÉ", 135, 42);
            g.fillStyle = "#26323a";
            g.font = "600 21px system-ui, sans-serif";
            ["Blouse fermée", "Lunettes", "Gants", "Cheveux attachés", "Ni boire ni manger", "Signaler tout incident"].forEach((t, i) => {
              g.fillStyle = ["#2f7fb8", "#c8553d", "#1f7a4c"][i % 3];
              g.beginPath();
              g.arc(34, 108 + i * 42, 12, 0, Math.PI * 2);
              g.fill();
              g.fillStyle = "#26323a";
              g.textAlign = "left";
              g.fillText(t, 58, 116 + i * 42);
            });
          }),
        ),
      }),
    ),
  );
  poster.position.set(-8.1, 2.6, WALL_Z + 0.02);
  group.add(poster);

  // --- éclairage : une source principale à ombres douces, le reste vient de l'environnement
  const key = new THREE.DirectionalLight(0xfff4e6, 3.0);
  key.position.set(-3.2, 6.5, 6);
  key.target.position.set(0, -1.6, 0);
  key.castShadow = shadows;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -8;
  sc.right = 8;
  sc.top = 6;
  sc.bottom = -6;
  sc.near = 0.5;
  sc.far = 30;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const fill = new THREE.DirectionalLight(0xdbe9f5, 0.6);
  fill.position.set(6, 2, 5);
  group.add(key, key.target, fill, new THREE.HemisphereLight(0xe9f2f8, 0x8a969c, 0.25));

  scene.add(group);
  return {
    group,
    dispose() {
      scene.remove(group);
      for (const r of res) r.dispose();
    },
  };
}

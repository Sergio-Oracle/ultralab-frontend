// Prépare les ressources tierces servies en local (aucun CDN à l'exécution) :
//  - WASM MediaPipe, copié depuis node_modules ;
//  - modèle Hand Landmarker, téléchargé une fois depuis le dépôt de modèles de Google.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const wasmSrc = "node_modules/@mediapipe/tasks-vision/wasm";
if (existsSync(wasmSrc)) {
  mkdirSync("public/wasm", { recursive: true });
  for (const f of readdirSync(wasmSrc)) copyFileSync(join(wasmSrc, f), join("public/wasm", f));
  console.log("WASM MediaPipe copié dans public/wasm");
}

const model = "public/models/hand_landmarker.task";
if (!existsSync(model) || statSync(model).size < 1_000_000) {
  mkdirSync("public/models", { recursive: true });
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Téléchargement du modèle impossible : HTTP ${res.status}`);
  writeFileSync(model, Buffer.from(await res.arrayBuffer()));
  console.log("Modèle Hand Landmarker téléchargé");
}

// v86 : émulateur x86 en WebAssembly (BSD-2). Le moteur vient de node_modules ; les BIOS et le noyau Linux
// (Buildroot 6.8, 32 bits) sont ceux du projet v86 (github.com/copy/v86), téléchargés une fois.
const V86_SRC = "node_modules/v86/build";
if (existsSync(V86_SRC)) {
  mkdirSync("public/v86", { recursive: true });
  for (const f of ["libv86.mjs", "v86.wasm"]) copyFileSync(join(V86_SRC, f), join("public/v86", f));
  const ASSETS = [
    ["seabios.bin", "https://raw.githubusercontent.com/copy/v86/master/bios/seabios.bin", 100_000],
    ["vgabios.bin", "https://raw.githubusercontent.com/copy/v86/master/bios/vgabios.bin", 30_000],
    ["linux.bin", "https://i.copy.sh/buildroot-bzimage68.bin", 5_000_000],
  ];
  for (const [name, url, min] of ASSETS) {
    const dest = join("public/v86", name);
    if (existsSync(dest) && statSync(dest).size >= min) continue;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Téléchargement impossible (${name}) : HTTP ${res.status}`);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`v86 : ${name} téléchargé`);
  }
}

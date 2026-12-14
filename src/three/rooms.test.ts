import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { LABS } from "../labs/kit";
import { createRoom } from "./room";
import { ROOM_ORDER, ROOM_THEMES } from "./rooms";

beforeAll(() => {
  // Pas de navigateur : un faux canevas dont chaque méthode renvoie encore un faux objet (dégradés compris).
  const fake: object = new Proxy(function () {}, { get: () => fake, set: () => true, apply: () => fake });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => fake }) };
});

describe("salles de TP par domaine", () => {
  it("chaque domaine a sa salle, listée une seule fois dans le menu", () => {
    expect([...ROOM_ORDER].sort()).toEqual(LABS.map((l) => l.id).sort());
    for (const id of ROOM_ORDER) expect(ROOM_THEMES[id].name.length).toBeGreaterThan(5);
  });

  it("les salles sont toutes différentes (couleur du mur, du plan de travail ou revêtement)", () => {
    const sig = ROOM_ORDER.map((id) => `${ROOM_THEMES[id].wall}-${ROOM_THEMES[id].bench}-${ROOM_THEMES[id].floor[0]}`);
    expect(new Set(sig).size).toBe(sig.length);
  });

  for (const id of ROOM_ORDER) {
    it(`salle « ${id} » : se construit, se libère, sans fuite dans la scène`, () => {
      const scene = new THREE.Scene();
      const room = createRoom(scene, false, id);
      let meshes = 0;
      room.group.traverse((o) => (o as THREE.Mesh).isMesh && meshes++);
      expect(meshes).toBeGreaterThan(15);
      expect(scene.children).toContain(room.group);
      room.dispose();
      expect(scene.children).not.toContain(room.group);
    });
  }
});

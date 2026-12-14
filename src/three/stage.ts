import * as THREE from "three";
import type { Equipment } from "../labs/kit";
import type { Pageable, SceneObject } from "../objects/types";
import { AnnotationLayer } from "./annotations";
import { applyOrbit, applyRoll, applySpin } from "./orbit";
import { Panel3D } from "./panel3d";
import { applyStudio, BENCH_Y, createRoom } from "./room";

interface Home {
  position: THREE.Vector3;
  scale: number;
}
interface Grab {
  hand: string;
  obj: SceneObject;
  /** Décalage entre le point saisi et le centre de l'objet, dans le plan z=0. */
  offset: THREE.Vector3;
}
interface Two {
  obj: SceneObject;
  baseScale: number;
  baseQuat: THREE.Quaternion;
  offset: THREE.Vector3;
}
interface Orbit {
  hand: string;
  obj: SceneObject;
  x: number;
  y: number;
}

/** Profondeur du panneau de commande : devant tous les équipements. */
const PANEL_Z = 0.9;

/** Marge (unités monde) autour d'un objet où la visée compte encore : la main n'est jamais parfaitement précise. */
const AIM_TOLERANCE = 0.15;

/** Scène 3D : une liste d'objets de tout type, saisissables à une ou deux mains, et un curseur par main. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  private readonly objects: SceneObject[] = [];
  private readonly homes = new Map<string, Home>();
  private readonly cursors = new Map<string, THREE.Mesh>();
  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly box = new THREE.Box3();
  readonly annotations: AnnotationLayer;
  private grab: Grab | null = null;
  private two: Two | null = null;
  private orbit: Orbit | null = null;
  private hover: SceneObject | null = null;
  private panel: Panel3D | null = null;
  /** Main (ou "souris") qui tient un appui sur le panneau : plus rien d'autre ne réagit à ce geste. */
  private panelHand: string | null = null;
  private readonly room: { dispose(): void } | null = null;
  /** Objets déjà manipulés par l'utilisateur : ils cessent de tourner seuls. */
  private readonly touched = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.camera.position.set(0, 0, 6);

    // Salle de travaux pratiques réaliste ; ?salle=0 revient au fond sombre (appareils modestes), ?ombres=0 coupe les ombres.
    const q = new URLSearchParams(location.search);
    if (q.get("salle") !== "0") {
      const shadows = q.get("ombres") !== "0";
      applyStudio(this.renderer, this.scene, shadows);
      this.room = createRoom(this.scene, shadows);
    } else {
      applyStudio(this.renderer, this.scene, false); // fond sombre, mais mêmes matières : le métal et le verre ont un environnement à refléter
      this.scene.background = new THREE.Color(0x070b10);
      const grid = new THREE.GridHelper(20, 40, 0x16303f, 0x0d1d29);
      grid.rotation.x = Math.PI / 2;
      grid.position.z = -0.6;
      this.scene.add(grid);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4);
      sun.position.set(3, 4, 5);
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.5), sun);
    }
    this.annotations = new AnnotationLayer(this.scene, this.camera);

    // Souris : même panneau 3D que la main (appui, glissé sur une piste, survol).
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const [x, y] = this.norm(e.clientX, e.clientY);
      if (this.panelPress("souris", x, y)) canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      const [x, y] = this.norm(e.clientX, e.clientY);
      if (this.panelHand === "souris") this.panelDrag(x, y);
      else this.panelHover(x, y);
    });
    const up = () => this.panelRelease("souris");
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    this.resize();
    addEventListener("resize", () => this.resize());
  }

  private norm(clientX: number, clientY: number): [number, number] {
    const r = this.renderer.domElement.getBoundingClientRect();
    return [(clientX - r.left) / r.width, (clientY - r.top) / r.height];
  }

  // ---- panneau de commande 3D ---------------------------------------------------------------

  /** Affiche le panneau de commande de cet équipement (ou le retire si null). */
  setPanel(eq: Equipment | null, opts: { onRemove?: () => void; onClose?: () => void; experimentOpen?: boolean } = {}): void {
    if (this.panel) {
      this.panelRelease(this.panelHand ?? "");
      this.scene.remove(this.panel.mesh);
      this.panel.dispose();
      this.panel = null;
    }
    if (!eq) return;
    const p = new Panel3D(eq, opts.onRemove ?? (() => {}), opts.onClose ?? (() => this.setPanel(null)), opts.experimentOpen);
    p.onResize = () => this.layoutPanel();
    this.panel = p;
    if (this.narrow) p.fold(true); // sur téléphone en portrait, le panneau ne doit pas cacher le montage : il s'ouvre d'un toucher
    p.mesh.position.z = PANEL_Z;
    this.scene.add(p.mesh);
    this.layoutPanel();
  }

  /** Écran en portrait : tout est plus petit et empilé. */
  get narrow(): boolean {
    return this.camera.aspect < 1;
  }

  get panelFor(): Equipment | null {
    return this.panel?.eq ?? null;
  }

  /** Le panneau courant, pour les tests et la démonstration. */
  get panelView(): Panel3D | null {
    return this.panel;
  }

  /** Taille et place du panneau : coin haut-droit sur écran large, bandeau bas sur écran étroit ; toujours lisible. */
  private layoutPanel(): void {
    const p = this.panel;
    if (!p) return;
    const dist = this.camera.position.z - PANEL_Z;
    const hh = dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const hw = hh * this.camera.aspect;
    const margin = 0.12;
    const narrow = this.camera.aspect < 1;
    let pw = narrow ? hw * 2 - margin * 2 : Math.min(3.4, hw * 0.7);
    let ph = pw * p.aspect;
    // Marges : la barre d'outils (haut) et l'aperçu caméra (bas droite) restent dégagés sur écran large.
    const top = narrow ? 0.06 : 0.14;
    const bottom = narrow ? 0.02 : 0.2;
    const cap = hh * 2 * (narrow ? 0.62 : 1 - top - bottom);
    if (ph > cap) {
      ph = cap;
      pw = ph / p.aspect;
    }
    p.mesh.scale.set(pw, ph, 1);
    p.mesh.position.x = narrow ? 0 : hw - pw / 2 - margin;
    p.mesh.position.y = narrow ? -hh + ph / 2 + margin : hh - hh * 2 * top - ph / 2;
    p.mesh.updateMatrixWorld();
  }

  /** Point (uv) du panneau sous le curseur écran [0,1] ; `inside` faux si on est à côté. */
  private panelUV(x: number, y: number): { uv: THREE.Vector2; inside: boolean } | null {
    const p = this.panel;
    if (!p) return null;
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, -(y * 2 - 1)), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -PANEL_Z);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(plane, hit)) return null;
    const s = p.mesh.scale;
    const u = (hit.x - p.mesh.position.x) / s.x + 0.5;
    const v = (hit.y - p.mesh.position.y) / s.y + 0.5;
    return { uv: new THREE.Vector2(u, v), inside: u >= 0 && u <= 1 && v >= 0 && v <= 1 };
  }

  /** Vrai si l'appui a touché le panneau : le geste lui appartient jusqu'au relâchement. */
  panelPress(hand: string, x: number, y: number): boolean {
    if (this.panelHand) return false;
    const h = this.panelUV(x, y);
    if (!h || !h.inside || !this.panel!.press(h.uv)) return false;
    this.panelHand = hand;
    return true;
  }

  panelDrag(x: number, y: number): void {
    const h = this.panelUV(x, y);
    if (h) this.panel?.drag(h.uv);
  }

  panelHover(x: number, y: number): void {
    const h = this.panelUV(x, y);
    this.panel?.hover(h && h.inside ? h.uv : null);
  }

  panelRelease(hand: string): void {
    if (this.panelHand !== hand) return;
    this.panelHand = null;
    this.panel?.release();
  }

  /** Le curseur (écran [0,1]) est-il sur le panneau ? Sert à ne pas poser d'étiquette ni saisir ce qui est derrière. */
  overPanel(x: number, y: number): boolean {
    return !!this.panelUV(x, y)?.inside;
  }

  // ---- objets -------------------------------------------------------------------------------

  add(obj: SceneObject, x = 0): void {
    // Chaque nouvel objet est légèrement plus en avant : il passe devant les précédents et est visé en premier.
    obj.root.position.set(x, 0, this.objects.length * 0.02);
    this.objects.push(obj);
    this.scene.add(obj.root);
    if (this.room) {
      obj.root.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh) return;
        m.receiveShadow = true;
        m.castShadow = !(m.material as THREE.Material).transparent;
      });
      if (obj.rests) {
        // Posé sur la paillasse : le point le plus bas du modèle touche le plan de travail.
        obj.root.updateWorldMatrix(true, true);
        const b = new THREE.Box3();
        obj.root.traverse((n) => {
          const m = n as THREE.Mesh;
          if (m.isMesh && m.visible) b.expandByObject(m);
        });
        if (Number.isFinite(b.min.y)) obj.root.position.y += BENCH_Y - b.min.y;
      }
    }
    this.homes.set(obj.id, { position: obj.root.position.clone(), scale: 1 });
  }

  remove(id: string): void {
    const i = this.objects.findIndex((o) => o.id === id);
    if (i < 0) return;
    const [obj] = this.objects.splice(i, 1);
    if (this.grab?.obj === obj) this.grab = null;
    if (this.two?.obj === obj) this.two = null;
    if (this.orbit?.obj === obj) this.orbit = null;
    if (this.hover === obj) this.hover = null;
    if (this.panel && this.panel.eq === (obj as unknown)) this.setPanel(null);
    this.scene.remove(obj.root);
    this.homes.delete(id);
    this.touched.delete(id);
    this.annotations.removeAllFor(id);
    obj.dispose();
  }

  clear(): void {
    for (const o of [...this.objects]) this.remove(o.id);
  }

  list(): readonly SceneObject[] {
    return this.objects;
  }

  /** Le contenu à pages le plus récent : cible des balayages et des flèches du clavier. */
  pageable(): { obj: SceneObject; pages: Pageable } | null {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const pages = this.objects[i].pages;
      if (pages) return { obj: this.objects[i], pages };
    }
    return null;
  }

  /** Remet tous les objets à leur place, leur taille et leur inclinaison d'origine. */
  resetAll(): void {
    this.grab = null;
    this.two = null;
    this.orbit = null;
    for (const o of this.objects) {
      const h = this.homes.get(o.id)!;
      o.root.position.copy(h.position);
      o.root.scale.setScalar(h.scale);
      o.root.quaternion.identity();
      o.setState("idle");
    }
    this.touched.clear(); // les objets 3D reprennent leur rotation lente
    this.hover = null;
  }

  // ---- visée et curseurs --------------------------------------------------------------------

  private resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.layoutPanel();
  }

  /** Point du plan z=0 sous le curseur (coordonnées écran [0,1], origine en haut à gauche). */
  private planePoint(x: number, y: number): THREE.Vector3 | null {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, -(y * 2 - 1)), this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.plane, p) ? p : null;
  }

  /** Objet visé en `p` : le plus récent d'abord, avec une marge de tolérance. */
  private pick(p: THREE.Vector3): SceneObject | null {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      this.box.setFromObject(this.objects[i].root).expandByScalar(AIM_TOLERANCE);
      if (p.x >= this.box.min.x && p.x <= this.box.max.x && p.y >= this.box.min.y && p.y <= this.box.max.y) return this.objects[i];
    }
    return null;
  }

  private cursor(hand: string): THREE.Mesh {
    let c = this.cursors.get(hand);
    if (!c) {
      c = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf0b24a }));
      this.cursors.set(hand, c);
      this.scene.add(c);
    }
    return c;
  }

  moveCursor(hand: string, x: number, y: number, pinching: boolean): void {
    const p = this.planePoint(x, y);
    if (!p) return;
    const c = this.cursor(hand);
    c.position.copy(p);
    c.position.z = 0.5;
    (c.material as THREE.MeshBasicMaterial).color.set(pinching ? 0xffffff : 0xf0b24a);
    c.scale.setScalar(pinching ? 0.7 : 1);
    this.annotations.hoverAt(x, y); // l'étiquette proche du curseur de la main se met en évidence
    if (this.panelHand === hand) {
      this.panelDrag(x, y);
      return;
    }
    if (this.panel && !this.grab && !this.two && !this.orbit) {
      const h = this.panelUV(x, y);
      this.panel.hover(h && h.inside ? h.uv : null);
      if (h?.inside) {
        this.setHover(null);
        return;
      }
    }
    if (this.grab?.hand === hand) {
      this.grab.obj.root.position.x = p.x - this.grab.offset.x;
      this.grab.obj.root.position.y = p.y - this.grab.offset.y;
    } else if (!this.grab && !this.two && !this.orbit) {
      this.setHover(this.pick(p));
    }
  }

  private setHover(obj: SceneObject | null): void {
    if (obj === this.hover) return;
    this.hover?.setState("idle");
    this.hover = obj;
    obj?.setState("hover");
  }

  /**
   * Point de surface sous la souris (coordonnées du navigateur), exprimé dans le repère de l'objet touché.
   * Sert à poser une annotation. Ignore les objets qui n'en acceptent pas.
   */
  pickSurface(clientX: number, clientY: number): { obj: SceneObject; point: [number, number, number] } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1)), this.camera);
    const owners = new Map<THREE.Object3D, SceneObject>();
    const meshes: THREE.Object3D[] = [];
    for (const o of this.objects) {
      if (!o.annotatable) continue;
      o.root.updateWorldMatrix(true, true);
      o.root.traverse((n) => {
        if ((n as THREE.Mesh).isMesh) {
          owners.set(n, o);
          meshes.push(n);
        }
      });
    }
    const hit = this.ray.intersectObjects(meshes, false)[0];
    const obj = hit && owners.get(hit.object);
    if (!hit || !obj) return null;
    const p = obj.root.worldToLocal(hit.point.clone());
    return { obj, point: [p.x, p.y, p.z] };
  }

  /** Étiquette sous la souris, pour la supprimer. */
  pickNote(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    return this.annotations.pickAt((clientX - r.left) / r.width, (clientY - r.top) / r.height);
  }

  // ---- saisie à une main --------------------------------------------------------------------

  /** Tente de saisir l'objet visé. Renvoie vrai si le pincement a eu lieu sur un objet. */
  tryGrab(hand: string, x: number, y: number): boolean {
    if (this.grab || this.two || this.orbit || this.panelHand) return false;
    if (this.panelPress(hand, x, y)) return true; // le panneau est devant : il prend l'appui
    if (this.overPanel(x, y)) return false;
    const p = this.planePoint(x, y);
    const obj = p && this.pick(p);
    if (!p || !obj) return false;
    this.hover = null;
    this.grab = { hand, obj, offset: p.clone().sub(obj.root.position) };
    this.touched.add(obj.id);
    obj.setState("active");
    return true;
  }

  release(hand: string): void {
    this.panelRelease(hand);
    if (this.grab?.hand !== hand) return;
    this.grab.obj.setState("idle");
    this.grab = null;
  }

  removeCursor(hand: string): void {
    const c = this.cursors.get(hand);
    if (c) {
      this.scene.remove(c);
      this.cursors.delete(hand);
    }
    this.release(hand);
    this.orbitEnd(hand);
  }

  // ---- rotation 3D libre (index pointé) -----------------------------------------------------

  /** Début du pointage : si l'index est sur un objet pivotable, il est verrouillé comme cible jusqu'à la fin du geste. */
  orbitBegin(hand: string, x: number, y: number): boolean {
    if (this.grab || this.two || this.orbit || this.panelHand || this.overPanel(x, y)) return false;
    const p = this.planePoint(x, y);
    const obj = p && this.pick(p);
    if (!obj || !obj.orbitable) return false;
    this.hover = null;
    this.orbit = { hand, obj, x, y };
    this.touched.add(obj.id);
    obj.setState("active");
    return true;
  }

  orbitMove(hand: string, x: number, y: number): void {
    if (this.orbit?.hand !== hand) return;
    applyOrbit(this.orbit.obj.root.quaternion, x - this.orbit.x, y - this.orbit.y);
    this.orbit.x = x;
    this.orbit.y = y;
  }

  orbitEnd(hand: string): void {
    if (this.orbit?.hand !== hand) return;
    this.orbit.obj.setState("idle");
    this.orbit = null;
  }

  // ---- saisie à deux mains ------------------------------------------------------------------

  /** Début du geste à deux mains. Vrai si un objet est visé, ou déjà saisi par une des deux mains. */
  beginTwoHand(x: number, y: number): boolean {
    const p = this.planePoint(x, y);
    if (!p) return false;
    const obj = this.grab?.obj ?? this.pick(p);
    if (!obj) return false;
    this.grab = null;
    this.hover = null;
    this.orbit?.obj.setState("idle");
    this.orbit = null;
    this.touched.add(obj.id);
    this.two = {
      obj,
      baseScale: obj.root.scale.x,
      baseQuat: obj.root.quaternion.clone(),
      offset: p.clone().sub(obj.root.position),
    };
    obj.setState("active");
    return true;
  }

  /** `scale` relatif au début, `rotation` cumulée en radians (sens horaire à l'écran positif). */
  updateTwoHand(x: number, y: number, scale: number, rotation: number): void {
    if (!this.two) return;
    const { obj, baseScale, baseQuat, offset } = this.two;
    const p = this.planePoint(x, y);
    if (p) {
      obj.root.position.x = p.x - offset.x;
      obj.root.position.y = p.y - offset.y;
    }
    obj.root.scale.setScalar(baseScale * scale);
    applyRoll(obj.root.quaternion, baseQuat, rotation);
  }

  endTwoHand(): void {
    if (!this.two) return;
    this.two.obj.setState("idle");
    this.two = null;
  }

  // ---- état et rendu ------------------------------------------------------------------------

  get grabbed(): boolean {
    return this.grab !== null;
  }

  get twoHanded(): boolean {
    return this.two !== null;
  }

  get orbiting(): boolean {
    return this.orbit !== null;
  }

  /** Échelle de l'objet manipulé en ce moment, sinon de l'objet visé, sinon du dernier ajouté. */
  get focusScale(): number | null {
    const o = this.two?.obj ?? this.grab?.obj ?? this.hover ?? this.objects[this.objects.length - 1];
    return o ? o.root.scale.x : null;
  }

  private lastRender = performance.now();

  render(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastRender) / 1000); // plafonné : un onglet en veille ne fait pas « sauter » les animations
    this.lastRender = now;
    for (const o of this.objects) o.update?.(dt);
    for (const o of this.objects) if (o.spins && !this.touched.has(o.id)) applySpin(o.root.quaternion, 0.008);
    this.annotations.update();
    this.panel?.tick();
    this.renderer.render(this.scene, this.camera);
  }
}

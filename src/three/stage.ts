import * as THREE from "three";
import { isEquipment, type Equipment, type HandleSpec } from "../labs/kit";
import type { SceneObject } from "../objects/types";
import { applyOrbit, applyRoll, applySpin } from "./orbit";
import { Panel3D } from "./panel3d";
import { applyStudio, BENCH_Y, createRoom } from "./room";
import { DEFAULT_BACKDROP, type Backdrop } from "./backdrop";
import type { LabId } from "../labs/kit";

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

/** Glissé en cours sur une pièce d'équipement (robinet, masse, cavalier…). */
interface HandleDrag {
  hand: string;
  eq: Equipment;
  spec: HandleSpec;
  v0: number;
  /** Position de départ du pointeur et direction de la course de la pièce, en demi-hauteurs d'écran. */
  p0: THREE.Vector2;
  dir: THREE.Vector2;
  ends: [number, number];
  /** Bouton tourné comme un vrai : angle du pointeur autour du centre du bouton. */
  rot?: { c: THREE.Vector2; r: number; last: number; fv: number };
}

/** Ce que la scène dit au reste de l'application. */
export interface StageEvents {
  /** La liste des objets a changé. */
  onChange?: () => void;
  /** Pièce saisissable survolée (position écran [0,1], au-dessus de la pièce), ou null. */
  onHint?: (hint: { text: string; x: number; y: number } | null) => void;
}

/** Profondeur du panneau de commande : devant tous les équipements. */
const PANEL_Z = 0.9;

/** Marge (unités monde) autour d'un objet où la visée compte encore : la main n'est jamais parfaitement précise. */
const AIM_TOLERANCE = 0.15;
/** Plan de pose sur un fond uni : un peu sous le centre de l'écran. */
const PLAIN_Y = -1.3;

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
  private grab: Grab | null = null;
  private two: Two | null = null;
  private orbit: Orbit | null = null;
  private hover: SceneObject | null = null;
  private panel: Panel3D | null = null;
  /** Main (ou "souris") qui tient un appui sur le panneau : plus rien d'autre ne réagit à ce geste. */
  private panelHand: string | null = null;
  private room: { dispose(): void } | null = null;
  private plain: { dispose(): void } | null = null;
  private bgTexture: THREE.Texture | null = null;
  private shadows = true;
  private disposeStudio: () => void = () => {};
  private backdrop: Backdrop = DEFAULT_BACKDROP;
  private flat = false;
  private labHint: LabId = "chimie";
  private handleDrag: HandleDrag | null = null;
  private handleHover: { eq: Equipment; spec: HandleSpec } | null = null;
  private readonly off: (() => void)[] = [];
  events: StageEvents = {};
  /** Objets déjà manipulés par l'utilisateur : ils cessent de tourner seuls. */
  private readonly touched = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.camera.position.set(0, 0, 6);

    // Fond réglable (salle de TP, uni, quadrillé, image) ; ?salle=0 : fond uni clair (appareils modestes, vignettes), ?ombres=0 coupe les ombres.
    const q = new URLSearchParams(location.search);
    this.shadows = q.get("ombres") !== "0";
    this.disposeStudio = applyStudio(this.renderer, this.scene, this.shadows);
    this.flat = q.get("salle") === "0";
    this.setBackdrop(q.get("salle") === "0" ? { kind: "uni", room: "auto", color: "#dde8ef" } : DEFAULT_BACKDROP);
    // Souris : mêmes gestes que la main. Appui sur le panneau, une pièce ou l'équipement : on le règle, on le déplace ;
    // Maj ou bouton droit : on le tourne ; molette : on l'agrandit.
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opts);
      this.off.push(() => t.removeEventListener(type, fn as EventListener, opts));
    };
    on(canvas, "contextmenu", (e) => e.preventDefault());
    on(canvas, "pointerdown", (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      const [x, y] = this.norm(e.clientX, e.clientY);
      const rotate = e.button === 2 || e.shiftKey;
      const took = rotate ? this.orbitBegin("souris", x, y) : this.tryGrab("souris", x, y);
      if (took) canvas.setPointerCapture(e.pointerId);
      this.setCursorStyle(x, y);
    });
    on(canvas, "pointermove", (e) => {
      const [x, y] = this.norm(e.clientX, e.clientY);
      if (this.panelHand === "souris") this.panelDrag(x, y);
      else if (this.handleDrag?.hand === "souris") this.dragHandle(x, y);
      else if (this.grab?.hand === "souris" || this.orbit?.hand === "souris") {
        this.orbitMove("souris", x, y);
        this.moveCursor("souris", x, y, true);
      } else {
        this.panelHover(x, y);
        this.hoverAt(x, y);
      }
      this.setCursorStyle(x, y);
    });
    const up = () => {
      this.release("souris");
      this.orbitEnd("souris");
    };
    on(canvas, "pointerup", up);
    on(canvas, "pointercancel", up);
    on(canvas, "pointerleave", () => {
      if (!this.grab && !this.orbit && !this.panelHand && !this.handleDrag) this.setHandleHover(null);
    });
    on(
      canvas,
      "wheel",
      (e) => {
        const [x, y] = this.norm(e.clientX, e.clientY);
        const p = this.planePoint(x, y);
        const obj = p && this.pick(p);
        if (!obj || this.overPanel(x, y)) return;
        e.preventDefault();
        const k = Math.exp(-e.deltaY * 0.0012);
        obj.root.scale.setScalar(Math.min(3, Math.max(0.35, obj.root.scale.x * k)));
        this.touched.add(obj.id);
      },
      { passive: false },
    );

    this.resize();
    on(window, "resize", () => this.resize());
  }

  /** Arrête le rendu, libère le contexte WebGL et les écouteurs : à appeler quand la page est quittée. */
  dispose(): void {
    for (const f of this.off.splice(0)) f();
    this.setHandleHover(null);
    this.setPanel(null);
    for (const c of this.cursors.values()) this.freeCursor(c);
    this.cursors.clear();
    this.clear();
    this.clearBackdrop();
    this.disposeStudio();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private setCursorStyle(x: number, y: number): void {
    const c = this.renderer.domElement;
    if (this.handleDrag || this.grab || this.orbit) c.style.cursor = "grabbing";
    else if (this.overPanel(x, y)) c.style.cursor = "pointer";
    else if (this.handleHover) c.style.cursor = "grab";
    else {
      const p = this.planePoint(x, y);
      c.style.cursor = p && this.pick(p) ? "move" : "";
    }
  }

  /** Survol (souris ou main) : pièce saisissable d'abord, sinon équipement entier. */
  private hoverAt(x: number, y: number): void {
    if (this.grab || this.two || this.orbit || this.handleDrag) return;
    if (this.overPanel(x, y)) {
      this.setHandleHover(null);
      this.setHover(null);
      return;
    }
    const h = this.pickHandle(x, y);
    this.setHandleHover(h);
    if (h) {
      this.setHover(null);
      return;
    }
    const p = this.planePoint(x, y);
    this.setHover(p ? this.pick(p) : null);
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
    {
      obj.root.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh) return;
        m.receiveShadow = true;
        m.castShadow = !(m.material as THREE.Material).transparent;
      });
      const y = this.restY();
      if (obj.rests && y !== null) this.restOn(obj, y);
    }
    this.homes.set(obj.id, { position: obj.root.position.clone(), scale: 1 });
    this.events.onChange?.();
  }

  // ---- fond ---------------------------------------------------------------------------------

  /** Hauteur du plan où l'on pose les équipements : la paillasse de la salle, un sol discret sur les fonds unis ; null : on ne pose rien (fond plat, vignettes). */
  private restY(): number | null {
    if (this.room) return BENCH_Y;
    return this.flat ? null : PLAIN_Y;
  }

  /** Pose l'objet : son point le plus bas touche le plan à la hauteur y. */
  private restOn(obj: SceneObject, y: number): void {
    obj.root.updateWorldMatrix(true, true);
    const b = new THREE.Box3();
    obj.root.traverse((n) => {
      const m = n as THREE.Mesh;
      if (m.isMesh && m.visible) b.expandByObject(m);
    });
    if (Number.isFinite(b.min.y)) obj.root.position.y += y - b.min.y;
  }

  private clearBackdrop(): void {
    this.room?.dispose();
    this.room = null;
    this.plain?.dispose();
    this.plain = null;
    this.bgTexture?.dispose();
    this.bgTexture = null;
    this.scene.background = null;
  }

  /** Domaine de l'instrument en cours : avec la salle « auto », la salle de TP change pour lui correspondre. */
  hintLab(lab: LabId): void {
    if (lab === this.labHint) return;
    this.labHint = lab;
    if (this.backdrop.kind === "salle" && this.backdrop.room === "auto") this.setBackdrop(this.backdrop);
  }

  get currentBackdrop(): Backdrop {
    return this.backdrop;
  }

  /** Change le fond du laboratoire : salle de TP, couleur unie, quadrillé ou image. Les équipements suivent (ils restent posés). */
  setBackdrop(b: Backdrop): void {
    const before = this.restY();
    this.clearBackdrop();
    this.backdrop = b;
    const shadows = this.shadows;
    if (b.kind === "salle") {
      this.room = createRoom(this.scene, shadows, b.room === "auto" ? this.labHint : b.room);
    } else {
      const res: { dispose(): void }[] = [];
      const group = new THREE.Group();
      group.name = "fond";
      const bg = new THREE.Color(b.color);
      this.scene.background = bg;
      if (b.kind === "image" && b.image) {
        const tex = new THREE.TextureLoader().load(b.image);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.bgTexture = tex;
        this.scene.background = tex;
      }
      const dark = bg.getHSL({ h: 0, s: 0, l: 0 }).l < 0.45 && b.kind !== "image";
      if (b.kind === "quadrille") {
        const line = new THREE.Color(b.color).offsetHSL(0, 0, dark ? 0.12 : -0.1);
        const grid = new THREE.GridHelper(40, 80, line, line);
        grid.rotation.x = Math.PI / 2;
        grid.position.z = -0.6;
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = 0.7;
        group.add(grid);
        res.push(grid.geometry, grid.material as THREE.Material);
      }
      const key = new THREE.DirectionalLight(0xffffff, 2.6);
      key.position.set(-3, 6, 5);
      key.target.position.set(0, PLAIN_Y, 0);
      key.castShadow = shadows && !this.flat;
      const sc = key.shadow.camera;
      sc.left = -8; sc.right = 8; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 30;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      key.shadow.radius = 4;
      group.add(key, key.target, new THREE.AmbientLight(0xffffff, 0.45), new THREE.HemisphereLight(0xffffff, 0x9aa6ad, 0.3));
      if (shadows && !this.flat) {
        // Plan invisible qui ne montre que l'ombre des équipements : ils ne flottent pas dans le vide.
        const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: dark ? 0.35 : 0.16 }));
        catcher.rotation.x = -Math.PI / 2;
        catcher.position.y = PLAIN_Y - 0.01;
        catcher.receiveShadow = true;
        group.add(catcher);
        res.push(catcher.geometry, catcher.material as THREE.Material);
      }
      this.scene.add(group);
      this.plain = {
        dispose: () => {
          this.scene.remove(group);
          for (const r of res) r.dispose();
        },
      };
    }
    // Les équipements déjà posés suivent le nouveau plan de pose.
    const after = this.restY();
    if (after !== null) {
      for (const o of this.objects) {
        if (!o.rests) continue;
        const h = this.homes.get(o.id);
        if (before === null) {
          this.restOn(o, after);
          if (h) h.position.y = o.root.position.y;
        } else {
          o.root.position.y += after - before;
          if (h) h.position.y += after - before;
        }
      }
    }
    this.events.onChange?.();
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
    const hd = this.handleDrag;
    if (hd && hd.eq === (obj as unknown)) this.endHandle(hd.hand);
    if (this.handleHover?.eq === (obj as unknown)) this.setHandleHover(null);
    obj.dispose();
    this.events.onChange?.();
  }

  clear(): void {
    for (const o of [...this.objects]) this.remove(o.id);
  }

  list(): readonly SceneObject[] {
    return this.objects;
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

  /**
   * Repère de la main : le point visé par le bout de l'index. Un disque central, un anneau marine et un halo blanc, toujours
   * dessinés par-dessus la scène : visible sur la salle, sur un fond clair comme sur un fond sombre.
   */
  private cursor(hand: string): THREE.Mesh {
    let c = this.cursors.get(hand);
    if (!c) {
      const over = { depthTest: false, depthWrite: false, transparent: true } as const;
      c = new THREE.Mesh(new THREE.CircleGeometry(0.07, 28), new THREE.MeshBasicMaterial({ color: 0xfab40e, ...over }));
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.2, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.85, ...over }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.165, 40), new THREE.MeshBasicMaterial({ color: 0x003c6e, ...over }));
      halo.renderOrder = 998;
      ring.renderOrder = 999;
      c.renderOrder = 1000;
      c.add(halo, ring);
      this.cursors.set(hand, c);
      this.scene.add(c);
    }
    return c;
  }

  private freeCursor(c: THREE.Mesh): void {
    c.traverse((n) => {
      const m = n as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
  }

  moveCursor(hand: string, x: number, y: number, pinching: boolean): void {
    const p = this.planePoint(x, y);
    if (!p) return;
    if (hand !== "souris") {
      const c = this.cursor(hand);
      c.position.copy(p);
      c.position.z = 0.5;
      (c.material as THREE.MeshBasicMaterial).color.set(pinching ? 0x0f8f83 : 0xfab40e); // pincé : le disque devient turquoise et l'anneau se resserre
      c.scale.setScalar(pinching ? 0.75 : 1);
    }
    if (this.panelHand === hand) {
      this.panelDrag(x, y);
      return;
    }
    if (this.handleDrag?.hand === hand) {
      this.dragHandle(x, y);
      return;
    }
    if (this.panel && !this.grab && !this.two && !this.orbit) {
      const h = this.panelUV(x, y);
      this.panel.hover(h && h.inside ? h.uv : null);
    }
    if (this.grab?.hand === hand) {
      this.grab.obj.root.position.x = p.x - this.grab.offset.x;
      this.grab.obj.root.position.y = p.y - this.grab.offset.y;
    } else if (hand !== "souris") {
      this.hoverAt(x, y);
    }
  }

  // ---- pièces saisissables -------------------------------------------------------------------

  /** Position d'un point (repère de l'équipement) dans le repère « demi-hauteurs d'écran » : x corrigé du rapport d'aspect, y vers le haut. */
  private screenOf(eq: Equipment, local: THREE.Vector3): THREE.Vector2 {
    const w = eq.content.localToWorld(local.clone()).project(this.camera);
    return new THREE.Vector2(w.x * this.camera.aspect, w.y);
  }

  private pointerOf(x: number, y: number): THREE.Vector2 {
    return new THREE.Vector2((x * 2 - 1) * this.camera.aspect, -(y * 2 - 1));
  }

  private valuesOf(eq: Equipment): Record<string, number> {
    return Object.fromEntries(eq.params.map((q) => [q.id, eq.getParam(q.id)]));
  }

  /** Pièce saisissable visée : celle dont l'encombrement à l'écran (élargi d'une marge) contient le curseur, la plus petite d'abord. */
  private pickHandle(x: number, y: number): { eq: Equipment; spec: HandleSpec } | null {
    const P = this.pointerOf(x, y);
    const tol = 0.07;
    let best: { eq: Equipment; spec: HandleSpec } | null = null;
    let bestArea = Infinity;
    const b = new THREE.Box3();
    const q = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const o of this.objects) {
      if (!isEquipment(o)) continue;
      o.root.updateWorldMatrix(true, true);
      for (const spec of o.handles) {
        b.makeEmpty();
        for (const part of spec.parts) b.union(q.setFromObject(part));
        if (b.isEmpty()) continue;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.camera);
          x0 = Math.min(x0, v.x * this.camera.aspect);
          x1 = Math.max(x1, v.x * this.camera.aspect);
          y0 = Math.min(y0, v.y);
          y1 = Math.max(y1, v.y);
        }
        if (P.x < x0 - tol || P.x > x1 + tol || P.y < y0 - tol || P.y > y1 + tol) continue;
        const area = (x1 - x0 + 2 * tol) * (y1 - y0 + 2 * tol);
        if (area < bestArea) {
          bestArea = area;
          best = { eq: o, spec };
        }
      }
    }
    return best;
  }

  private tint(h: { eq: Equipment; spec: HandleSpec } | null, on: boolean): void {
    if (!h) return;
    for (const part of h.spec.parts) {
      part.traverse((n) => {
        const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m || !("emissive" in m)) return;
        if (on) {
          m.userData.keep ??= { c: m.emissive.getHex(), i: m.emissiveIntensity };
          m.emissive.setHex(0x17b3a3);
          m.emissiveIntensity = 0.55;
        } else if (m.userData.keep) {
          m.emissive.setHex(m.userData.keep.c);
          m.emissiveIntensity = m.userData.keep.i;
          delete m.userData.keep;
        }
      });
    }
  }

  private setHandleHover(h: { eq: Equipment; spec: HandleSpec } | null): void {
    if (h?.spec === this.handleHover?.spec) return;
    this.tint(this.handleHover, false);
    this.handleHover = h;
    this.tint(h, true);
    if (!h) return this.events.onHint?.(null);
    const b = new THREE.Box3();
    for (const part of h.spec.parts) b.union(new THREE.Box3().setFromObject(part));
    const c = b.getCenter(new THREE.Vector3());
    c.y = b.max.y;
    c.project(this.camera);
    this.events.onHint?.({ text: h.spec.label, x: (c.x + 1) / 2, y: (1 - c.y) / 2 });
  }

  private handlePress(hand: string, x: number, y: number): boolean {
    const h = this.pickHandle(x, y);
    if (!h) return false;
    const { eq, spec } = h;
    const pspec = eq.params.find((q) => q.id === spec.param);
    if (!pspec) return false;
    if (spec.press) {
      // bouton : un appui change la valeur, aucun glissé
      const nv = spec.press(this.valuesOf(eq));
      if (nv !== null) eq.setParam(spec.param, nv);
      this.setHandleHover(h);
      this.touched.add(eq.id);
      return true;
    }
    const grabbed = spec.grabValue?.();
    if (grabbed != null) eq.setParam(spec.param, grabbed);
    const v0 = eq.getParam(spec.param);
    const [a, b] = spec.track(this.valuesOf(eq));
    const dir = this.screenOf(eq, b).sub(this.screenOf(eq, a));
    if (dir.lengthSq() < 1e-6) return false;
    if (spec.reach) dir.setLength(spec.reach);
    spec.hold?.(true);
    this.setHandleHover(h);
    const p0 = this.pointerOf(x, y);
    this.handleDrag = { hand, eq, spec, v0, p0, dir, ends: spec.ends ?? [pspec.min, pspec.max], rot: this.rotaryOf(spec, p0, v0) };
    this.touched.add(eq.id);
    return true;
  }

  /**
   * Un bouton saisi sur son pourtour se tourne comme un vrai : un tour de 270° parcourt toute la plage.
   * Saisi près de son centre, il se règle par un glissé (comme avant).
   */
  private rotaryOf(spec: HandleSpec, p: THREE.Vector2, v0: number): HandleDrag["rot"] {
    if (!spec.parts.some((o) => o.userData.knob)) return undefined;
    const b = new THREE.Box3();
    for (const part of spec.parts) b.union(new THREE.Box3().setFromObject(part));
    const xs: number[] = [];
    const ys: number[] = [];
    for (const cx of [b.min.x, b.max.x]) for (const cy of [b.min.y, b.max.y]) for (const cz of [b.min.z, b.max.z]) {
      const w = new THREE.Vector3(cx, cy, cz).project(this.camera);
      xs.push(w.x * this.camera.aspect);
      ys.push(w.y);
    }
    const c = new THREE.Vector2((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
    const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
    const off = p.clone().sub(c);
    if (r <= 0 || off.length() < 0.5 * r) return undefined;
    return { c, r, last: Math.atan2(off.y, off.x), fv: v0 };
  }

  private dragHandle(x: number, y: number): void {
    const d = this.handleDrag;
    if (!d) return;
    if (d.rot) {
      const off = this.pointerOf(x, y).sub(d.rot.c);
      if (off.length() < 0.3 * d.rot.r) return; // trop près de l'axe : l'angle n'a plus de sens
      const a = Math.atan2(off.y, off.x);
      let da = a - d.rot.last;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      d.rot.last = a;
      const lo = Math.min(d.ends[0], d.ends[1]);
      const hi = Math.max(d.ends[0], d.ends[1]);
      d.rot.fv = Math.min(hi, Math.max(lo, d.rot.fv + (-da / (1.5 * Math.PI)) * (d.ends[1] - d.ends[0]))); // sens horaire = valeur croissante
      d.eq.setParam(d.spec.param, d.rot.fv);
      return;
    }
    const t = this.pointerOf(x, y).sub(d.p0).dot(d.dir) / d.dir.lengthSq();
    d.eq.setParam(d.spec.param, d.v0 + t * (d.ends[1] - d.ends[0]));
  }

  private endHandle(hand: string): void {
    if (this.handleDrag?.hand !== hand) return;
    this.handleDrag.spec.hold?.(false);
    this.handleDrag = null;
  }

  private setHover(obj: SceneObject | null): void {
    if (obj === this.hover) return;
    this.hover?.setState("idle");
    this.hover = obj;
    obj?.setState("hover");
  }

  // ---- saisie à une main --------------------------------------------------------------------

  /** Tente de saisir l'objet visé. Renvoie vrai si le pincement a eu lieu sur un objet. */
  tryGrab(hand: string, x: number, y: number): boolean {
    if (this.grab || this.two || this.orbit || this.panelHand || this.handleDrag) return false;
    if (this.panelPress(hand, x, y)) return true; // le panneau est devant : il prend l'appui
    if (this.overPanel(x, y)) return false;
    if (this.handlePress(hand, x, y)) return true; // une pièce du montage (robinet, masse…) passe avant l'équipement entier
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
    this.endHandle(hand);
    if (this.grab?.hand !== hand) return;
    this.grab.obj.setState("idle");
    this.grab = null;
  }

  removeCursor(hand: string): void {
    const c = this.cursors.get(hand);
    if (c) {
      this.scene.remove(c);
      this.freeCursor(c);
      this.cursors.delete(hand);
    }
    this.release(hand);
    this.orbitEnd(hand);
  }

  // ---- rotation 3D libre (index pointé) -----------------------------------------------------

  /** Début du pointage : si l'index est sur un objet pivotable, il est verrouillé comme cible jusqu'à la fin du geste. */
  orbitBegin(hand: string, x: number, y: number): boolean {
    if (this.grab || this.two || this.orbit || this.panelHand || this.handleDrag || this.overPanel(x, y)) return false;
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
    return this.grab !== null || this.handleDrag !== null;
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
    this.panel?.tick();
    this.renderer.render(this.scene, this.camera);
  }
}

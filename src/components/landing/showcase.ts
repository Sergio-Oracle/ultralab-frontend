import * as THREE from "three";
import { build } from "@/labs/catalog";
import type { Equipment } from "@/labs/kit";
import { applyStudio } from "@/three/room";

/** Aperçu 3D en direct d'un équipement du catalogue, avec rotation douce et glisser pour tourner. S'arrête hors de l'écran. */
export class Showcase {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 200);
  private holder = new THREE.Group();
  private eq: Equipment | null = null;
  private box = new THREE.Vector3(1, 1, 1);
  private visible = true;
  private raf = 0;
  private last = 0;
  private t = 0;
  private yaw = 0;
  private pitch = 0;
  private drag: { x: number; y: number; id: number } | null = null;
  private reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  index = 0;

  /** Renvoie null si WebGL est indisponible (la page garde alors l'image fixe). */
  static create(host: HTMLElement, canvas: HTMLCanvasElement): Showcase | null {
    try {
      return new Showcase(host, canvas);
    } catch {
      return null;
    }
  }

  private constructor(
    private host: HTMLElement,
    canvas: HTMLCanvasElement,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene.background = new THREE.Color(0xc9d9e3);
    applyStudio(this.renderer, this.scene, false);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(3, 4, 5);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5), sun, this.holder);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver((e) => {
      this.visible = e[0]?.isIntersecting ?? true;
      this.visible ? this.start() : this.stop();
    });
    this.io.observe(host);
    document.addEventListener("visibilitychange", this.onVis);

    canvas.addEventListener("pointerdown", (e) => {
      this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      this.yaw += (e.clientX - this.drag.x) * 0.008;
      this.pitch = Math.max(-0.8, Math.min(0.8, this.pitch + (e.clientY - this.drag.y) * 0.006));
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      if (this.reduce) this.draw();
    });
    const end = () => (this.drag = null);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    this.resize();
  }

  private onVis = () => (document.hidden ? this.stop() : this.visible && this.start());

  show(key: string): string {
    if (this.eq) {
      this.holder.remove(this.eq.root);
      this.eq.dispose();
    }
    this.eq = build(key);
    this.holder.add(this.eq.root);
    this.holder.rotation.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    new THREE.Box3().setFromObject(this.eq.root).getSize(this.box);
    if (this.reduce) for (let i = 0; i < 10; i++) this.eq.update?.(0.05); // image fixe mais pas à l'état initial
    this.fit();
    this.draw();
    return this.eq.name;
  }

  private fit() {
    const f = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const dv = this.box.y / 2 / Math.tan(f);
    const dh = this.box.x / 2 / (Math.tan(f) * this.camera.aspect);
    const d = Math.max(dv, dh) * 1.22 + this.box.z / 2;
    this.camera.position.set(0, 0, Math.max(d, 2));
    this.camera.lookAt(0, 0, 0);
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit();
    this.draw();
  }

  private draw() {
    this.holder.rotation.y = this.yaw + (this.reduce ? 0 : Math.sin(this.t * 0.45) * 0.4);
    this.holder.rotation.x = this.pitch - 0.08;
    this.renderer.render(this.scene, this.camera);
  }

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    this.t += dt;
    this.eq?.update?.(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  start() {
    if (this.reduce || this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  dispose() {
    this.stop();
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.eq?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

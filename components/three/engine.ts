import * as T from "three";
import type { LabObject } from "./kit";
import { buildObject, SHADOW, type ObjectId } from "./objects";
import { Spring } from "./spring";

// ─── The studio ──────────────────────────────────────────────────────────────
// One WebGL renderer, one set of softboxes, shared by every object on the page.
// Each view renders in turn and is copied to its own transparent 2D canvas, so
// scrolling never creates or destroys a GPU context and cards keep their CSS
// backgrounds.

/** World units across the square every object is framed in. */
export const FRAME = 3.7;
export const DISTANCE = 15;
export const EYE = new T.Vector3(0.34, 0.27, 1).normalize().multiplyScalar(DISTANCE);
const QUALITY = [2, 1.5, 1.25, 1];

export interface ViewOptions {
  canvas: HTMLCanvasElement;
  id: ObjectId;
  /** Size of the framing square relative to the shorter side of the canvas. */
  zoom?: number;
  /** Shift the object, as a fraction of the canvas width and height. */
  offset?: [number, number];
  value?: number;
  still: boolean;
  onReady?: () => void;
  onLost?: () => void;
}

interface Bundle {
  id: ObjectId;
  scene: T.Scene;
  tilt: T.Group;
  object: LabObject;
}

export class View {
  readonly camera = new T.PerspectiveCamera(16, 1, 1, 60);
  readonly ctx: CanvasRenderingContext2D | null;
  width = 0;
  height = 0;
  dirty = true;
  private time = 0;
  private ready = false;
  private hover = new Spring(0, 0.55, 1);
  private press = new Spring(0, 0.28, 0.5);
  private x = new Spring(0, 0.6, 0.85);
  private y = new Spring(0, 0.6, 0.85);
  private value: Spring;
  private observer: ResizeObserver;

  constructor(
    private studio: Studio,
    private options: ViewOptions,
    readonly bundle: Bundle,
  ) {
    this.ctx = options.canvas.getContext("2d");
    this.value = new Spring(options.value ?? bundle.object.rest, 0.7, 0.86);
    this.camera.position.copy(EYE);
    this.camera.lookAt(0, 0, 0);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(options.canvas);
    this.resize();
  }

  /** Something is moving toward a target, as opposed to idle drift. */
  get busy() {
    return !(
      this.hover.settled &&
      this.press.settled &&
      this.x.settled &&
      this.y.settled &&
      this.value.settled
    );
  }
  get still() {
    return this.options.still;
  }

  /** A lab is feeding this object real numbers, so hover must not fake them. */
  private get driven() {
    return this.options.value !== undefined;
  }

  setValue(value: number | undefined) {
    this.options.value = value;
    const next = value ?? this.bundle.object.rest;
    if (next === this.value.target) return;
    this.value.target = next;
    if (this.still) this.value.snap();
    this.wake();
  }
  setHover(on: boolean) {
    this.hover.target = on ? 1 : 0;
    if (!on) this.x.target = this.y.target = 0;
    if (this.still) this.hover.snap(0);
    else this.wake();
  }
  setPressed(on: boolean) {
    if (this.still) return;
    this.press.target = on ? 1 : 0;
    this.wake();
  }
  setPointer(x: number, y: number) {
    if (this.still) return;
    this.x.target = T.MathUtils.clamp(x, -1, 1);
    this.y.target = T.MathUtils.clamp(y, -1, 1);
    this.wake();
  }
  setStill(still: boolean) {
    this.options.still = still;
    if (still) [this.hover, this.press, this.x, this.y].forEach((s) => s.snap(0));
    this.wake();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.options.canvas;
    if (!w || !h) return;
    const scale = Math.min(window.devicePixelRatio || 1, this.studio.quality);
    this.width = Math.round(w * scale);
    this.height = Math.round(h * scale);
    const { canvas } = this.options;
    if (canvas.width !== this.width) canvas.width = this.width;
    if (canvas.height !== this.height) canvas.height = this.height;

    // Every view shares one projection of the framing square, so a still image
    // of that square lines up exactly with the live render at any size.
    const square = Math.min(w, h) * (this.options.zoom ?? 1);
    const halfHeight = (FRAME / 2) * (h / square);
    this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(halfHeight / DISTANCE));
    this.camera.aspect = w / h;
    const [ox, oy] = this.options.offset ?? [0, 0];
    this.camera.setViewOffset(w, h, -ox * w, -oy * h, w, h);
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  wake() {
    this.dirty = true;
    this.studio.wake();
  }

  advance(dt: number) {
    if (!this.still) this.time += dt;
    for (const s of [this.hover, this.press, this.x, this.y, this.value]) s.step(dt);
    const { tilt, object } = this.bundle;
    const { time } = this;
    const press = this.press.value;
    tilt.rotation.y = this.x.value * 0.38;
    tilt.rotation.x = this.y.value * 0.2;
    tilt.position.y = this.still ? 0 : Math.sin(time * 0.9) * 0.035 + this.hover.value * 0.05;
    tilt.scale.set(1 + press * 0.045, 1 - press * 0.09, 1 + press * 0.045);
    object.update({
      time,
      dt,
      hover: this.driven ? 0 : this.hover.value,
      press,
      x: this.x.value,
      y: this.y.value,
      value: this.value.value,
      speed: this.value.velocity,
    });
    this.dirty = false;
  }

  present(source: HTMLCanvasElement, sourceHeight: number) {
    if (!this.ctx) return;
    this.ctx.globalCompositeOperation = "copy";
    this.ctx.drawImage(
      source,
      0,
      sourceHeight - this.height,
      this.width,
      this.height,
      0,
      0,
      this.width,
      this.height,
    );
    if (!this.ready) {
      this.ready = true;
      this.options.onReady?.();
    }
  }

  lost() {
    this.ready = false;
    this.options.onLost?.();
  }

  dispose() {
    this.observer.disconnect();
    this.studio.release(this);
  }
}

export function setUpRenderer(gl: T.WebGLRenderer) {
  gl.setPixelRatio(1);
  gl.setClearColor(0x000000, 0);
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 1.08;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.VSMShadowMap;
}

class Studio {
  quality = QUALITY[0];
  private gl: T.WebGLRenderer;
  private environment: T.Texture;
  private views = new Set<View>();
  private shelf: Bundle[] = [];
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private slow = 0;
  private lostContext = false;

  constructor() {
    const canvas = document.createElement("canvas");
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    setUpRenderer(this.gl);
    this.gl.setScissorTest(true);
    this.environment = softboxes(this.gl);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.lostContext = true;
      this.views.forEach((view) => view.lost());
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.lostContext = false;
      this.environment = softboxes(this.gl);
      this.views.forEach((view) => (view.bundle.scene.environment = this.environment));
      this.wake();
    });
    document.addEventListener("visibilitychange", () => this.wake());
  }

  open(options: ViewOptions) {
    const kept = this.shelf.findIndex((bundle) => bundle.id === options.id);
    const bundle =
      kept >= 0 ? this.shelf.splice(kept, 1)[0] : stage(options.id, this.environment);
    const view = new View(this, options, bundle);
    this.views.add(view);
    this.wake();
    return view;
  }

  /** Scenes go back on a shelf, so scrolling back to a card is instant. */
  release(view: View) {
    if (!this.views.delete(view)) return;
    this.shelf.push(view.bundle);
    if (this.shelf.length > 10) dismantle(this.shelf.shift()!);
  }

  wake() {
    if (!this.frame && !document.hidden)
      this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  private tick(now: number) {
    this.frame = 0;
    if (document.hidden || this.lostContext) {
      this.last = 0;
      return;
    }
    const elapsed = this.last ? now - this.last : 16;
    const busy = [...this.views].some((view) => view.busy);
    // Full rate while something responds to you, half rate for idle drift.
    if (this.last && elapsed < (busy ? 13 : 30)) {
      this.frame = requestAnimationFrame((next) => this.tick(next));
      return;
    }
    this.last = now;
    const dt = Math.min(elapsed / 1000, 0.1);
    let moving = false;
    for (const view of this.views) {
      if (!view.width || !view.height) continue;
      if (view.still && !view.busy && !view.dirty) continue;
      this.fit(view.width, view.height);
      view.advance(dt);
      this.gl.setViewport(0, 0, view.width, view.height);
      this.gl.setScissor(0, 0, view.width, view.height);
      this.gl.render(view.bundle.scene, view.camera);
      view.present(this.gl.domElement, this.height);
      if (!view.still || view.busy) moving = true;
    }
    if (busy) this.watch(elapsed);
    if (moving) this.frame = requestAnimationFrame((next) => this.tick(next));
    else this.last = 0;
  }

  /** Drop resolution for good if this device cannot hold a smooth rate. */
  private watch(elapsed: number) {
    if (elapsed > 100) return;
    this.slow = elapsed > 26 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 24) return;
    this.slow = 0;
    const next = QUALITY[QUALITY.indexOf(this.quality) + 1];
    if (!next) return;
    this.quality = next;
    this.views.forEach((view) => view.resize());
  }

  private fit(width: number, height: number) {
    if (width <= this.width && height <= this.height) return;
    this.width = Math.max(this.width, width);
    this.height = Math.max(this.height, height);
    this.gl.setSize(this.width, this.height, false);
  }
}

/** A photographer's setup: big overhead box, two strips, warm floor bounce. */
export function softboxes(gl: T.WebGLRenderer) {
  const room = new T.Scene();
  const panel = (
    color: string,
    intensity: number,
    size: [number, number],
    at: [number, number, number],
  ) => {
    const material = new T.MeshBasicMaterial({ color, side: T.DoubleSide });
    material.color.multiplyScalar(intensity);
    const mesh = new T.Mesh(new T.PlaneGeometry(...size), material);
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  const shell = new T.Mesh(
    new T.SphereGeometry(20, 32, 16),
    new T.MeshBasicMaterial({ color: "#8d94a6", side: T.BackSide }),
  );
  room.add(shell);
  panel("#ffffff", 9.5, [9, 7], [-3, 9, 5]);
  panel("#ffffff", 8, [2.2, 9], [-10, 2, 3]);
  panel("#e6edff", 5.5, [2.4, 9], [10, 2.5, 1]);
  panel("#ffeeda", 2.4, [16, 10], [0, -8, 4]);
  panel("#ffffff", 3.2, [6, 2], [2, 4, 11]);
  const generator = new T.PMREMGenerator(gl);
  const texture = generator.fromScene(room, 0.035).texture;
  generator.dispose();
  room.traverse((node) => {
    if (node instanceof T.Mesh) {
      node.geometry.dispose();
      (node.material as T.Material).dispose();
    }
  });
  return texture;
}

/** Key light with a soft shadow, a colored rim light, and a floor to stand on. */
export function lightScene(
  environment: T.Texture,
  colors: { floor: string; rim: string },
  grounded = true,
) {
  const scene = new T.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.66;

  const key = new T.DirectionalLight("#fff4e6", 3.05);
  key.position.set(-2.6, 8, 3.9);
  key.castShadow = true;
  key.shadow.mapSize.set(768, 768);
  key.shadow.radius = 9;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0006;
  const { camera } = key.shadow;
  camera.left = camera.bottom = -4;
  camera.right = camera.top = 4;
  camera.near = 2;
  camera.far = 18;
  scene.add(key);

  const rim = new T.DirectionalLight(colors.rim, 2.1);
  rim.position.set(4, 2.4, -3.5);
  scene.add(rim);

  if (!grounded) return scene;

  // Kept inside the shadow camera, whose blurred edge would show as a line.
  const floor = new T.Mesh(
    new T.CircleGeometry(3.1, 64),
    new T.ShadowMaterial({ color: colors.floor, opacity: 0.3 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.42;
  floor.receiveShadow = true;
  scene.add(floor);
  return scene;
}

function stage(id: ObjectId, environment: T.Texture): Bundle {
  const scene = lightScene(environment, SHADOW[id], id !== "moon");
  const tilt = new T.Group();
  scene.add(tilt);
  const object = buildObject(id);
  tilt.add(object.root);
  return { id, scene, tilt, object };
}

function dismantle({ scene }: Bundle) {
  scene.traverse((node) => {
    if (node instanceof T.DirectionalLight) node.shadow.dispose();
    if (!(node instanceof T.Mesh)) return;
    node.geometry.dispose();
    (Array.isArray(node.material) ? node.material : [node.material]).forEach(
      (material: T.Material) => material.dispose(),
    );
  });
}

let studio: Studio | null | undefined;

/** Null when the browser cannot give us WebGL. The still image stays up. */
export function openView(options: ViewOptions): View | null {
  if (studio === undefined) {
    try {
      studio = new Studio();
    } catch {
      studio = null;
    }
  }
  return studio?.open(options) ?? null;
}

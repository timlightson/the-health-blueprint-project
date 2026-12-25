import * as T from "three";
import type { LabObject } from "./kit";
import { buildObject, COLORS, lowestPoint, type ObjectId } from "./objects";
import { buildRoom, Mirror, paintRoom, raiseFloor, type Room } from "./room";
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
const QUALITY = [2, 1.5, 1.25, 1, 0.8];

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
  room: Room;
  tilt: T.Group;
  object: LabObject;
  /** Its shaders are built, so drawing it will not stall the page. */
  ready: boolean;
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
  private painter: T.PMREMGenerator;
  private rooms = new Map<ObjectId, T.Texture>();
  private mirror = new Mirror();
  private views = new Set<View>();
  private shelf: Bundle[] = [];
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private slow = 0;
  private smooth = 0;
  /** The quality to go back to if lowering it turns out not to help. */
  private before: number | null = null;
  private capped = false;
  private reflect = true;
  private lostContext = false;

  constructor() {
    const canvas = document.createElement("canvas");
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    setUpRenderer(this.gl);
    this.gl.setScissorTest(true);
    this.painter = new T.PMREMGenerator(this.gl);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.lostContext = true;
      this.views.forEach((view) => view.lost());
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.lostContext = false;
      this.rooms.clear();
      this.shelf.splice(0).forEach(dismantle);
      this.views.forEach(({ bundle }) => {
        bundle.room.scene.environment = this.roomFor(bundle.id);
        bundle.ready = true;
      });
      this.wake();
    });
    document.addEventListener("visibilitychange", () => this.wake());
  }

  open(options: ViewOptions) {
    const kept = this.shelf.findIndex((bundle) => bundle.id === options.id);
    const bundle =
      kept >= 0 ? this.shelf.splice(kept, 1)[0] : stage(options.id, this.roomFor(options.id));
    const view = new View(this, options, bundle);
    this.views.add(view);
    if (!bundle.ready) this.warm(bundle, view.camera);
    this.wake();
    return view;
  }

  /** Each lab's reflections are painted once, the first time it appears. */
  private roomFor(id: ObjectId) {
    let room = this.rooms.get(id);
    if (!room) {
      room = paintRoom(this.painter, COLORS[id].tile);
      this.rooms.set(id, room);
    }
    return room;
  }

  /** The still image stays up while the browser builds shaders off to the side. */
  private warm(bundle: Bundle, camera: T.Camera) {
    Promise.all([
      this.gl.compileAsync(bundle.room.scene, camera),
      this.mirror.warm(this.gl, bundle.room, camera),
    ])
      .catch(() => {})
      .then(() => {
        bundle.ready = true;
        this.wake();
      });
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
      if (!view.width || !view.height || !view.bundle.ready) continue;
      if (view.still && !view.busy && !view.dirty) continue;
      this.fit(view.width, view.height);
      view.advance(dt);
      const { room } = view.bundle;
      // Reflections are the first thing a struggling device gives up.
      if (room.sheen) room.sheen.visible = this.reflect;
      if (room.sheen?.visible) this.mirror.paint(this.gl, room, view.camera, view.width, view.height);
      this.gl.setViewport(0, 0, view.width, view.height);
      this.gl.setScissor(0, 0, view.width, view.height);
      this.gl.render(room.scene, view.camera);
      view.present(this.gl.domElement, this.height);
      if (!view.still || view.busy) moving = true;
    }
    if (busy) this.watch(elapsed);
    if (moving) this.frame = requestAnimationFrame((next) => this.tick(next));
    else this.last = 0;
  }

  /**
   * Drop resolution if this device cannot hold a smooth rate. If that changes
   * nothing, the rate is capped by a battery saver, so put it back and stop.
   */
  private watch(elapsed: number) {
    if (this.capped || elapsed > 100) return;
    if (elapsed > 26) {
      this.slow += 1;
      this.smooth = 0;
    } else {
      this.slow = Math.max(0, this.slow - 0.5);
      this.smooth += 1;
      if (this.smooth > 60) this.before = null;
    }
    if (this.slow < 24) return;
    this.slow = 0;
    if (this.before) {
      this.quality = this.before;
      this.capped = true;
      this.reflect = this.quality === QUALITY[0];
    } else {
      // Start from what the screen really shows, so the first drop counts.
      const now = Math.min(window.devicePixelRatio || 1, this.quality);
      const next = QUALITY.find((level) => level < now);
      if (!next) return;
      this.reflect = false;
      this.before = this.quality;
      this.quality = next;
    }
    this.views.forEach((view) => view.resize());
  }

  private fit(width: number, height: number) {
    if (width <= this.width && height <= this.height) return;
    this.width = Math.max(this.width, width);
    this.height = Math.max(this.height, height);
    this.gl.setSize(this.width, this.height, false);
  }
}

function stage(id: ObjectId, environment: T.Texture): Bundle {
  const room = buildRoom(environment, COLORS[id], EYE, id !== "moon");
  const tilt = new T.Group();
  room.stand.add(tilt);
  const object = buildObject(id);
  tilt.add(object.root);
  raiseFloor(room, lowestPoint(object));
  return { id, room, tilt, object, ready: false };
}

function dismantle({ room: { scene } }: Bundle) {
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

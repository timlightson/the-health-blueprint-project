import * as T from "three";

// ─── What the objects reflect ────────────────────────────────────────────────
// Every object sits in a room painted its own tile color, so its highlights and
// shadows carry that color. Softboxes fade at their edges, the way real ones do.

/** The lowest the floor goes. Smaller objects get a higher one. */
const FLOOR = -1.42;
/** Stay inside the shadow camera, whose blurred edge would show as a line. */
const FLOOR_RADIUS = 3.1;

export interface RoomColors {
  /** Shadow color on the tile. */
  floor: string;
  /** Edge light from behind. */
  rim: string;
  /** The tile itself. */
  tile: string;
}

const PANEL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const PANEL_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 color;
  void main() {
    vec2 edge = smoothstep(0.0, 0.22, vUv) * smoothstep(0.0, 0.22, 1.0 - vUv);
    gl_FragColor = vec4(color * edge.x * edge.y * mix(0.5, 1.15, vUv.y), 1.0);
  }
`;

/** Render the room once and keep it as a light source. */
export function paintRoom(generator: T.PMREMGenerator, tile: string) {
  const room = new T.Scene();
  const owned: (T.BufferGeometry | T.Material)[] = [];

  const wall = new T.Color(tile);
  const ceiling = wall.clone().lerp(new T.Color("#ffffff"), 0.6).multiplyScalar(0.52);
  const horizon = wall.clone().lerp(new T.Color("#aeb4c4"), 0.4).multiplyScalar(0.44);
  const ground = wall.clone().multiplyScalar(0.58);
  // At its outline, a shiny object reflects what is right behind it. That is the
  // tile, at full brightness. Anything dimmer shows up as a dark fringe.
  const behind = wall.clone().multiplyScalar(1.15);
  const shell = new T.SphereGeometry(20, 48, 32);
  const at = shell.getAttribute("position");
  const colors = new Float32Array(at.count * 3);
  const mixed = new T.Color();
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 20;
    mixed.copy(horizon).lerp(y > 0 ? ceiling : ground, Math.min(1, Math.abs(y) * 1.6));
    mixed.lerp(behind, T.MathUtils.smoothstep(-at.getZ(i) / 20, 0.05, 0.6));
    mixed.toArray(colors, i * 3);
  }
  shell.setAttribute("color", new T.BufferAttribute(colors, 3));
  const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide });
  room.add(new T.Mesh(shell, paint));
  owned.push(shell, paint);

  const panel = (
    color: string,
    intensity: number,
    size: [number, number],
    where: [number, number, number],
  ) => {
    const geometry = new T.PlaneGeometry(...size);
    const material = new T.ShaderMaterial({
      vertexShader: PANEL_VERTEX,
      fragmentShader: PANEL_FRAGMENT,
      uniforms: { color: { value: new T.Color(color).multiplyScalar(intensity) } },
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...where);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    owned.push(geometry, material);
  };
  // Warm from the upper left, where the key light is. Cooler from the right.
  panel("#fff3e2", 14, [11, 8], [-4, 9, 5]);
  panel("#fff8f0", 15, [2.6, 12], [-10, 2.5, 3]);
  panel("#dfe8ff", 9, [2.6, 12], [10, 2.5, 1]);
  panel("#ffffff", 4.5, [7, 2.6], [2, 4, 11]);

  const target = generator.fromScene(room, 0.02, 0.1, 100, { size: 128 });
  owned.forEach((thing) => thing.dispose());
  return target.texture;
}

export interface Room {
  scene: T.Scene;
  key: T.DirectionalLight;
  /** Holds the object. Flips upside down for a moment to paint its reflection. */
  stand: T.Group;
  sheen: T.Mesh<T.BufferGeometry, T.ShaderMaterial> | null;
  floor: T.Mesh | null;
}

/** Slide the floor up to just under the object. */
export function raiseFloor({ floor, sheen }: Room, lowest: number) {
  if (!floor || !sheen) return;
  floor.position.y = Math.max(FLOOR, lowest - 0.05);
  sheen.position.y = floor.position.y + 0.002;
}

const SHEEN_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
// The reflection gets softer and fainter the further it falls from the object,
// like a satin tabletop.
const SHEEN_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;
  uniform sampler2D mirror;
  uniform vec2 perPixel;
  uniform vec2 limit;
  uniform float reach;
  uniform vec2 toward;
  uniform float strength;
  void main() {
    float away = max(0.0, dot(vWorld.xz, toward));
    vec2 uv = gl_FragCoord.xy * perPixel;
    vec2 blur = perPixel * reach * mix(0.006, 0.03, smoothstep(0.0, 2.2, away));
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 18; i++) {
      float n = float(i) + 0.5;
      float angle = n * 2.39996;
      vec2 at = uv + vec2(cos(angle), sin(angle)) * sqrt(n / 18.0) * blur;
      // The cap stops tiny bright sparks from turning into speckles.
      sum += min(texture2D(mirror, clamp(at, vec2(0.0), limit)), vec4(1.6, 1.6, 1.6, 1.0));
    }
    sum /= 18.0;
    float edge = 1.0 - smoothstep(2.1, 3.0, length(vWorld.xz));
    float fade = exp(-max(0.0, away - 0.35) * 0.95) * edge;
    gl_FragColor = vec4(sum.rgb / max(sum.a, 0.0001), sum.a * strength * fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Key light with a soft shadow, a colored edge light, and a satin floor. */
export function buildRoom(
  environment: T.Texture,
  colors: RoomColors,
  eye: T.Vector3,
  grounded = true,
): Room {
  const scene = new T.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.82;

  const key = new T.DirectionalLight("#fff0dd", 2.7);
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

  const rim = new T.DirectionalLight(colors.rim, 2.3);
  rim.position.set(4, 2.4, -3.5);
  scene.add(rim);

  const stand = new T.Group();
  scene.add(stand);
  if (!grounded) return { scene, key, stand, sheen: null, floor: null };

  const disc = new T.CircleGeometry(FLOOR_RADIUS, 64);
  disc.rotateX(-Math.PI / 2);
  const floor = new T.Mesh(disc, new T.ShadowMaterial({ color: colors.floor, opacity: 0.3 }));
  floor.receiveShadow = true;
  scene.add(floor);

  const sheen = new T.Mesh(
    disc,
    new T.ShaderMaterial({
      vertexShader: SHEEN_VERTEX,
      fragmentShader: SHEEN_FRAGMENT,
      uniforms: {
        mirror: { value: null },
        perPixel: { value: new T.Vector2() },
        limit: { value: new T.Vector2(1, 1) },
        reach: { value: 1 },
        toward: { value: new T.Vector2(eye.x, eye.z).normalize() },
        strength: { value: 0.42 },
      },
      transparent: true,
      depthWrite: false,
    }),
  );
  sheen.renderOrder = -1;
  scene.add(sheen);
  const room = { scene, key, stand, sheen, floor };
  raiseFloor(room, FLOOR);
  return room;
}

/** Draws objects upside down, below the floor, for the floor to show. */
export class Mirror {
  /** Half resolution. The result is blurred anyway. */
  private static readonly SCALE = 0.5;
  readonly target = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType });

  paint(gl: T.WebGLRenderer, room: Room, camera: T.Camera, width: number, height: number) {
    const { sheen, floor, stand, scene, key } = room;
    if (!sheen || !floor) return;
    const w = Math.max(1, Math.round(width * Mirror.SCALE));
    const h = Math.max(1, Math.round(height * Mirror.SCALE));
    const { target } = this;
    if (w > target.width || h > target.height)
      target.setSize(Math.max(w, target.width), Math.max(h, target.height));
    target.viewport.set(0, 0, w, h);
    target.scissor.set(0, 0, w, h);
    target.scissorTest = true;

    const { uniforms } = sheen.material;
    uniforms.mirror.value = target.texture;
    uniforms.perPixel.value.set(w / width / target.width, h / height / target.height);
    uniforms.limit.value.set((w - 1) / target.width, (h - 1) / target.height);
    uniforms.reach.value = Math.min(width, height);

    const shadows = gl.shadowMap.autoUpdate;
    // Reuse last frame's shadows here. The real pass is about to redraw them.
    gl.shadowMap.autoUpdate = !key.shadow.map;
    sheen.visible = false;
    stand.scale.y = -1;
    stand.position.y = floor.position.y * 2;
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    stand.scale.y = 1;
    stand.position.y = 0;
    sheen.visible = true;
    gl.shadowMap.autoUpdate = shadows;
  }

  /** Build the shaders ahead of time, without holding up the page. */
  warm(gl: T.WebGLRenderer, room: Room, camera: T.Camera) {
    if (!room.sheen) return Promise.resolve();
    gl.setRenderTarget(this.target);
    const done = gl.compileAsync(room.scene, camera);
    gl.setRenderTarget(null);
    return done;
  }

  dispose() {
    this.target.dispose();
  }
}

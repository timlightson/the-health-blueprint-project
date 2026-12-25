import * as T from "three";
import { DISTANCE, EYE, FRAME, lightScene, setUpRenderer, softboxes } from "./engine";
import { buildObject, SHADOW, type ObjectId } from "./objects";

/** Lab stills show more than the framing square, so long shadows are not cut
 *  off. Matches --still in objects.css. */
const LAB_MARGIN = 1.36;

/**
 * Development only: render one transparent frame of an object, framed exactly
 * like the live view. Re-export the matching file in /public whenever an object
 * changes, or the swap from still to live will show.
 */
export async function renderStill(
  root: T.Object3D,
  colors: { floor: string; rim: string },
  size = 900,
  { grounded = true, margin = 1 } = {},
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  setUpRenderer(gl);
  gl.setSize(size, size, false);
  const scene = lightScene(softboxes(gl), colors, grounded);
  scene.add(root);
  const camera = new T.PerspectiveCamera(
    T.MathUtils.radToDeg(2 * Math.atan((FRAME * margin) / 2 / DISTANCE)),
    1,
    1,
    60,
  );
  camera.position.copy(EYE);
  camera.lookAt(0, 0, 0);
  gl.render(scene, camera);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No image"))), "image/webp", 0.92),
  );
  gl.dispose();
  gl.forceContextLoss();
  return blob;
}

/** A lab object at rest, in the pose its live view starts from. */
export function renderLabStill(id: ObjectId, size = 1080) {
  const object = buildObject(id);
  object.update({ time: 0, dt: 0, hover: 0, press: 0, x: 0, y: 0, value: object.rest, speed: 0 });
  return renderStill(object.root, SHADOW[id], size, {
    grounded: id !== "moon",
    margin: LAB_MARGIN,
  });
}

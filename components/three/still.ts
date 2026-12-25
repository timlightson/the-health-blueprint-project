import * as T from "three";
import { DISTANCE, EYE, FRAME, setUpRenderer } from "./engine";
import { buildObject, COLORS, lowestPoint, type ObjectId } from "./objects";
import { buildRoom, Mirror, paintRoom, raiseFloor, type RoomColors } from "./room";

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
  colors: RoomColors,
  size = 900,
  { grounded = true, margin = 1, lowest = new T.Box3().setFromObject(root, true).min.y } = {},
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  setUpRenderer(gl);
  gl.setSize(size, size, false);
  const painter = new T.PMREMGenerator(gl);
  const room = buildRoom(paintRoom(painter, colors.tile), colors, EYE, grounded);
  room.stand.add(root);
  raiseFloor(room, lowest);
  const camera = new T.PerspectiveCamera(
    T.MathUtils.radToDeg(2 * Math.atan((FRAME * margin) / 2 / DISTANCE)),
    1,
    1,
    60,
  );
  camera.position.copy(EYE);
  camera.lookAt(0, 0, 0);
  const mirror = new Mirror();
  mirror.paint(gl, room, camera, size, size);
  gl.render(room.scene, camera);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No image"))), "image/webp", 0.92),
  );
  mirror.dispose();
  painter.dispose();
  gl.dispose();
  gl.forceContextLoss();
  return blob;
}

/** A lab object at rest, in the pose its live view starts from. */
export function renderLabStill(id: ObjectId, size = 1080) {
  const object = buildObject(id);
  const lowest = lowestPoint(object);
  object.update({ time: 0, dt: 0, hover: 0, press: 0, x: 0, y: 0, value: object.rest, speed: 0 });
  return renderStill(object.root, COLORS[id], size, {
    grounded: id !== "moon",
    margin: LAB_MARGIN,
    lowest,
  });
}

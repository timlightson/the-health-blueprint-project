import { ViewTransition } from "react";
import { gameMeta } from "./core";
import { CoverDefs, COVERS } from "./covers";
import "@/app/games.css";

/** A game's own art and name. The tile grows out of its card in the Sleep lab. */
export default function GameHeader({ id }: { id: string }) {
  const { title, description } = gameMeta(id);
  const { Art } = COVERS[id];
  return (
    <header className="game-head">
      <CoverDefs />
      <ViewTransition name={`game-${id}`} share="morph" default="none">
        <div className="brain-tile" aria-hidden="true">
          <Art />
        </div>
      </ViewTransition>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowUpRight } from "lucide-react";
import LabObject from "@/components/three/LabObject";
import { labVars, type LabMeta } from "@/components/labs/labs-meta";

/**
 * A lab on the homepage. The tile, its object and its name carry the same
 * transition names as the lab's own header, so opening a card grows it into the
 * page and going back shrinks it into place.
 */
export default function LabCard({
  lab,
  question,
  layout = "tall",
}: {
  lab: LabMeta;
  question: string;
  /** `wide` puts the object beside the words, `tall` puts it underneath. */
  layout?: "wide" | "tall";
}) {
  return (
    <Link
      href={`/labs/${lab.id}`}
      id={`lab-${lab.id}`}
      className={`lab-card is-${layout}`}
      style={labVars(lab.id)}
      transitionTypes={["open-lab"]}
      data-object-scope
    >
      <ViewTransition name={`tile-${lab.id}`} share="morph" default="none">
        <div className="lab-card-tile" />
      </ViewTransition>
      <ViewTransition name={`object-${lab.id}`} share="morph" default="none">
        <div className="lab-card-object">
          <LabObject id={lab.id} />
        </div>
      </ViewTransition>
      <div className="lab-card-words">
        <ViewTransition name={`name-${lab.id}`} share="morph" default="none">
          <h3>{lab.name}</h3>
        </ViewTransition>
        <p>{question}</p>
      </div>
      <span className="lab-card-open" aria-hidden="true">
        <ArrowUpRight size={20} />
      </span>
    </Link>
  );
}

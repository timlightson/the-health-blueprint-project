"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { labVars, type LabId } from "@/components/labs/labs-meta";
import { SPORTS, PROFILE_COLOR, type Profile, type Sport } from "@/lib/sports-energy";

// Six of the lab color families, dealt out so that no two neighbors match at
// four, three or two columns. Any five tiles in a row are all different.
export const SPORT_TONE: Record<string, LabId> = {
  track: "sound",
  swimming: "hydration",
  rowing: "focus",
  "cross-country": "energy",
  cycling: "vision",
  weightlifting: "sound",
  gymnastics: "stress",
  soccer: "focus",
  basketball: "energy",
  football: "vision",
  hockey: "hydration",
  lacrosse: "sound",
  tennis: "focus",
  volleyball: "energy",
  baseball: "stress",
  wrestling: "hydration",
};

// Each tag is colored by the sport's main engine. Mixed sports use all three.
const TAG_GRADIENT = "linear-gradient(90deg, #0D9488, #D97706, #EA580C)";
const tagColor = (profile: Profile) =>
  profile === "mixed" ? TAG_GRADIENT : PROFILE_COLOR[profile];

/**
 * Sports that have a real photo at /public/sports/{id}.jpg. To add one, drop the
 * file in and put its id here. Listing them saves 16 failed requests a visit.
 */
const PHOTOS: string[] = [];

/** Stays invisible until it has loaded, then takes over from the 3D still. */
function SportPhoto({ id, onLoad }: { id: string; onLoad: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <Image
      src={`/sports/${id}.jpg`}
      alt=""
      fill
      sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 280px"
      className="sport-photo"
      onError={() => setFailed(true)}
      onLoad={onLoad}
    />
  );
}

function SportCard({ sport }: { sport: Sport }) {
  const [photo, setPhoto] = useState(false);
  return (
    <Link
      href={`/labs/energy/sports/${sport.id}`}
      className={`sport-card ${photo ? "has-photo" : ""}`}
      style={labVars(SPORT_TONE[sport.id] ?? "energy")}
    >
      <span className="sport-art">
        <Image
          src={`/images/sports/${sport.id}.webp`}
          alt=""
          width={700}
          height={700}
          sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 280px"
          className="sport-still"
        />
        {PHOTOS.includes(sport.id) && <SportPhoto id={sport.id} onLoad={() => setPhoto(true)} />}
      </span>
      <span className="sport-words">
        <span className="sport-name">{sport.name}</span>
        <span className="sport-profile">
          <i style={{ background: tagColor(sport.profile) }} />
          {sport.profileLabel}
        </span>
      </span>
    </Link>
  );
}

export default function SportsGrid() {
  // Scroll back here when arriving from a sport page (/labs/energy#sports).
  useEffect(() => {
    if (window.location.hash !== "#sports") return;
    const t = setTimeout(() => {
      document.getElementById("sports")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <div id="sports" className="sport-grid">
      {SPORTS.map((sport) => (
        <SportCard key={sport.id} sport={sport} />
      ))}
    </div>
  );
}

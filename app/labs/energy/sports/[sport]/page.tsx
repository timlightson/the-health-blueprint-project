import Image from "next/image";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabBody } from "@/components/labs/kit";
import { SubHeader } from "@/components/labs/LabChrome";
import { labVars } from "@/components/labs/labs-meta";
import SportEngine from "@/components/labs/SportEngine";
import { getSport, SPORTS } from "@/lib/sports-energy";

type Props = { params: Promise<{ sport: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SPORTS.map(({ id }) => ({ sport: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sport = getSport((await params).sport);
  return {
    title: `${sport?.name} energy engines · The Health Blueprint`,
    description: `How your three energy systems share the work in ${sport?.name.toLowerCase()}, and how fast they come back.`,
  };
}

export default async function SportPage({ params }: Props) {
  const sport = getSport((await params).sport);
  if (!sport) notFound();
  return (
    <div className="lab" style={labVars("energy")}>
      <SubHeader href="/labs/energy#sports" back="All sports" name={sport.name} />
      <main id="main-content" tabIndex={-1}>
        <section className="banner">
          <div className="banner-tile" />
          <div className="banner-words">
            <h1>{sport.name}</h1>
            <p>{sport.profileLabel}. Press play and watch your engines carry the load, hand off, and recover.</p>
          </div>
          <div className="banner-side sport-hero">
            <Image src={`/images/sports/${sport.id}.webp`} alt="" width={700} height={700} priority />
          </div>
        </section>
        <LabBody>
          <SportEngine sport={sport} />
        </LabBody>
      </main>
    </div>
  );
}

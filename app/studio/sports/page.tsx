import { notFound } from "next/navigation";
import Sheet from "./Sheet";

// Development only: every sport's 3D still on its tile color, side by side.
export const metadata = { title: "Sport studio", robots: { index: false } };

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Sheet />;
}

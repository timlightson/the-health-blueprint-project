import { notFound } from "next/navigation";
import Studio from "./Studio";

// Development only: a contact sheet for the 3D objects. Slide the value to see
// every object respond, then save new stills after changing one.
export const metadata = { title: "Object studio", robots: { index: false } };

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Studio />;
}

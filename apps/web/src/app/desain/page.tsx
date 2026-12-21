import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Showcase } from "./showcase";

export const metadata: Metadata = { title: "Katalog komponen" };

/** Developer catalogue of the design system components (D-038). Not available in production builds. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Showcase />;
}

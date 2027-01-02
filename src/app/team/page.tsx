import type { Metadata } from "next";
import { Team } from "./Team";

export const metadata: Metadata = { title: "Team, Saathi-Vision", robots: { index: false, follow: false } };

export default function TeamPage() {
  return <Team />;
}

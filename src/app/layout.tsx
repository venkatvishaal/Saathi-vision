import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-tamil";
import "./globals.css";

export const metadata: Metadata = { title: "Saathi-Vision", description: "Talk about your business problem. Get the cause, and a person who can help.", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#b3202a", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ta"><body>{children}</body></html>;
}

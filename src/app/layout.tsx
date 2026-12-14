import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.full} — ${BRAND.tagline}`,
  description:
    "Laboratoires virtuels en 3D pour l'Université Numérique Cheikh Hamidou Kane : robotique, physique, chimie, biologie, réseaux, cybersécurité, bâtiment. Dans le navigateur, avec la webcam. Libre (MIT).",
  openGraph: {
    title: `${BRAND.full} — Laboratoires virtuels`,
    description: "Posez un équipement, réglez-le, mesurez, et manipulez-le du bout des doigts avec la webcam.",
    type: "website",
  },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23003c6e'/%3E%3Cpath d='M9.6 21.2h12.8l2 3.6c.5.9-.1 2-1.1 2H8.7c-1 0-1.6-1.1-1.1-2z' fill='%2317b3a3'/%3E%3Cpath d='M12.6 8.5h6.8M13.6 8.5v6.2l-5.5 10c-.6 1 .1 2.3 1.3 2.3h13.2c1.2 0 1.9-1.3 1.3-2.3l-5.5-10V8.5' fill='none' stroke='%23fff' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='23.5' cy='9' r='4.6' fill='none' stroke='%23fff' stroke-width='1.4'/%3E%3Ccircle cx='23.5' cy='9' r='2.5' fill='%23fab40e'/%3E%3C/svg%3E",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#003c6e" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}

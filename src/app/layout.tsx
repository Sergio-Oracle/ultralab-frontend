import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "SPATIAL AI — Laboratoires virtuels que l'on manipule à la main",
  description:
    "Laboratoires virtuels en 3D pour l'Université Numérique Cheikh Hamidou Kane : robotique, physique, chimie, biologie, réseaux, cybersécurité, bâtiment. Dans le navigateur, avec la webcam. Libre (MIT).",
  openGraph: {
    title: "SPATIAL AI — Laboratoires virtuels",
    description: "Posez un équipement, réglez-le, mesurez, et manipulez-le du bout des doigts avec la webcam.",
    type: "website",
  },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23003c6e'/%3E%3Cpath d='M16 6l9 5v10l-9 5-9-5V11z' fill='none' stroke='%23fab40e' stroke-width='2.4' stroke-linejoin='round'/%3E%3Cpath d='M7 11l9 5 9-5M16 16v10' fill='none' stroke='%2317b3a3' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E",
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

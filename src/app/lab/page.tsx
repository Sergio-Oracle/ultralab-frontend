import type { Metadata } from "next";
import { BRAND } from "@/brand";
import { LabGate } from "@/components/lab/LabGate";

export const metadata: Metadata = { title: `${BRAND.full} — Laboratoire` };

export default function LabPage() {
  return <LabGate />;
}

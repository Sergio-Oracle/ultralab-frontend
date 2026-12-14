import type { Metadata } from "next";
import { LabGate } from "@/components/lab/LabGate";

export const metadata: Metadata = { title: "SPATIAL AI — Laboratoire" };

export default function LabPage() {
  return <LabGate />;
}

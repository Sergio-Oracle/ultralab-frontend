import type { Metadata } from "next";
import { LabApp } from "@/components/lab/LabApp";

export const metadata: Metadata = { title: "SPATIAL AI — Laboratoire" };

export default function LabPage() {
  return <LabApp />;
}

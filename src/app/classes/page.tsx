import type { Metadata } from "next";
import { BRAND } from "@/brand";
import { ClassesGate } from "@/components/classes/ClassesGate";

export const metadata: Metadata = { title: `${BRAND.full} — Mes classes` };

export default function ClassesPage() {
  return <ClassesGate />;
}

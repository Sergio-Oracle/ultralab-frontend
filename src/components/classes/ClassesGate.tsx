"use client";

import { AuthGate } from "@/components/auth/AuthGate";
import { ClassesApp } from "./ClassesApp";

/** Les classes, derrière le compte. */
export function ClassesGate() {
  return <AuthGate>{(account) => <ClassesApp account={account} />}</AuthGate>;
}

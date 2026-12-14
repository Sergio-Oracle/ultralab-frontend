"use client";

import { AuthGate } from "@/components/auth/AuthGate";
import { LabApp } from "./LabApp";

/** Le laboratoire, derrière le compte. */
export function LabGate() {
  return <AuthGate>{(account) => <LabApp account={account} />}</AuthGate>;
}

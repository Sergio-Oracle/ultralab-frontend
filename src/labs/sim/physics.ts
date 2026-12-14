/**
 * Moteur de physique réel : Rapier (Rust compilé en WebAssembly, licence Apache-2.0).
 * Chargé à la demande, seulement quand un équipement qui en a besoin est ouvert.
 */
import type RAPIERType from "@dimforge/rapier3d-compat";

export type Rapier = typeof RAPIERType;
let loading: Promise<Rapier> | null = null;

export function loadRapier(): Promise<Rapier> {
  loading ??= import("@dimforge/rapier3d-compat").then(async (m) => {
    const R = (m.default ?? m) as Rapier;
    await R.init();
    return R;
  });
  return loading;
}

export const G = 9.81;
export const STEP = 1 / 120;

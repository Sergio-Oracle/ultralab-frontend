/** Liaison en fibre optique : budget de puissance, événements et trace OTDR. */
export interface Transceiver {
  name: string;
  nm: number;
  txDbm: number;
  rxSens: number;
  /** Atténuation de la fibre (dB/km) à cette longueur d'onde. */
  alpha: number;
  /** Portée normalisée (km), au-delà de laquelle la dispersion limite la liaison. */
  reach: number;
}
/** Valeurs typiques des fiches techniques des modules 10 Gbit/s (IEEE 802.3ae) et de la fibre ITU-T G.652. */
export const TRANSCEIVERS: readonly Transceiver[] = [
  { name: "10GBASE-SR · 850 nm · multimode OM3", nm: 850, txDbm: -4, rxSens: -9.9, alpha: 3.0, reach: 0.3 },
  { name: "10GBASE-LR · 1310 nm · monomode", nm: 1310, txDbm: -4, rxSens: -14.4, alpha: 0.35, reach: 10 },
  { name: "10GBASE-ER · 1550 nm · monomode", nm: 1550, txDbm: 0, rxSens: -15.8, alpha: 0.22, reach: 40 },
  { name: "10G ZR · 1550 nm · monomode", nm: 1550, txDbm: 2, rxSens: -24, alpha: 0.22, reach: 80 },
];

export const SPLICE_DB = 0.1; // soudure par fusion
export const CONNECTOR_DB = 0.5; // paire de connecteurs (maximum toléré par la norme TIA)

export interface Budget {
  fiber: number;
  splices: number;
  connectors: number;
  total: number;
  rx: number;
  margin: number;
  cut: boolean;
  overReach: boolean;
}

/** Budget de la liaison. `cutKm` > 0 : fibre cassée à cette distance (aucune lumière n'arrive). */
export function budget(t: Transceiver, lengthKm: number, splices: number, connectorPairs: number, cutKm: number): Budget {
  const fiber = t.alpha * lengthKm;
  const sp = splices * SPLICE_DB;
  const co = connectorPairs * CONNECTOR_DB;
  const total = fiber + sp + co;
  const rx = t.txDbm - total;
  const cut = cutKm > 0 && cutKm < lengthKm;
  return { fiber, splices: sp, connectors: co, total, rx, margin: rx - t.rxSens, cut, overReach: lengthKm > t.reach };
}

/** Trace OTDR : niveau de rétrodiffusion (dB) en fonction de la distance (km). Les soudures sont réparties régulièrement, les connecteurs aux extrémités et à mi-chemin. */
export function otdr(t: Transceiver, lengthKm: number, splices: number, connectorPairs: number, cutKm: number, points = 120, dynamicRange = 30): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const end = lengthKm * 1.08;
  const events: { at: number; loss: number; reflect: number }[] = [];
  for (let i = 1; i <= splices; i++) events.push({ at: (lengthKm * i) / (splices + 1), loss: SPLICE_DB, reflect: 0 });
  for (let i = 1; i <= connectorPairs - 1; i++) events.push({ at: (lengthKm * i) / connectorPairs, loss: CONNECTOR_DB, reflect: 6 });
  const stop = cutKm > 0 && cutKm < lengthKm ? cutKm : lengthKm;
  for (let k = 0; k <= points; k++) {
    const x = (end * k) / points;
    let y = -t.alpha * Math.min(x, stop); // échelle OTDR : la pente de la rétrodiffusion est l'atténuation en dB/km
    if (x <= stop) for (const e of events) if (e.at < x) y -= e.loss;
    if (x > stop) y = -dynamicRange; // après la fin ou la cassure : bruit
    for (const e of events) if (Math.abs(x - e.at) < end / points / 1.2 && e.at < stop) y += e.reflect;
    if (Math.abs(x - stop) < end / points / 1.2) y += 10; // réflexion de fin de fibre (ou de la cassure)
    out.push({ x, y: Math.max(-dynamicRange, y) });
  }
  return out;
}

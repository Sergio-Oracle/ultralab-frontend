/** Contrôle de congestion TCP Reno simplifié : démarrage lent, évitement de congestion, division par deux à la perte. */
export interface TcpOpts {
  bandwidthMbps: number;
  rttMs: number;
  bufferPackets: number;
  mss?: number;
}
export interface TcpRun {
  rtt: number[]; // numéro d'aller-retour
  cwnd: number[]; // paquets en vol
  loss: boolean[];
  bdp: number; // produit bande passante × délai (paquets)
  avgMbps: number;
}
export function simulateTcp(o: TcpOpts, rounds = 120): TcpRun {
  const mss = o.mss ?? 1460;
  const bdp = Math.max(1, (o.bandwidthMbps * 1e6 * (o.rttMs / 1000)) / 8 / mss);
  const cap = bdp + o.bufferPackets; // au-delà : la file déborde et un paquet est perdu
  let cwnd = 1;
  let ssthresh = 1e9;
  const run: TcpRun = { rtt: [], cwnd: [], loss: [], bdp, avgMbps: 0 };
  let delivered = 0;
  for (let r = 0; r < rounds; r++) {
    const lost = cwnd > cap;
    run.rtt.push(r);
    run.cwnd.push(cwnd);
    run.loss.push(lost);
    delivered += Math.min(cwnd, bdp); // le lien ne peut écouler que bdp paquets par aller-retour
    if (lost) {
      ssthresh = Math.max(2, cwnd / 2);
      cwnd = ssthresh;
    } else if (cwnd < ssthresh) cwnd = Math.min(cwnd * 2, ssthresh);
    else cwnd += 1;
  }
  run.avgMbps = ((delivered / rounds) * mss * 8) / (o.rttMs / 1000) / 1e6;
  return run;
}

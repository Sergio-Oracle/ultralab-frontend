/** Asservissement de vitesse d'un moteur : deux retards du premier ordre (mécanique et électrique) et un régulateur PID. */
export interface PidOpts {
  kp: number;
  ki: number;
  kd: number;
  tau1: number; // constante de temps mécanique (s)
  tau2: number; // constante de temps électrique (s)
  setpoint: number;
  loadAt: number; // instant de la perturbation (s), 0 = aucune
  load: number; // amplitude de la perturbation (en unité de commande)
}
export interface PidRun {
  t: number[];
  y: number[];
  u: number[];
  overshoot: number; // %
  rise: number | null; // s, de 10 % à 90 %
  settle: number | null; // s, bande de ±2 %
  steadyError: number;
}

export function simulatePid(o: PidOpts, T = 4, dt = 0.001): PidRun {
  const n = Math.round(T / dt);
  const t: number[] = [];
  const y: number[] = [];
  const u: number[] = [];
  let x1 = 0;
  let x2 = 0;
  let integ = 0;
  let prevE = o.setpoint;
  for (let k = 0; k <= n; k++) {
    const time = k * dt;
    const e = o.setpoint - x2;
    integ = Math.max(-250, Math.min(250, integ + e * dt));
    const d = k === 0 ? 0 : (e - prevE) / dt;
    prevE = e;
    const cmd = Math.max(-250, Math.min(250, o.kp * e + o.ki * integ + o.kd * d));
    const dist = o.loadAt > 0 && time >= o.loadAt ? o.load : 0;
    x1 += ((cmd - dist - x1) / o.tau1) * dt;
    x2 += ((x1 - x2) / o.tau2) * dt;
    t.push(time);
    y.push(x2);
    u.push(cmd);
  }
  const sp = o.setpoint;
  const beforeLoad = o.loadAt > 0 ? Math.round(o.loadAt / dt) : n;
  const peak = Math.max(...y.slice(0, beforeLoad));
  const find = (frac: number) => {
    const i = y.findIndex((v) => v >= frac * sp);
    return i < 0 ? null : t[i];
  };
  const t10 = find(0.1);
  const t90 = find(0.9);
  let settle: number | null = null;
  for (let k = beforeLoad - 1; k >= 0; k--) {
    if (Math.abs(y[k] - sp) > 0.02 * sp) {
      settle = k === beforeLoad - 1 ? null : t[k + 1];
      break;
    }
    if (k === 0) settle = 0;
  }
  return { t, y, u, overshoot: Math.max(0, ((peak - sp) / sp) * 100), rise: t10 !== null && t90 !== null ? t90 - t10 : null, settle, steadyError: sp - y[beforeLoad - 1] };
}

/** Pendule simple : θ'' = −(g/L)·sin θ − c·θ'. Intégré par Runge-Kutta d'ordre 4 (sans approximation des petits angles). */
export const PLANETS = [
  { name: "Terre", g: 9.81 },
  { name: "Lune", g: 1.62 },
  { name: "Mars", g: 3.71 },
  { name: "Jupiter", g: 24.79 },
] as const;

/** Période pour de petits angles : T0 = 2π√(L/g). */
export const smallAnglePeriod = (L: number, g: number) => 2 * Math.PI * Math.sqrt(L / g);

/** Période exacte (sans frottement) : T = 4√(L/g)·K(k), k = sin(θ0/2), K calculée par la moyenne arithmético-géométrique. */
export function exactPeriod(L: number, g: number, theta0: number): number {
  const k = Math.sin(Math.min(Math.abs(theta0), Math.PI - 1e-9) / 2);
  let a = 1;
  let b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return 4 * Math.sqrt(L / g) * (Math.PI / (2 * a));
}

export class PendulumRun {
  theta: number;
  omega = 0;
  t = 0;
  /** Dernières périodes mesurées (s) entre deux passages descendants par la verticale. */
  periods: number[] = [];
  private lastCross: number | null = null;
  constructor(
    public L: number,
    public g: number,
    theta0: number,
    public damping: number,
  ) {
    this.theta = theta0;
  }
  private acc(th: number, om: number) {
    return -(this.g / this.L) * Math.sin(th) - this.damping * om;
  }
  private rk4(h: number) {
    const { theta: th, omega: om } = this;
    const k1t = om, k1o = this.acc(th, om);
    const k2t = om + (h / 2) * k1o, k2o = this.acc(th + (h / 2) * k1t, k2t);
    const k3t = om + (h / 2) * k2o, k3o = this.acc(th + (h / 2) * k2t, k3t);
    const k4t = om + h * k3o, k4o = this.acc(th + h * k3t, k4t);
    this.theta = th + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
    this.omega = om + (h / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);
  }
  step(dt: number, h = 0.002) {
    let left = Math.min(dt, 0.25);
    while (left > 1e-12) {
      const s = Math.min(h, left);
      const before = this.theta;
      this.rk4(s);
      this.t += s;
      left -= s;
      if (before > 0 && this.theta <= 0) {
        const tc = this.t - (s * -this.theta) / (before - this.theta); // interpolation linéaire du passage par 0
        if (this.lastCross !== null) this.periods.push(tc - this.lastCross);
        this.lastCross = tc;
      }
    }
  }
  get measuredPeriod(): number | null {
    return this.periods.length ? this.periods[this.periods.length - 1] : null;
  }
  /** Énergie mécanique par kilogramme : ½L²ω² + gL(1 − cos θ). */
  get energy() {
    return 0.5 * this.L * this.L * this.omega * this.omega + this.g * this.L * (1 - Math.cos(this.theta));
  }
}

/** Petit terminal texte (80 × 24) : assez de séquences ANSI pour un shell de busybox et le journal du noyau. */
export class Term {
  readonly grid: string[][];
  cx = 0;
  cy = 0;
  private mode: "n" | "esc" | "csi" = "n";
  private args = "";

  constructor(
    readonly cols = 80,
    readonly rows = 24,
  ) {
    this.grid = Array.from({ length: rows }, () => Array(cols).fill(" "));
  }

  private scroll(): void {
    this.grid.shift();
    this.grid.push(Array(this.cols).fill(" "));
    this.cy = this.rows - 1;
  }

  private newline(): void {
    this.cy++;
    if (this.cy >= this.rows) this.scroll();
  }

  /** Reçoit un octet de la console série. */
  feed(b: number): void {
    if (this.mode === "esc") {
      if (b === 0x5b) {
        this.mode = "csi";
        this.args = "";
      } else this.mode = "n";
      return;
    }
    if (this.mode === "csi") {
      if ((b >= 0x30 && b <= 0x3f) || b === 0x3b) {
        this.args += String.fromCharCode(b);
        return;
      }
      this.mode = "n";
      this.csi(String.fromCharCode(b));
      return;
    }
    if (b === 0x1b) this.mode = "esc";
    else if (b === 0x0d) this.cx = 0;
    else if (b === 0x0a) this.newline();
    else if (b === 0x08) this.cx = Math.max(0, this.cx - 1);
    else if (b === 0x09) this.cx = Math.min(this.cols - 1, (Math.floor(this.cx / 8) + 1) * 8);
    else if (b >= 0x20) {
      if (this.cx >= this.cols) {
        this.cx = 0;
        this.newline();
      }
      this.grid[this.cy][this.cx++] = b < 0x7f ? String.fromCharCode(b) : "·";
    }
  }

  write(s: string): void {
    for (let i = 0; i < s.length; i++) this.feed(s.charCodeAt(i));
  }

  private csi(f: string): void {
    const n = this.args.split(";").map((x) => parseInt(x, 10));
    const a = Number.isFinite(n[0]) ? n[0] : 0;
    const one = Math.max(1, a);
    const clampX = (x: number) => Math.min(this.cols - 1, Math.max(0, x));
    const clampY = (y: number) => Math.min(this.rows - 1, Math.max(0, y));
    switch (f) {
      case "A": this.cy = clampY(this.cy - one); break;
      case "B": this.cy = clampY(this.cy + one); break;
      case "C": this.cx = clampX(this.cx + one); break;
      case "D": this.cx = clampX(this.cx - one); break;
      case "G": this.cx = clampX(one - 1); break;
      case "H":
      case "f":
        this.cy = clampY((Number.isFinite(n[0]) ? n[0] : 1) - 1);
        this.cx = clampX((Number.isFinite(n[1]) ? n[1] : 1) - 1);
        break;
      case "K":
        for (let x = a === 1 ? 0 : this.cx; x < (a === 0 ? this.cols : a === 1 ? this.cx + 1 : this.cols); x++) this.grid[this.cy][x] = " ";
        if (a === 2) this.grid[this.cy].fill(" ");
        break;
      case "J":
        if (a === 2 || a === 3) for (const r of this.grid) r.fill(" ");
        else if (a === 0) {
          for (let x = this.cx; x < this.cols; x++) this.grid[this.cy][x] = " ";
          for (let y = this.cy + 1; y < this.rows; y++) this.grid[y].fill(" ");
        }
        break;
      case "P": {
        const row = this.grid[this.cy];
        row.splice(this.cx, one);
        while (row.length < this.cols) row.push(" ");
        break;
      }
      default: break; // couleurs (m) et modes : ignorés
    }
  }

  lines(): string[] {
    return this.grid.map((r) => r.join("").replace(/\s+$/, ""));
  }
}

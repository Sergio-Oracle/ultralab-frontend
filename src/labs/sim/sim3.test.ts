import { describe, expect, it } from "vitest";
import { forward, newSwitch } from "./switch";
import { guaranteed, iops, rebuildHours, rebuildRisk, state, usable, valid } from "./raid";
import { BANDS, downlink, pointing, sepAngle } from "./vsat";
import { bridge, BRIDGE_BANDS, bulge, clearance, diffraction, fresnel1, throughput } from "./radiobridge";
import { budget, otdr, TRANSCEIVERS } from "./fiber";
import { pattern } from "./antennaarray";

describe("RAID", () => {
  it("capacité utile des niveaux classiques (8 disques de 4 To)", () => {
    expect(usable(0, 8, 4)).toBe(32);
    expect(usable(1, 2, 4)).toBe(4);
    expect(usable(5, 8, 4)).toBe(28);
    expect(usable(6, 8, 4)).toBe(24);
    expect(usable(10, 8, 4)).toBe(16);
  });
  it("niveaux impossibles avec trop peu de disques ou un nombre impair en RAID 10", () => {
    expect(valid(5, 2)).toBe(false);
    expect(valid(6, 3)).toBe(false);
    expect(valid(10, 5)).toBe(false);
    expect(valid(10, 6)).toBe(true);
    expect(usable(5, 2, 4)).toBe(0);
  });
  it("tolérance aux pannes", () => {
    expect(state(0, 4, [1])).toBe("perdu");
    expect(state(5, 4, [1])).toBe("degrade");
    expect(state(5, 4, [1, 2])).toBe("perdu");
    expect(state(6, 6, [0, 5])).toBe("degrade");
    expect(state(6, 6, [0, 1, 2])).toBe("perdu");
    expect(state(1, 3, [0, 2])).toBe("degrade");
    expect(state(5, 4, [])).toBe("optimal");
    expect(guaranteed(10, 8)).toBe(1);
  });
  it("RAID 10 : deux pannes survivent si elles ne vident pas une même paire miroir", () => {
    expect(state(10, 8, [0, 2])).toBe("degrade");
    expect(state(10, 8, [0, 1])).toBe("perdu");
    expect(state(10, 8, [6, 7])).toBe("perdu");
  });
  it("reconstruction : 4 To à 150 Mo/s ≈ 7,4 h", () => expect(rebuildHours(4, 150)).toBeCloseTo(7.41, 1));
  it("pénalité d'écriture : le RAID 5 écrit 4 fois plus que le RAID 0", () => {
    expect(iops(0, 8, 100, 0)).toBeCloseTo(800);
    expect(iops(5, 8, 100, 0)).toBeCloseTo(200);
    expect(iops(5, 8, 100, 1)).toBeCloseTo(800);
    expect(iops(10, 8, 100, 0.5)).toBeGreaterThan(iops(5, 8, 100, 0.5));
  });
  it("risque d'erreur de lecture : croît avec la taille et le nombre de disques", () => {
    expect(rebuildRisk(8, 16)).toBeGreaterThan(rebuildRisk(4, 4));
    expect(rebuildRisk(4, 4)).toBeGreaterThan(0);
    expect(rebuildRisk(4, 4)).toBeLessThan(1);
  });
});

describe("commutateur Ethernet", () => {
  it("destination inconnue : inondation, puis commutation une fois apprise", () => {
    const sw = newSwitch(8, false);
    const a = forward(sw, { src: 1, dst: 5 });
    expect(a.action).toBe("inondation");
    expect(a.out).toEqual([2, 3, 4, 5, 6, 7, 8]);
    forward(sw, { src: 5, dst: 1 }); // 5 apprend, 1 déjà connu : commutation
    expect(forward(sw, { src: 1, dst: 5 })).toMatchObject({ action: "commutation", out: [5] });
  });
  it("diffusion : tous les autres ports, jamais le port d'entrée", () => {
    const r = forward(newSwitch(4, false), { src: 2, dst: 0 });
    expect(r.action).toBe("diffusion");
    expect(r.out).toEqual([1, 3, 4]);
  });
  it("VLAN : une diffusion reste dans son VLAN et la trame ne passe jamais de l'un à l'autre", () => {
    const sw = newSwitch(8, true);
    expect(forward(sw, { src: 1, dst: 0 }).out).toEqual([2, 3, 4]);
    expect(forward(sw, { src: 6, dst: 0 }).out).toEqual([5, 7, 8]);
    const sw2 = newSwitch(8, true);
    expect(forward(sw2, { src: 1, dst: 6 }).out).toEqual([2, 3, 4]); // 6 est inconnu et dans l'autre VLAN : jamais livré
    expect(forward(sw, { src: 1, dst: 6 })).toMatchObject({ action: "filtrage", out: [] }); // 6 est connu mais dans l'autre VLAN : rejetée
  });
  it("apprentissage : le premier envoi apprend l'émetteur, le second non", () => {
    const sw = newSwitch(4, false);
    expect(forward(sw, { src: 1, dst: 2 }).learned).toBe(true);
    expect(forward(sw, { src: 1, dst: 2 }).learned).toBe(false);
  });
});

describe("pointage VSAT", () => {
  it("sous le satellite à l'équateur : élévation 90°, distance 35 786 km", () => {
    const p = pointing(0, 0);
    expect(p.el).toBeCloseTo(90, 3);
    expect(p.range).toBeCloseTo(35786, -1);
  });
  it("Dakar (14,7° N, 17,5° O) vers un satellite à 0° : élévation et azimut plausibles", () => {
    const p = pointing(14.7, 17.5);
    expect(p.el).toBeGreaterThan(60);
    expect(p.el).toBeLessThan(75);
    expect(p.az).toBeGreaterThan(100); // vers l'est-sud-est
    expect(p.az).toBeLessThan(130);
  });
  it("hémisphère nord, même longitude : plein sud ; sud : plein nord", () => {
    expect(pointing(45, 0).az).toBeCloseTo(180, 3);
    expect(pointing(-45, 0).az).toBeCloseTo(0, 3);
  });
  it("à 60° de latitude, élévation ≈ 22° (valeur classique 21,9°)", () => expect(pointing(60, 0).el).toBeCloseTo(21.9, 0));
  it("écart angulaire", () => {
    expect(sepAngle(180, 45, 180, 45)).toBeCloseTo(0, 6);
    expect(sepAngle(0, 0, 90, 0)).toBeCloseTo(90, 6);
    expect(sepAngle(0, 0, 0, 90)).toBeCloseTo(90, 6);
  });
});

describe("liaison descendante VSAT", () => {
  const ku = BANDS[1];
  const p = pointing(14.7, 17.5);
  it("bande Ku, 1,2 m, ciel clair : C/N de plusieurs dB et un débit non nul", () => {
    const d = downlink(ku, p.range, p.el, 1.2, 0, 0);
    expect(d.fspl).toBeCloseTo(205.2, 0);
    expect(d.cn).toBeGreaterThan(8);
    expect(d.mbps).toBeGreaterThan(20);
  });
  it("la pluie dégrade, plus encore en bande Ka qu'en bande C", () => {
    const clear = downlink(ku, p.range, p.el, 1.2, 0, 0);
    const rain = downlink(ku, p.range, p.el, 1.2, 50, 0);
    expect(rain.cn).toBeLessThan(clear.cn - 3);
    const ka = downlink(BANDS[2], p.range, p.el, 1.2, 50, 0);
    expect(ka.rain).toBeGreaterThan(rain.rain);
    expect(downlink(BANDS[0], p.range, p.el, 1.2, 50, 0).rain).toBeLessThan(1);
  });
  it("un dépointage d'un demi-faisceau coûte 3 dB", () => {
    const d0 = downlink(ku, p.range, p.el, 1.2, 0, 0);
    expect(downlink(ku, p.range, p.el, 1.2, d0.beam / 2, 0.0).miss).toBeCloseTo(0, 6);
    expect(downlink(ku, p.range, p.el, 1.2, 0, d0.beam / 2).miss).toBeCloseTo(3, 6);
  });
  it("plus de C/N, plus de débit : le modcod monte avec la parabole", () => {
    const small = downlink(ku, p.range, p.el, 0.6, 0, 0);
    const big = downlink(ku, p.range, p.el, 2.4, 0, 0);
    expect(big.mbps).toBeGreaterThanOrEqual(small.mbps);
    expect(big.cn).toBeGreaterThan(small.cn + 10);
  });
});

describe("pont radio", () => {
  it("première zone de Fresnel à 5,5 GHz sur 20 km : ≈ 16,5 m au milieu", () => expect(fresnel1(20, 5.5)).toBeCloseTo(16.5, 0));
  it("bombement terrestre : 50 km → 37 m au milieu", () => expect(bulge(50)).toBeCloseTo(36.8, 0));
  it("obstacle au milieu : dégagement et diffraction", () => {
    expect(clearance(10, 30, 0)).toBeCloseTo(30 - 100 / 67.95, 5);
    const r1 = fresnel1(20, 5.5);
    expect(diffraction(r1, r1)).toBe(0); // dégagement total
    expect(diffraction(0, r1)).toBeCloseTo(6, 0); // rasant : 6 dB
    expect(diffraction(-r1, r1)).toBeGreaterThan(14); // sous la ligne : forte perte
  });
  it("le 60 GHz s'éteint avec l'oxygène et la pluie sur des distances où le 5 GHz passe", () => {
    const l5 = bridge(BRIDGE_BANDS[0], 5, 0.6, 60, 0, 0);
    const l60 = bridge(BRIDGE_BANDS[2], 5, 0.3, 60, 0, 0);
    expect(l5.mbps).toBeGreaterThan(900);
    expect(l60.mbps).toBeLessThan(l5.mbps);
    expect(l60.o2).toBeCloseTo(75, 6);
  });
  it("le 60 GHz tient sur 1 km et atteint un débit multi-gigabit", () => expect(bridge(BRIDGE_BANDS[2], 1, 0.3, 30, 0, 0).mbps).toBeGreaterThan(3000));
  it("la pluie coûte plus à 24 GHz qu'à 5 GHz", () => {
    expect(bridge(BRIDGE_BANDS[1], 5, 0.6, 30, 0, 50).rain).toBeGreaterThan(bridge(BRIDGE_BANDS[0], 5, 0.6, 30, 0, 50).rain * 5);
  });
  it("le 5 GHz porte sur 50 km avec des mâts assez hauts, pas avec des mâts trop bas", () => {
    const ok = bridge(BRIDGE_BANDS[0], 50, 1.2, 80, 0, 0);
    const low = bridge(BRIDGE_BANDS[0], 50, 1.2, 20, 0, 0);
    expect(ok.mbps).toBeGreaterThan(low.mbps);
    expect(low.obstacle).toBeGreaterThan(5);
  });
  it("débit : coupé sous 5 dB, plafonné au matériel", () => {
    expect(throughput(4, 80, 1000)).toBe(0);
    expect(throughput(60, 80, 1000)).toBe(1000);
    expect(throughput(15, 80, 1000)).toBeGreaterThan(0);
  });
});

describe("fibre optique", () => {
  const LR = TRANSCEIVERS[1];
  it("10GBASE-LR sur 10 km : budget de 14,4 dB − pertes, marge positive", () => {
    const b = budget(LR, 10, 2, 2, 0);
    expect(b.fiber).toBeCloseTo(3.5, 6);
    expect(b.total).toBeCloseTo(3.5 + 0.2 + 1, 6);
    expect(b.margin).toBeGreaterThan(5);
    expect(b.cut).toBe(false);
    expect(b.overReach).toBe(false);
  });
  it("1550 nm atténue moins que 1310 nm", () => expect(budget(TRANSCEIVERS[2], 40, 0, 0, 0).fiber).toBeLessThan(budget(LR, 40, 0, 0, 0).fiber));
  it("la marge est la puissance reçue moins la sensibilité", () => {
    const b = budget(TRANSCEIVERS[2], 40, 4, 2, 0);
    expect(b.margin).toBeCloseTo(b.rx - TRANSCEIVERS[2].rxSens, 9);
  });
  it("multimode 850 nm : hors portée au-delà de 300 m", () => expect(budget(TRANSCEIVERS[0], 1, 0, 0, 0).overReach).toBe(true));
  it("cassure : détectée dans la longueur seulement", () => {
    expect(budget(LR, 10, 0, 0, 4).cut).toBe(true);
    expect(budget(LR, 10, 0, 0, 12).cut).toBe(false);
    expect(budget(LR, 10, 0, 0, 0).cut).toBe(false);
  });
  it("trace OTDR : pente = atténuation, marches aux soudures, bruit après la cassure", () => {
    const t = otdr(LR, 10, 0, 1, 0, 100);
    const at = (km: number) => t.reduce((a, b) => (Math.abs(b.x - km) < Math.abs(a.x - km) ? b : a)).y;
    expect(at(5) - at(1)).toBeCloseTo(-0.35 * 4, 1);
    const cut = otdr(LR, 10, 0, 1, 4, 100);
    expect(cut.some((p) => p.y <= -29.9)).toBe(true);
    expect(cut.filter((p) => p.x > 4.5).every((p) => p.y <= -29.9)).toBe(true);
  });
  it("trace OTDR : jamais de NaN, bornée", () => {
    for (const t of TRANSCEIVERS) for (const y of otdr(t, 80, 40, 10, 0).map((p) => p.y)) { expect(Number.isFinite(y)).toBe(true); expect(y).toBeGreaterThanOrEqual(-30); }
  });
});

describe("réseau d'antennes", () => {
  it("8 éléments à λ/2, pointé à 0° : gain 9 dB, premier lobe secondaire ≈ −12,8 dB", () => {
    const p = pattern(8, 0.5, 0, 0);
    expect(p.gain).toBeCloseTo(9.03, 1);
    expect(p.peak).toBe(0);
    expect(p.sidelobe).toBeCloseTo(-12.8, 0);
    expect(p.grating).toBe(false);
  });
  it("ouverture ≈ 0,886·λ/(N·d) rad : 12,7° pour 8 éléments à λ/2", () => expect(pattern(8, 0.5, 0, 0).beam).toBeGreaterThanOrEqual(12));
  it("plus d'éléments : faisceau plus fin, gain plus grand", () => {
    expect(pattern(16, 0.5, 0, 0).beam).toBeLessThan(pattern(4, 0.5, 0, 0).beam);
    expect(pattern(16, 0.5, 0, 0).gain).toBeGreaterThan(pattern(4, 0.5, 0, 0).gain);
  });
  it("dépointage électronique : le maximum suit l'angle demandé", () => expect(Math.abs(pattern(8, 0.5, 30, 0).peak - 30)).toBeLessThanOrEqual(1));
  it("la pondération de Hamming abaisse les lobes secondaires mais élargit le faisceau", () => {
    const u = pattern(8, 0.5, 0, 0);
    const h = pattern(8, 0.5, 0, 1);
    expect(h.sidelobe!).toBeLessThan(u.sidelobe! - 10);
    expect(h.beam).toBeGreaterThan(u.beam);
  });
  it("espacement trop grand : lobe de réseau", () => expect(pattern(8, 1, 0, 0).grating).toBe(true));
  it("un seul élément : diagramme omnidirectionnel", () => {
    const p = pattern(1, 0.5, 0, 0);
    expect(p.gain).toBeCloseTo(0, 6);
    expect(Math.min(...p.db)).toBeCloseTo(0, 6);
  });
});

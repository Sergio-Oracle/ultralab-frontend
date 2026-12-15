import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type LabId, type Spec } from "../kit";
import { at, block, display, knob, roundedBox, setKnob } from "../parts";
import { bootLinux, type LinuxVM } from "../sim/linux";
import { Term } from "../sim/term";

export interface MachineOpts {
  key: string;
  name: string;
  lab: LabId;
  blurb: string;
  experiment: string;
  cmds: readonly string[];
  /** Nom de la machine dans les messages (« Serveur », « Routeur »). */
  who: string;
  /** Texte de l'étiquette sous le bouton d'alimentation. */
  powerLabel?: string;
}

/** Une machine Linux réelle (v86) avec un pupitre de commandes toutes prêtes : serveur, routeur… */
function linuxMachine(o: MachineOpts): Spec {
  const CMDS = o.cmds;
  return {

  key: o.key,
  name: o.name,
  lab: o.lab,
  blurb: o.blurb,
  experiment: o.experiment,
  size: [9.8, 5.8, 2.4],
  center: [0.4, 2.2, 0.5],
  fit: 6.0,
  params: [
    { id: "power", label: "Alimentation", min: 0, max: 1, step: 1, value: 0, options: ["éteint", "allumé"] },
    { id: "cmd", label: "Commande prête à l'envoi", min: 0, max: CMDS.length - 1, step: 1, value: 0, options: CMDS },
    { id: "send", label: "Envoi (change à chaque envoi)", min: 0, max: 1, step: 1, value: 0, options: ["—", "envoyé"] },
    { id: "kb", label: "Clavier de l'ordinateur (change à chaque bascule)", min: 0, max: 1, step: 1, value: 0, options: ["—", "bascule"] },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    const body = ctx.plastic(0xdfe5e9, 0.45);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const offM = mat(0x56636d, { rough: 0.9 });
    const greenM = mat(COLORS.green, { emissive: COLORS.green });
    const amberM = mat(COLORS.amber, { emissive: COLORS.amber });
    // moniteur
    group.add(at(roundedBox(ctx, 5.0, 3.1, 0.35, 0.1, ctx.plastic(0x3a444c, 0.5)), 0, 2.9, -0.2), at(block(ctx, 0.5, 0.6, 0.3, dark), 0, 1.15, -0.25), at(block(ctx, 1.5, 0.06, 0.8, dark), 0, 0.88, -0.25));
    const scr = display(ctx, 4.7, 2.75, 800, "#0e1a24");
    group.add(at(scr.mesh, 0, 2.9, -0.02));
    // serveur 2U
    group.add(at(roundedBox(ctx, 5.4, 0.95, 1.5, 0.06, body), 0, 0.4, 0.4));
    group.add(at(block(ctx, 5.0, 0.04, 0.02, ctx.plastic(0x006fcc, 0.5)), 0, 0.82, 1.16));
    const bays: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      group.add(at(block(ctx, 0.7, 0.5, 0.05, dark), -2.0 + i * 0.85, 0.38, 1.17));
      bays.push(at(block(ctx, 0.6, 0.4, 0.04, ctx.plastic(0x4a565f, 0.4)), -2.0 + i * 0.85, 0.38, 1.2));
    }
    group.add(...bays);
    const lampGeo = track(new THREE.SphereGeometry(0.05, 12, 8));
    const lPower = new THREE.Mesh(lampGeo, offM);
    const lDisk = new THREE.Mesh(lampGeo, offM);
    lPower.position.set(1.95, 0.55, 1.2);
    lDisk.position.set(2.15, 0.55, 1.2);
    group.add(lPower, lDisk);
    const btnPower = at(block(ctx, 0.36, 0.36, 0.1, ctx.plastic(0x1f8f5a, 0.4)), 2.1, 0.25, 1.22);
    group.add(btnPower, at(label(o.powerLabel ?? "Alimentation", 0.17), 2.1, -0.08, 1.3));
    // clavier à poser devant
    const kbd = at(block(ctx, 3.4, 0.1, 1.0, ctx.plastic(0xc9d1d6, 0.5)), -0.9, -0.2, 1.7);
    kbd.rotation.x = -0.12;
    group.add(kbd);
    const keys = track(new THREE.BoxGeometry(0.19, 0.04, 0.17));
    const keyMat = ctx.plastic(0xf2f5f6, 0.5);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 15; c++) {
      const k = new THREE.Mesh(keys, keyMat);
      k.position.set(-1.55 + c * 0.222, 0.08, -0.33 + r * 0.22);
      kbd.add(k);
    }
    group.add(at(label("Clavier (clique, puis tape)", 0.2), -0.9, -0.55, 2.2));
    // pupitre de commandes prêtes : un bouton rotatif et « Envoyer »
    group.add(at(roundedBox(ctx, 2.6, 1.4, 0.4, 0.06, body), 3.9, 0.5, 1.5));
    const lcd = display(ctx, 2.3, 0.4, 480, "#b9c7a4");
    group.add(at(lcd.mesh, 3.9, 0.95, 1.72));
    const kCmd = at(knob(ctx, 0.22, 0.1), 3.35, 0.4, 1.7);
    const btnSend = at(block(ctx, 0.8, 0.36, 0.14, ctx.plastic(0x1f8f5a, 0.4)), 4.4, 0.4, 1.72);
    group.add(kCmd, btnSend, at(label("Commande", 0.17), 3.35, 0.05, 1.76), at(label("Envoyer", 0.17), 4.4, 0.05, 1.76));
    const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      { id: "bouton-alimentation", label: "Bouton d'alimentation : appuie pour allumer ou éteindre", parts: [btnPower], param: "power", track: sp(2.1, 0.25, 1.22), press: (v) => 1 - v.power },
      { id: "bouton-commande", label: "Commande : tourne le bouton pour choisir", parts: [kCmd], param: "cmd", track: sp(3.35, 0.4, 1.7), reach: 1.2 },
      { id: "poussoir-envoyer", label: "Appuie pour envoyer la commande au serveur", parts: [btnSend], param: "send", track: sp(4.4, 0.4, 1.72), press: (v) => 1 - v.send },
      { id: "clavier", label: "Clavier : appuie pour taper toi-même (Échap pour finir)", parts: [kbd], param: "kb", track: sp(-0.9, -0.2, 1.7), press: (v) => 1 - v.kb },
    ];
    // état
    const term = new Term();
    let vm: LinuxVM | null = null;
    let powered = false;
    let booting = false;
    let ready = false;
    let bytes = 0;
    let up = 0;
    let lastSent = "";
    let capture = false;
    let lastSend = 0;
    let lastKb = 0;
    let dirty = true;
    let blink = 0;
    let diskFlash = 0;
    let cmd = 0;
    let disposed = false;
    let lastPaint = 0;
    const paint = () => {
      dirty = false;
      scr.draw((g, W, H) => {
        g.font = `500 ${Math.floor(H / 24.6)}px ui-monospace, Menlo, Consolas, monospace`;
        g.textBaseline = "top";
        const cw = W / 80.5;
        const ch = H / 24.6;
        if (!powered) {
          g.fillStyle = "#6f8ea3";
          g.textAlign = "center";
          g.font = `600 ${H * 0.06}px system-ui, sans-serif`;
          g.fillText(`${o.who} éteint`, W / 2, H * 0.42);
          g.font = `500 ${H * 0.04}px system-ui, sans-serif`;
          g.fillText("Appuie sur le bouton d'alimentation", W / 2, H * 0.52);
          return;
        }
        g.textAlign = "left";
        g.fillStyle = "#b8f0c8";
        term.lines().forEach((l, y) => g.fillText(l, 8, 6 + y * ch));
        if (booting && bytes === 0) {
          g.fillStyle = "#e8f1f7";
          g.fillText("Chargement du noyau Linux (10 Mo) dans l'émulateur…", 8, 6);
        }
        if (Math.floor(blink * 2) % 2 === 0 && ready) {
          g.fillStyle = "#b8f0c8";
          g.fillRect(8 + term.cx * cw, 6 + term.cy * ch, cw * 0.9, ch * 0.9);
        }
        if (capture) {
          g.fillStyle = "#f0b24a";
          g.font = `600 ${H * 0.04}px system-ui, sans-serif`;
          g.textAlign = "right";
          g.fillText("● clavier actif (Échap : quitter)", W - 10, H - H * 0.06);
        }
      });
    };
    const stop = () => {
      vm?.destroy();
      vm = null;
      powered = booting = ready = false;
      bytes = 0;
      up = 0;
      term.write("\x1b[2J\x1b[H");
      term.cx = 0;
      term.cy = 0;
      lPower.material = offM;
      lDisk.material = offM;
    };
    const start = () => {
      powered = true;
      booting = true;
      lPower.material = greenM;
      void bootLinux((b) => {
        term.feed(b);
        bytes++;
        dirty = true;
        diskFlash = 0.06;
        if (!ready && /~%\s*$|login:\s*$/.test(term.grid[term.cy].join("").slice(0, term.cx + 1))) ready = true;
      }).then((m) => {
        if (disposed || !powered) m.destroy();
        else vm = m;
      }).catch(() => {
        booting = false;
        term.write("\r\nImpossible de démarrer l'émulateur.\r\n");
        dirty = true;
      });
      dirty = true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (!capture || !vm) return;
      let s: string | null = null;
      if (e.key === "Escape") {
        capture = false;
        dirty = true;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.ctrlKey && e.key.length === 1) s = String.fromCharCode(e.key.toUpperCase().charCodeAt(0) & 31);
      else if (e.key.length === 1 && !e.metaKey && !e.altKey) s = e.key;
      else s = ({ Enter: "\n", Backspace: "\x7f", Tab: "\t", ArrowUp: "\x1b[A", ArrowDown: "\x1b[B", ArrowRight: "\x1b[C", ArrowLeft: "\x1b[D" } as Record<string, string>)[e.key] ?? null;
      if (s === null) return;
      e.preventDefault();
      e.stopPropagation();
      vm.send(s);
    };
    if (typeof globalThis.window !== "undefined") window.addEventListener("keydown", onKey, true);
    track({
      dispose: () => {
        disposed = true;
        if (typeof globalThis.window !== "undefined") window.removeEventListener("keydown", onKey, true);
        vm?.destroy();
        vm = null;
      },
    });
    return {
      handles,
      apply(v) {
        cmd = v.cmd;
        setKnob(kCmd, v.cmd / (CMDS.length - 1));
        lcd.draw((g, W, H) => {
          g.fillStyle = "#1e2a1a";
          g.font = `700 ${Math.round(H * 0.42)}px ui-monospace, Menlo, monospace`;
          g.textAlign = "left";
          g.fillText(CMDS[v.cmd].slice(0, 22), 12, H * 0.68, W - 24);
        });
        if (v.power === 1 && !powered && typeof globalThis.window !== "undefined") start();
        else if (v.power === 0 && powered) stop();
        if (v.kb !== lastKb) {
          lastKb = v.kb;
          capture = powered ? !capture : false;
        }
        if (v.send !== lastSend) {
          lastSend = v.send;
          if (vm && ready) {
            lastSent = CMDS[v.cmd];
            vm.send(CMDS[v.cmd] + "\n");
          }
        }
        dirty = true;
      },
      tick(dt) {
        blink += dt;
        if (powered) up += dt;
        if (diskFlash > 0) {
          diskFlash -= dt;
          lDisk.material = amberM;
        } else if (powered) lDisk.material = offM;
        if (dirty || (powered && ready && Math.floor((blink - dt) * 2) !== Math.floor(blink * 2))) {
          if (blink - lastPaint > 0.06) {
            lastPaint = blink;
            paint();
          }
        }
      },
      readout() {
        return [
          { label: o.who, value: !powered ? "éteint" : ready ? "en marche : invite de commande prête" : booting ? "démarrage du noyau en cours…" : "en marche" },
          { label: "Système", value: "Linux 6.8.12 (Buildroot), architecture x86 32 bits, 96 Mo de mémoire, émulé par v86" },
          { label: "Temps depuis l'allumage", value: powered ? `${Math.floor(up)} s` : "—" },
          { label: "Octets reçus de la console", value: bytes.toLocaleString("fr-FR") },
          { label: "Dernière commande envoyée", value: lastSent || "aucune" },
          { label: "Clavier", value: capture ? "actif : tout ce que tu tapes va au serveur (Échap pour finir)" : "inactif : clique sur le clavier pour taper" },
          { label: "Commande prête", value: CMDS[cmd] },
        ];
      },
    };
  },
  };
}

export const linuxServer: Spec = linuxMachine({
  key: "serveur-linux",
  name: "Serveur Linux : console réelle",
  lab: "informatique",
  blurb: "Un vrai système Linux (noyau 6.8) qui démarre dans le navigateur, sur un PC x86 émulé par v86. Tu vois le journal de démarrage du noyau, puis tu tapes de vraies commandes : tout ce que tu lis est produit par Linux, pas par un script.",
  experiment: "Allume le serveur et lis le journal de démarrage : quelle mémoire le noyau détecte-t-il ? Quand l'invite apparaît, lance « uname -a », « free », « ps » puis « ls / ». Active le clavier et crée un fichier : echo salut > /tmp/a puis cat /tmp/a. Éteins et rallume : le fichier existe-t-il encore ?",
  cmds: ["uname -a", "uptime", "free", "ps", "ls /", "df", "cat /proc/cpuinfo", "dmesg | tail -5", "echo Bonjour depuis un vrai Linux"],
  who: "Serveur",
});

/** Routeur : la table de routage et les interfaces sont celles du vrai noyau Linux. Il n'y a pas de netfilter dans ce noyau : le filtrage est dans l'équipement « pare-feu à règles ». */
export const linuxRouter: Spec = linuxMachine({
  key: "routeur-linux",
  name: "Routeur Linux : vraies commandes réseau",
  lab: "reseaux",
  blurb: "Un vrai Linux (noyau 6.8) fait office de routeur. Les commandes ip, route, ifconfig, sysctl, arp et ping s'exécutent dans le noyau : la table de routage, les adresses et le transfert de paquets sont réels. Ce noyau n'a pas de filtrage de paquets (iptables) : le filtrage se fait avec le pare-feu à règles du laboratoire.",
  experiment: "Dans l'ordre : monte les interfaces, donne 192.168.1.1/24 à eth0 puis 10.1.1.1/24 à lo, regarde la table de routage. Ajoute la route vers 10.0.0.0/8 via 192.168.1.254, puis une route par défaut, demande par quelle route part 10.9.9.9 avec « ip route get ». Active le transfert IPv4 avec sysctl. Efface la route par défaut : que répond ping vers un réseau inconnu ?",
  cmds: [
    "ip link set lo up; ip link set eth0 up; ip addr",
    "ip addr add 192.168.1.1/24 dev eth0",
    "ip addr add 10.1.1.1/24 dev lo",
    "ip route",
    "route -n",
    "ip route add 10.0.0.0/8 via 192.168.1.254",
    "ip route add default via 192.168.1.254",
    "ip route get 10.9.9.9",
    "ip route del default",
    "ping -c 2 10.1.1.1",
    "ping -c 1 -W 1 172.16.0.1",
    "sysctl net.ipv4.ip_forward",
    "sysctl -w net.ipv4.ip_forward=1",
    "arp -n",
  ],
  who: "Routeur",
  powerLabel: "Alimentation",
});

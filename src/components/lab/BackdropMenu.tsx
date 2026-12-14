"use client";

import { useRef, useState } from "react";
import type { LabController } from "@/lab/controller";
import { LABS } from "@/labs/kit";
import { ROOM_ORDER, ROOM_THEMES } from "@/three/rooms";
import { BACKDROP_COLORS, DEFAULT_BACKDROP, imageToDataUrl, type Backdrop, type BackdropKind } from "@/three/backdrop";
import styles from "./lab.module.css";

const KINDS: { kind: BackdropKind; label: string }[] = [
  { kind: "salle", label: "Salle de TP" },
  { kind: "uni", label: "Couleur unie" },
  { kind: "quadrille", label: "Quadrillé" },
  { kind: "image", label: "Mon image" },
];

/** Fenêtre de réglage du fond : salle de TP, couleur unie, quadrillé ou image personnelle. */
export function BackdropMenu({ ctl, value, onClose }: { ctl: LabController; value: Backdrop; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const set = (patch: Partial<Backdrop>) => ctl.setBackdrop({ ...value, ...patch });
  const roomName = value.room === "auto" ? null : ROOM_THEMES[value.room];
  const needsColor = value.kind === "uni" || value.kind === "quadrille";

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr("");
    try {
      set({ kind: "image", image: await imageToDataUrl(f) });
    } catch {
      setErr("Cette image n'a pas pu être lue. Essaie un fichier JPEG ou PNG.");
    }
  };

  return (
    <div className={`${styles.pop} ${styles.backdropPop}`} role="dialog" aria-label="Fond du laboratoire">
      <div className={styles.popHead}>
        <h3>Fond du laboratoire</h3>
        <button type="button" className={styles.x} aria-label="Fermer" onClick={onClose}>
          ×
        </button>
      </div>
      <div className={styles.kinds} role="radiogroup" aria-label="Type de fond">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            role="radio"
            aria-checked={value.kind === k.kind}
            className={`${styles.chipBtn} ${value.kind === k.kind ? styles.chipOn : ""}`}
            onClick={() => (k.kind === "image" && !value.image ? file.current?.click() : set({ kind: k.kind }))}
          >
            {k.label}
          </button>
        ))}
      </div>
      {value.kind === "salle" && (
        <>
          <div className={styles.kinds} role="radiogroup" aria-label="Salle de TP">
            <button type="button" role="radio" aria-checked={value.room === "auto"} className={`${styles.chipBtn} ${styles.chipSm} ${value.room === "auto" ? styles.chipOn : ""}`} onClick={() => set({ room: "auto" })}>
              Selon l'instrument
            </button>
            {ROOM_ORDER.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={value.room === id} className={`${styles.chipBtn} ${styles.chipSm} ${value.room === id ? styles.chipOn : ""}`} onClick={() => set({ room: id })}>
                {LABS.find((l) => l.id === id)?.name ?? id}
              </button>
            ))}
          </div>
          <p className={styles.fine}>
            {roomName ? (
              <>
                <b>{roomName.name}</b> : {roomName.blurb}.
              </>
            ) : (
              "La salle change toute seule selon le domaine de l'instrument que tu poses."
            )}
          </p>
        </>
      )}
      {needsColor && (
        <div className={styles.swatches} aria-label="Couleur du fond">
          {BACKDROP_COLORS.map((c) => (
            <button
              key={c.color}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={value.color.toLowerCase() === c.color}
              className={`${styles.swatch} ${value.color.toLowerCase() === c.color ? styles.swatchOn : ""}`}
              style={{ background: c.color }}
              onClick={() => set({ color: c.color })}
            />
          ))}
          <label className={styles.custom}>
            <input type="color" value={value.color} onChange={(e) => set({ color: e.target.value })} aria-label="Autre couleur" />
            Autre
          </label>
        </div>
      )}
      {value.kind === "image" && (
        <p className={styles.fine}>
          {value.image ? "Ton image sert de fond." : "Choisis une image sur ton ordinateur."}{" "}
          <button type="button" className={styles.link} onClick={() => file.current?.click()}>
            {value.image ? "Changer d'image" : "Parcourir…"}
          </button>
        </p>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <p className={styles.fine}>Un fond clair et uni fait mieux ressortir le point de ta main. Le choix est gardé sur cet ordinateur ; l'image ne quitte pas ton navigateur.</p>
      {err && <p className={styles.err}>{err}</p>}
      <button type="button" className={`${styles.btn} ${styles.small}`} onClick={() => ctl.setBackdrop(DEFAULT_BACKDROP)}>
        Revenir à la salle de TP
      </button>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { CATALOG } from "@/labs/catalog";
import { useAuth } from "@/lib/auth";
import styles from "./auth.module.css";

/** Le laboratoire demande un compte ; l'écran d'accueil montre le matériel pour donner envie de s'inscrire. */
export function AuthGate({ children }: { children: (account: { name: string; logout: () => void }) => ReactNode }) {
  const { state, submit, logout } = useAuth();
  if (state.status === "in") return <>{children({ name: state.user.name, logout: () => void logout() })}</>;
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Link href="/" className={styles.brand} aria-label="SPATIAL AI, accueil">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#003c6e" />
            <path d="M16 6l9 5v10l-9 5-9-5V11z" fill="none" stroke="#fab40e" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M7 11l9 5 9-5M16 16v10" fill="none" stroke="#17b3a3" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <span>
            SPATIAL <b>AI</b>
          </span>
        </Link>
        <Link href="/" className={styles.back}>
          ← Retour à l'accueil
        </Link>
      </header>
      <div className={styles.grid}>
        <section className={styles.pitch} aria-labelledby="pitch-title">
          <h1 id="pitch-title">Entrez dans le laboratoire</h1>
          <p>
            {CATALOG.length} instruments à manipuler à la souris ou du bout des doigts devant votre webcam. Un compte gratuit vous donne accès au laboratoire complet.
          </p>
          <ul className={styles.thumbs} aria-label="Quelques instruments du laboratoire">
            {CATALOG.slice(0, 6).map((s) => (
              <li key={s.key}>
                <img src={`/img/labs/${s.key}.webp`} width={720} height={405} alt="" loading="lazy" decoding="async" />
                <span>{s.name}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.card} aria-label="Compte">
          {state.status === "loading" ? <p className={styles.wait}>Vérification de votre session…</p> : <Form down={state.status === "down"} submit={submit} />}
        </section>
      </div>
    </main>
  );
}

function Form({ down, submit }: { down: boolean; submit: (mode: "login" | "register", f: { email: string; password: string; name?: string }) => Promise<string | null> }) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(down ? "Le service de comptes est momentanément injoignable." : "");
  const reg = mode === "register";

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    const msg = await submit(mode, { email: String(f.get("email")), password: String(f.get("password")), name: String(f.get("name") ?? "") });
    setBusy(false);
    if (msg) setErr(msg);
  };

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Inscription ou connexion">
        <button type="button" role="tab" aria-selected={reg} className={reg ? styles.tabOn : ""} onClick={() => (setMode("register"), setErr(""))}>
          Créer un compte
        </button>
        <button type="button" role="tab" aria-selected={!reg} className={!reg ? styles.tabOn : ""} onClick={() => (setMode("login"), setErr(""))}>
          Se connecter
        </button>
      </div>
      <form onSubmit={(e) => void onSubmit(e)} className={styles.form}>
        {reg && (
          <label>
            Nom affiché
            <input name="name" type="text" autoComplete="name" maxLength={60} placeholder="Ada Lovelace" />
          </label>
        )}
        <label>
          Adresse e-mail
          <input name="email" type="email" required autoComplete="email" placeholder="vous@exemple.sn" />
        </label>
        <label>
          Mot de passe
          <input name="password" type="password" required minLength={reg ? 8 : 1} autoComplete={reg ? "new-password" : "current-password"} />
          {reg && <small>8 caractères au minimum.</small>}
        </label>
        <button type="submit" className={styles.submit} disabled={busy}>
          {busy ? "Un instant…" : reg ? "Créer mon compte" : "Me connecter"}
        </button>
        <p className={styles.err} role="alert">
          {err}
        </p>
      </form>
      <p className={styles.fine}>Aucun e-mail n'est envoyé. La vidéo de votre caméra reste dans votre navigateur : rien n'est transmis.</p>
    </>
  );
}

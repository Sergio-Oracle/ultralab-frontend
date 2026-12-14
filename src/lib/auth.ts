"use client";

import { useCallback, useEffect, useState } from "react";

export interface User {
  id: number;
  email: string;
  name: string;
}

/** loading : vérification en cours · out : pas de compte connecté · in : connecté · down : service de comptes injoignable */
export type AuthState = { status: "loading" | "out" | "down" } | { status: "in"; user: User };

async function call(path: string, method: "GET" | "POST", body?: unknown): Promise<{ status: number; data: { user?: User; error?: string } }> {
  const res = await fetch(`/api/auth/${path}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: { user?: User; error?: string } = {};
  try {
    data = await res.json();
  } catch {
    /* réponse sans corps */
  }
  return { status: res.status, data };
}

/** État du compte, et actions pour s'inscrire, se connecter, se déconnecter. */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    let live = true;
    call("me", "GET")
      .then((r) => {
        if (!live) return;
        if (r.status === 200 && r.data.user) setState({ status: "in", user: r.data.user });
        else if (r.status === 401) setState({ status: "out" });
        else setState({ status: "down" });
      })
      .catch(() => live && setState({ status: "down" }));
    return () => {
      live = false;
    };
  }, []);

  /** Renvoie un message d'erreur, ou null si tout s'est bien passé. */
  const submit = useCallback(async (mode: "login" | "register", fields: { email: string; password: string; name?: string }): Promise<string | null> => {
    try {
      const r = await call(mode, "POST", fields);
      if ((r.status === 200 || r.status === 201) && r.data.user) {
        setState({ status: "in", user: r.data.user });
        return null;
      }
      return r.data.error ?? "Le service de comptes ne répond pas. Réessaie dans un instant.";
    } catch {
      return "Le service de comptes ne répond pas. Réessaie dans un instant.";
    }
  }, []);

  const logout = useCallback(async () => {
    await call("logout", "POST", {}).catch(() => undefined);
    setState({ status: "out" });
  }, []);

  return { state, submit, logout };
}

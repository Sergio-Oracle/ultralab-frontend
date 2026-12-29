/** Client de la salle de TP partagée : flux d'événements (SSE) pour recevoir, POST pour envoyer. */
export interface RoomUser {
  uid: number;
  name: string;
  key: string | null;
  params: Record<string, number>;
  readout: { label: string; value: string }[];
  ts: number;
  assignmentId?: number;
}
export type RoomEvent =
  | { type: "hello"; role: "teacher" | "student"; users?: RoomUser[]; hands?: number[]; projection: { key: string; params: Record<string, number> } | null }
  | ({ type: "state" } & RoomUser)
  | { type: "join" | "leave"; uid: number; name: string }
  | { type: "hand"; uid: number; name: string; up: boolean }
  | { type: "set" | "project"; key: string; params: Record<string, number> }
  | { type: "project_stop" };

export type RoomStatus = "connexion" | "connecté" | "reconnexion";

export interface RoomHandle {
  state(body: { key: string; params: Record<string, number>; readout: { label: string; value: string }[]; assignmentId?: number }): Promise<void>;
  send(body: Record<string, unknown>): Promise<void>;
  close(): void;
}

async function post(path: string, body: unknown, keepalive = false): Promise<void> {
  await fetch(path, { method: "POST", credentials: "same-origin", keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => undefined);
}

export function openRoom(classId: number, onEvent: (e: RoomEvent) => void, onStatus: (s: RoomStatus) => void): RoomHandle {
  const base = `/api/rooms/${classId}`;
  const es = new EventSource(`${base}/events`);
  onStatus("connexion");
  es.onopen = () => onStatus("connecté");
  es.onerror = () => onStatus("reconnexion");
  es.onmessage = (m) => {
    try {
      onEvent(JSON.parse(m.data) as RoomEvent);
    } catch {
      /* message illisible : ignoré */
    }
  };
  return {
    state: (b) => post(`${base}/state`, b),
    send: (b) => post(`${base}/send`, b, true),
    close: () => es.close(),
  };
}

/** Réglages d'un équipement sous forme d'objet, pour l'envoyer. */
export const snapshotParams = (eq: { params: readonly { id: string }[]; getParam(id: string): number }) => Object.fromEntries(eq.params.map((p) => [p.id, eq.getParam(p.id)]));

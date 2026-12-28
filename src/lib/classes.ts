/** Client de l'API des classes, devoirs et rendus (même origine que le compte : le cookie de session suffit). */
export type Mode = "guide" | "libre" | "evaluation";
export const MODE_NAMES: Record<Mode, string> = { guide: "Guidé", libre: "Libre", evaluation: "Évaluation" };
export const MODE_HELP: Record<Mode, string> = {
  guide: "Étapes à suivre, avec aide « Je suis perdu » et « Fais-le pour moi ».",
  libre: "Tout le matériel est à disposition, l'énoncé seul guide.",
  evaluation: "Sans aide ni étapes ; le temps est compté.",
};

export interface Step {
  text: string;
  hint: string;
  set?: { param: string; value: number };
  when?: { param: string; min: number; max: number };
}
export interface Criterion {
  label: string;
  points: number;
}
export interface Assignment {
  id: number;
  classId: number;
  title: string;
  equipment: string;
  mode: Mode;
  instructions: string;
  steps: Step[];
  rubric: Criterion[];
  helpPenalty: number;
  due: number | null;
  durationMin: number | null;
  published: boolean;
  created: number;
  counts?: { started: number; submitted: number; graded: number };
  mine?: Submission | null;
}
export interface NotebookEntry {
  t: number;
  equipment: string;
  settings: { label: string; value: string }[];
  readings: { label: string; value: string }[];
}
export interface LogEntry {
  /** secondes depuis le début du devoir */
  t: number;
  /** réglage modifié */
  p: string;
  v: number;
  /** vrai si l'aide « Fais-le pour moi » l'a posé */
  help?: boolean;
}
export interface Submission {
  id: number;
  assignmentId: number;
  userId: number;
  started: number;
  submitted: number | null;
  late: boolean;
  helpUsed: number;
  scores: number[] | null;
  penalty: number;
  grade: number | null;
  comment: string;
  gradedAt: number | null;
  updated: number;
  status: "en cours" | "rendu";
  notebook?: NotebookEntry[];
  log?: LogEntry[];
  answer?: string;
}
export interface ClassInfo {
  id: number;
  name: string;
  role: "teacher" | "student";
  code: string | null;
  students?: number;
}
export interface StudentRow {
  submissionId: number | null;
  userId: number;
  name: string;
  email: string;
  started: number | null;
  submitted: number | null;
  late: boolean;
  helpUsed: number | null;
  grade: number | null;
  penalty: number | null;
  gradedAt: number | null;
  status: "non commencé" | "en cours" | "rendu";
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method, credentials: "same-origin", headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Le service est injoignable. Réessaie dans un instant.");
  }
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    /* pas de corps */
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Erreur du service");
  return data as T;
}

export const fmtDate = (s: number | null) => (s ? new Date(s * 1000).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—");
export const fmtNum = (x: number | null | undefined) => (x === null || x === undefined ? "—" : String(Number(x.toFixed(2))).replace(".", ","));
export const maxPoints = (r: Criterion[]) => r.reduce((a, c) => a + c.points, 0);

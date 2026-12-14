import { LABS } from "@/labs/kit";

/** Défilement des disciplines : la liste est écrite deux fois pour que la boucle ne se voie pas. */
export function Marquee() {
  const names = LABS.map((l) => l.name);
  return (
    <ul className="marquee-track">
      {[...names, ...names].map((n, i) => (
        <li key={i} aria-hidden={i >= names.length ? true : undefined}>
          {n}
        </li>
      ))}
    </ul>
  );
}

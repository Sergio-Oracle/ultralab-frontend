import Link from "next/link";
import { CATALOG } from "@/labs/catalog";
import { LABS } from "@/labs/kit";

const PEEK = [
  { key: "pendule", title: "Période exacte ou petits angles ?", text: "Le mouvement est intégré sans approximation et la période est mesurée sur le mouvement lui-même." },
  { key: "pcr", title: "Six tubes, un seuil", text: "Chaque dilution franchit le seuil de fluorescence quelques cycles plus tard : mesurez l'écart." },
  { key: "dosage", title: "Le bon indicateur ?", text: "Dosez un acide, choisissez l'indicateur coloré et voyez l'erreur qu'il introduit sur le volume équivalent." },
  { key: "poutre", title: "Où la poutre travaille-t-elle ?", text: "La couleur montre la contrainte ; le coefficient de sécurité dit si la poutre tient." },
];

export function Peek() {
  return (
    <div className="peek">
      {PEEK.map((p) => {
        const spec = CATALOG.find((s) => s.key === p.key);
        if (!spec) return null;
        return (
          <Link key={p.key} href={`/lab?poser=${spec.key}`}>
            <img src={`/img/labs/${spec.key}.webp`} width={720} height={405} alt={`${spec.name} dans le laboratoire`} loading="lazy" decoding="async" />
            <small>{LABS.find((l) => l.id === spec.lab)?.name}</small>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </Link>
        );
      })}
    </div>
  );
}

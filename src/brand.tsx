/** Nom et icône de la plateforme : un seul endroit à changer. */
export const BRAND = {
  /** Nom en deux parties (la seconde en couleur). Pour adopter « UltraLab » : first = "Ultra", full = "UltraLab". */
  first: "Unidac",
  second: "Lab",
  full: "UnidacLab",
  tagline: "Laboratoires virtuels que l'on manipule à la main",
};

/** Icône : un flacon de laboratoire et, au-dessus, le repère de la main (disque ambre, anneau marine) qui le désigne. */
export function BrandMark({ size = 30, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill={onDark ? "#fff" : "#003c6e"} />
      {/* liquide */}
      <path d="M9.6 21.2h12.8l2 3.6c.5.9-.1 2-1.1 2H8.7c-1 0-1.6-1.1-1.1-2z" fill="#17b3a3" />
      {/* flacon */}
      <path d="M12.6 8.5h6.8M13.6 8.5v6.2l-5.5 10c-.6 1 .1 2.3 1.3 2.3h13.2c1.2 0 1.9-1.3 1.3-2.3l-5.5-10V8.5" fill="none" stroke={onDark ? "#003c6e" : "#fff"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      {/* repère de la main */}
      <circle cx="23.5" cy="9" r="4.6" fill="none" stroke={onDark ? "#003c6e" : "#fff"} strokeWidth="1.4" opacity=".95" />
      <circle cx="23.5" cy="9" r="2.5" fill="#fab40e" />
    </svg>
  );
}

export const BrandName = () => (
  <span>
    {BRAND.first}
    <b>{BRAND.second}</b>
  </span>
);

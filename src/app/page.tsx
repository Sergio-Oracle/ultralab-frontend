import Link from "next/link";
import { CATALOG } from "@/labs/catalog";
import { LABS } from "@/labs/kit";
import { Library } from "@/components/landing/Library";
import { Marquee } from "@/components/landing/Marquee";
import { Peek } from "@/components/landing/Peek";
import { ShowcaseCard } from "@/components/landing/ShowcaseCard";
import { Announce, SiteHeader, RevealRoot } from "@/components/landing/Chrome";
import "@/components/landing/landing.css";

const N = CATALOG.length;

export default function HomePage() {
  return (
    <RevealRoot>
      <a className="skip" href="#contenu">Aller au contenu</a>
      <Announce count={N} labs={LABS.length} />
      <SiteHeader />
<main id="contenu">
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Université Numérique Cheikh Hamidou Kane</p>
            <h1>Le laboratoire virtuel qui se manipule à la main</h1>
            <p className="lead">Robotique, physique, chimie, biologie, réseaux, cybersécurité, bâtiment… Posez un équipement, réglez-le, mesurez, et saisissez-le du bout des doigts avec la simple webcam de votre ordinateur.</p>
            <div className="cta-row">
              <Link className="btn btn-primary btn-lg" href="/lab">Entrer dans le laboratoire</Link>
              <a className="btn btn-link" href="#catalogue">Voir le matériel <span aria-hidden="true">→</span></a>
            </div>
            <p className="fine">Compte gratuit, aucune installation. Parcourez le catalogue sans vous inscrire ; la vidéo de la caméra reste dans votre navigateur : rien n'est envoyé.</p>
          </div>
          <div className="hero-visual">
            <ShowcaseCard />
          </div>
        </div>
        <div className="wrap stats" aria-label="Chiffres clés">
          <div><b>{N}</b><span>équipements virtuels</span></div>
          <div><b>{LABS.length}</b><span>laboratoires</span></div>
          <div><b>0</b><span>installation à faire</span></div>
          <div><b>MIT</b><span>licence libre</span></div>
        </div>
        <div className="marquee" aria-label="Disciplines couvertes">
          <Marquee />
        </div>
      </section>
      <section className="section" id="pourquoi">
        <div className="wrap">
          <h2>SPATIAL AI fait toucher la science</h2>
          <p className="section-lead">Une plateforme pensée pour une université numérique : les étudiants manipulent, les chercheurs explorent, les enseignants n'ont rien à préparer.</p>
          <div className="pastels">
            <article className="pastel p-yellow reveal">
              <div className="pastel-body">
                <p className="tag">Confiance</p>
                <h3>Apprendre en manipulant, sans risque</h3>
                <p className="strong">{N} équipements prêts à l'emploi</p>
                <p>Posez, réglez, recommencez : pas de réactif à payer, pas de file d'attente devant le matériel, pas de casse.</p>
              </div>
              <svg className="pastel-art" viewBox="0 0 240 180" role="img" aria-label="Fiole et courbe"><rect width="240" height="180" fill="#fbe3a6" /><path d="M96 28h48v38l36 62a12 12 0 0 1-10 18H70a12 12 0 0 1-10-18l36-62z" fill="#fff" stroke="#966c08" strokeWidth="5" strokeLinejoin="round" /><path d="M78 118h84l18 30a8 8 0 0 1-7 12H67a8 8 0 0 1-7-12z" fill="#fab40e" /><circle cx="108" cy="140" r="6" fill="#fff" opacity=".8" /><circle cx="134" cy="132" r="4" fill="#fff" opacity=".8" /></svg>
            </article>
            <article className="pastel p-peach reveal">
              <div className="pastel-body">
                <p className="tag">Simplicité</p>
                <h3>Rien à installer, rien à apporter</h3>
                <p className="strong">Un navigateur et une webcam</p>
                <p>Le matériel est fourni par la plateforme. Les gestes de la main remplacent la souris : pincer pour saisir, deux mains pour agrandir, tourner, mesurer.</p>
              </div>
              <svg className="pastel-art" viewBox="0 0 240 180" role="img" aria-label="Main qui pince"><rect width="240" height="180" fill="#fdd2b5" /><circle cx="120" cy="92" r="52" fill="none" stroke="#b35a1f" strokeWidth="3" strokeDasharray="6 8" /><path d="M96 126c-14-10-22-28-14-40 5-8 14-6 18 2l8 14V62a9 9 0 0 1 18 0v28l4-22a9 9 0 0 1 18 2l-2 26 8-14a9 9 0 0 1 16 8c-4 18-8 34-24 44z" fill="#fff" stroke="#b35a1f" strokeWidth="5" strokeLinejoin="round" /></svg>
            </article>
            <article className="pastel p-mint reveal">
              <div className="pastel-body">
                <p className="tag">Rigueur</p>
                <h3>Des mesures que l'on peut vérifier</h3>
                <p className="strong">Plus de 300 tests contre des valeurs de référence</p>
                <p>Chaque modèle de calcul est testé (période exacte du pendule, Δv de Hohmann, pH d'un dosage…) et ses hypothèses sont écrites dans l'énoncé de l'expérience.</p>
              </div>
              <svg className="pastel-art" viewBox="0 0 240 180" role="img" aria-label="Courbe de mesure"><rect width="240" height="180" fill="#bfe6d8" /><path d="M30 150h180M30 150V30" stroke="#17624f" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M36 138C70 138 78 60 110 60s40 74 94 74" stroke="#0e8f78" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="110" cy="60" r="9" fill="#fff" stroke="#17624f" strokeWidth="4" /></svg>
            </article>
            <article className="pastel p-sky reveal">
              <div className="pastel-body">
                <p className="tag">Liberté</p>
                <h3>Libre, ouvert et hébergeable chez vous</h3>
                <p className="strong">Licence MIT</p>
                <p>Le code est public : l'université peut l'étudier, le modifier, l'héberger et y ajouter ses propres équipements. Aucune dépendance à un éditeur.</p>
              </div>
              <svg className="pastel-art" viewBox="0 0 240 180" role="img" aria-label="Code ouvert"><rect width="240" height="180" fill="#bfdcf5" /><path d="M92 62L52 90l40 28M148 62l40 28-40 28" stroke="#003c6e" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M132 52l-24 76" stroke="#006fcc" strokeWidth="8" strokeLinecap="round" /></svg>
            </article>
          </div>
        </div>
      </section>
      <section className="section dark" id="interieur">
        <div className="wrap">
          <h2>Un coup d'œil à l'intérieur des laboratoires</h2>
          <Peek />
          <div className="center"><Link className="btn btn-primary" href="/lab">Entrer dans le laboratoire</Link> <a className="btn btn-light" href="#catalogue">Parcourir le catalogue</a></div>
        </div>
      </section>
      <section className="section tint" id="choisir">
        <div className="wrap">
          <h2>Choisissez comment commencer</h2>
          <div className="trio">
            <Link className="choice reveal" href="/lab?poser=pendule"><span className="ico" aria-hidden="true">⚗</span><b>Essayer un laboratoire</b><span>Un pendule posé pour vous, en un clic.</span></Link>
            <a className="choice reveal" href="#catalogue"><span className="ico" aria-hidden="true">▦</span><b>Parcourir le catalogue</b><span>Tout le matériel, par discipline.</span></a>
            <a className="choice reveal" href="https://github.com/Sergio-Oracle/spatial-ai-frontend/tree/main/docs" rel="noopener"><span className="ico" aria-hidden="true">≣</span><b>Lire la documentation</b><span>Cas d'usage, modèles, inventaire visé.</span></a>
          </div>
          <p className="center small">Chaque modèle de calcul est vérifié par des tests ; aucun n'est certifié pour la conception réelle.</p>
        </div>
      </section>
      <section className="section" id="cours">
        <div className="wrap split">
          <div>
            <h2>Facile à utiliser dans vos cours</h2>
            <img className="rounded" src="/img/labs/rlc.webp" width="720" height="405" loading="lazy" alt="Circuit RLC avec sa courbe de résonance" />
          </div>
          <div className="stack">
            <article className="mini p-peach"><h3>Une expérience, un énoncé</h3><p>Chaque équipement vient avec la question à se poser : « amène la pince sur la cible », « retrouve 3,9 km/s »… L'enseignant n'a rien à rédiger.</p></article>
            <article className="mini p-mint"><h3>Manipulez comme au laboratoire</h3><p>Saisissez le robinet de la burette, la masse du pendule, le cavalier du banc d'optique : la pièce se déplace sous la main et la mesure change en direct.</p></article>
            <article className="mini p-yellow"><h3>Intégration à Moodle <span className="badge">prévu</span></h3><p>Lancement depuis le cours et retour des notes par LTI 1.3 : c'est la prochaine étape après le catalogue.</p></article>
          </div>
        </div>
      </section>
      <section className="section lib" id="catalogue">
        <div className="wrap">
          <h2>Explorez la bibliothèque de laboratoires</h2>
          <p className="section-lead">{N} équipements aujourd'hui, par discipline. Chacun s'ouvre en un clic dans le laboratoire.</p>
          <Library />
          <p className="center small">Bientôt : bras à 6 axes, piston à gaz, fusée multi-étages, génétique, algorithmes de tri, pare-feu, hachage, treillis…
            <a href="https://github.com/Sergio-Oracle/spatial-ai-frontend/blob/main/docs/catalogue-labos.md" rel="noopener">Inventaire complet visé</a></p>
        </div>
      </section>
      <section className="section navy" id="fonctionnement">
        <div className="wrap">
          <h2>Comment ça marche</h2>
          <ol className="steps">
            <li className="step reveal"><span className="num">1</span><h3>Ouvrir le laboratoire</h3><p>Un simple lien, sur ordinateur : créez votre compte gratuit en une minute. Pas d'installation, pas de plug-in.</p><Link className="btn btn-primary" href="/lab">Ouvrir</Link></li>
            <li className="step reveal"><span className="num">2</span><h3>Activer la caméra, calibrer</h3><p>Deux pincements suffisent pour adapter la zone de contrôle à votre bras. La caméra reste locale.</p></li>
            <li className="step reveal"><span className="num">3</span><h3>Poser, régler, mesurer</h3><p>Choisissez un équipement, réglez ses paramètres, lisez les mesures en direct et suivez l'expérience proposée.</p></li>
          </ol>
          <p className="center small light">Pour les gestes, un ordinateur avec webcam est recommandé ; les réglages à la souris fonctionnent sans caméra.</p>
        </div>
      </section>
      <section className="section" id="technologie">
        <div className="wrap">
          <h2>Sous le capot</h2>
          <p className="section-lead">Des briques ouvertes, qui tournent dans le navigateur de l'étudiant : pas de serveur de rendu à payer.</p>
          <div className="techs">
            <article className="tech"><h3>WebGL et Three.js</h3><p>Le rendu 3D tourne dans le navigateur, sur ordinateur comme sur tablette.</p></article>
            <article className="tech"><h3>MediaPipe</h3><p>Le suivi des mains s'exécute localement, sur la carte graphique quand elle est disponible.</p></article>
            <article className="tech"><h3>Modèles de calcul purs</h3><p>Écrits en TypeScript sans rendu, testés contre des valeurs de référence.</p></article>
            <article className="tech"><h3>Équipements générés</h3><p>Aucun fichier 3D tiers : chaque équipement est produit par le code, sans licence à gérer.</p></article>
            <article className="tech"><h3>À venir</h3><p>Serveur d'API en microservices Docker, écrans multiples, hologrammes, lancement depuis Moodle (LTI 1.3).</p></article>
            <article className="tech"><h3>Libre</h3><p>Licence MIT, dépôts publics, contributions bienvenues.</p></article>
          </div>
        </div>
      </section>
      <section className="final">
        <div className="wrap center">
          <h2>Entrez dans le laboratoire</h2>
          <p>Un pendule, une PCR, une poutre, un réseau : posez le premier équipement en moins d'une minute.</p>
          <Link className="btn btn-primary btn-lg" href="/lab">Entrer dans le laboratoire</Link>
        </div>
      </section>
    </main>
<footer className="footer">
      <div className="wrap foot-grid">
        <div>
          <Link className="brand" href="/"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#fff" /><path d="M16 6l9 5v10l-9 5-9-5V11z" fill="none" stroke="#003c6e" strokeWidth="2.4" strokeLinejoin="round" /><path d="M7 11l9 5 9-5M16 16v10" fill="none" stroke="#17b3a3" strokeWidth="2" strokeLinejoin="round" /></svg><span>SPATIAL <b>AI</b></span></Link>
          <p>Laboratoires virtuels pour l'Université Numérique Cheikh Hamidou Kane (UN-CHK).</p>
        </div>
        <div><h3>Plateforme</h3><Link href="/lab">Laboratoire</Link><a href="#catalogue">Catalogue</a><a href="#fonctionnement">Fonctionnement</a></div>
        <div><h3>Projet</h3><a href="https://github.com/Sergio-Oracle/spatial-ai-frontend" rel="noopener">Code (front)</a><a href="https://github.com/Sergio-Oracle/spatial-ai-frontend/tree/main/docs" rel="noopener">Documentation</a><a href="https://github.com/Sergio-Oracle/spatial-ai-frontend/blob/main/LICENSE" rel="noopener">Licence MIT</a></div>
      </div>
      <div className="wrap copy">© 2026 SPATIAL AI · Logiciel libre sous licence MIT</div>
    </footer>
    </RevealRoot>
  );
}

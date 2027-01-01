// 677 (LEO, 01/01/2027 — Daniel : plus aucune date coupée) — UNE LIGNE QUI SE COUPE AU BON ENDROIT.
// Les textes portent déjà leurs espaces insécables (`range677` : l'intérieur d'une date ; `where677` : « chez le gardien »).
// Seules, elles débordent ou cassent un mot quand la boîte est trop étroite. Ici chaque morceau tenu devient un petit bloc :
//   1. la ligne se coupe d'abord aux « · » ;  2. puis après la flèche d'une période ;  3. et seulement si le morceau est plus large
//   que sa boîte, à une espace. Jamais au milieu d'un mot. Un seul élément rendu : sûr dans un conteneur « flex ».
import { Fragment } from "react";

const HELD = /[\u00a0\u2060]/;
const free = (s: string) => s.replace(/\u00a0/g, " ").replace(/\u2060/g, "");

export function Tenu677({ text }: { text: string }) {
  const ko = /[\uac00-\ud7af]/.test(text) ? "[word-break:keep-all]" : undefined; // coréen : le navigateur coupe sinon au milieu d'un mot
  if (!HELD.test(text)) return ko ? <span className={ko}>{text}</span> : <>{text}</>;
  const parts = text.split(" · ");
  return (
    <span className={ko} data-tenu-677="">
      {parts.map((p, i) => {
        const dot = i < parts.length - 1 ? "\u00a0·" : "";
        const bits = p.split(" ");
        return (
          <Fragment key={i}>
            {i > 0 && " "}
            {HELD.test(p)
              ? <span className="inline-block max-w-full">{bits.map((b, k) => <Fragment key={k}>{k > 0 && " "}<span className="inline-block max-w-full">{free(b)}{k === bits.length - 1 ? dot : ""}</span></Fragment>)}</span>
              : <>{p}{dot}</>}
          </Fragment>
        );
      })}
    </span>
  );
}

'use strict';

/**
 * 24/12/2026 (BOB, accord de Daniel : « Oui, ajoute-le ») — un message demande comment payer, ou propose de payer hors de
 * l'app ? Fonction PURE et textes. Cas réel (Dallas, 24/12) : « How you wanna get paid ? » → « cash preferred or cashapp ».
 *
 * Prudence voulue : un mot isolé ne suffit pas quand il a un autre sens (« cash » nom d'un chien, « Lydia » un prénom,
 * « liquide » un aliment, « bar » un lieu, « virement » celui que HoPetSit envoie au gardien).
 */
const flat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/ł/gi, 'l').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').toLowerCase();

const HOW = [
  // anglais
  /\bhow\b.{0,25}\b(?:get|be|getting|being) paid\b/, /\bhow (?:do|can|should|would|will|shall|does|to)\b.{0,20}\b(?:pay|payment)\b/, /\bhow (?:i|we|u|you) (?:can |should |do )?pay\b/,
  /\bhow (?:much )?(?:is|are|does) (?:the )?payments?\b.{0,20}\b(?:made|done|work|handled|taken)\b/, /\b(?:payment method|method of payment|form of payment|way to pay|pay you directly|pay (?:in|at the) (?:person|door))\b/,
  // français
  /\bcomment\b.{0,25}\b(?:pay(?:e|es|er|ez|ons)|paie|paies|paient|regler|regle|reglement|remunere[re]?)\b/, /\b(?:comment|quel)\b.{0,30}\b(?:mode|moyen)s? de (?:paiement|reglement)\b/,
  /\bcomment\b.{0,25}\bpaiement\b/, /\bpaiement\b.{0,25}\bcomment\b/, /\bpayer (?:sur place|directement)\b/,
  // espagnol, portugais, italien, allemand, polonais
  /\bcomo\b.{0,20}\b(?:pago|pagar|pagas|pagamos|pagarte|pagamento)\b/, /\b(?:metodo|forma) de pag(?:o|amento)\b/,
  /\bcome\b.{0,20}\b(?:pago|pagare|paghi|paghiamo|pagarti|pagamento)\b/, /\bmetodo di pagamento\b/,
  /\bwie\b.{0,25}\b(?:zahl\w*|bezahl\w*)\b/, /\bjak\b.{0,20}\b(?:zaplac\w*|plac\w*|platnosc\w*|rozlicz\w*)/,
  // coréen, japonais (sans espaces entre les mots)
  /(?:결제|지불|돈).{0,6}어떻게|어떻게.{0,6}(?:결제|지불)/, /(?:支払|お金).{0,8}(?:どう|方法)|どう.{0,6}支払/,
];

const OFF = [
  /\bcash ?app\b/, /\bvenmo\b/, /\bzelle\b/, /\bpay ?pal\b/, /\bbizum\b/, /\bwero\b/, /\bmb ?way\b/, /\bapple cash\b/, /\bwestern union\b/, /\brevolut\b/,
  /\bin cash\b/, /\bcash (?:is )?(?:preferred|only|or|please|works|fine|ok|okay|payment|on arrival)\b/, /\b(?:pay|paid|paying|prefer|accept|take|want|have)\b.{0,15}\bcash\b/, /\bcash\?/,
  /\b(?:en|du|de l'|par) ?especes?\b/, /\bespeces (?:ou|uniquement|possible|svp|stp)\b/, /\b(?:en|du) liquide\b(?! vaisselle)/, /\b(?:par|via|sur|avec) (?:lydia|sumeria)\b/, /\bpar cheque\b/,
  /\b(?:payer?|payez|paie|paye|regler|regle)\b.{0,20}\b(?:virement|main propre|directement|sur place)\b/, /\bpar virement\b.{0,20}\b(?:direct|bancaire)\b/,
  /\bsans passer par (?:l'app\w*|hopetsit)\b/, /\bhors (?:de )?(?:l'app\w*|hopetsit)\b/, /\boutside (?:of )?(?:the )?(?:app|hopetsit)\b/, /\bpay (?:you|me) direct(?:ly)?\b/,
  /\ben efectivo\b/, /\bem dinheiro\b/, /\b(?:in|per) contanti\b/, /\b(?:in bar|bar (?:zahlen|bezahlen|auf die hand)|bargeld)\b/, /\bgotowk\w*/,
  /현금/, /現金/,
];

// Le paiement DANS l'app, ou déjà fait : pas de rappel à quelqu'un qui dit juste.
const ALREADY = /\b(?:pay|paid|paying|payment|paiement|payer|payes?|paye[rz]?|paie|regler)\b.{0,20}\b(?:(?:in|through|via|on|with|by) (?:the |this )?(?:app|hopetsit)|(?:dans|sur|via|par) (?:l'app\w*|hopetsit))\b/;

/** null, 'how' (demande comment payer) ou 'off' (propose un paiement hors de l'app). */
function paymentTalk2412(text) {
  const t = flat(text);
  if (t.trim().length < 3) return null;
  if (OFF.some((re) => re.test(t))) return 'off';
  if (ALREADY.test(t)) return null;
  return HOW.some((re) => re.test(t)) ? 'how' : null;
}

// Lu par LES DEUX personnes : aucun « ton gardien », aucun montant, aucun délai.
const BODY = {
  fr: '💳 Le paiement se fait dans l’app, jamais en espèces ni ailleurs. Le propriétaire choisit et paie ici ; le gardien ou promeneur est payé après le service.',
  en: '💳 Payment is made in the app, never in cash or anywhere else. The owner chooses and pays here; the sitter or walker is paid after the service.',
  es: '💳 El pago se hace en la app, nunca en efectivo ni por otro medio. El dueño elige y paga aquí; el cuidador o paseador cobra después del servicio.',
  de: '💳 Bezahlt wird in der App, nie bar oder anderswo. Der Tierhalter wählt aus und zahlt hier; Sitter oder Gassigeher werden nach dem Service bezahlt.',
  it: '💳 Il pagamento si fa nell’app, mai in contanti o altrove. Il proprietario sceglie e paga qui; il pet sitter o dog walker viene pagato dopo il servizio.',
  pt: '💳 O pagamento é feito na app, nunca em dinheiro nem noutro lugar. O dono escolhe e paga aqui; o cuidador ou passeador recebe depois do serviço.',
  ko: '💳 결제는 앱에서만 이루어지며, 현금이나 다른 방법은 사용하지 않아요. 보호자가 여기서 선택하고 결제하면, 시터나 산책 도우미는 서비스가 끝난 뒤 받아요.',
  ja: '💳 お支払いはアプリ内で行います。現金やほかの方法は使いません。飼い主さんがここで選んで支払い、シッターや散歩代行の方にはサービス後に支払われます。',
  pl: '💳 Płatność odbywa się w aplikacji, nigdy gotówką ani w inny sposób. Właściciel wybiera i płaci tutaj, a opiekun lub spacerowicz otrzymuje pieniądze po usłudze.',
};

/** Une bulle pour deux lecteurs : une langue si c'est la même, sinon les deux, l'une sous l'autre. */
const bodyFor2412 = (a, b) => [...new Set([a, b])].map((l) => BODY[l] || BODY.en).filter((x, i, all) => all.indexOf(x) === i).join('\n\n');

module.exports = { paymentTalk2412, bodyFor2412, BODY };

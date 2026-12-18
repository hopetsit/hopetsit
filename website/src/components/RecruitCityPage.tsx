import { TrackedLink } from "@/components/TrackedLink";
import { CityBreadcrumb, CityLinks } from "@/components/CityLinks";
import ParisLocalPlaces, { parisEntry, parisFaq } from "@/components/ParisLocalPlaces";
import type { RecruitCity, RecruitLang } from "@/lib/recruit-cities";
import UsLocalGuide, { US_RECRUIT_META, usFaq } from "@/components/UsLocalGuide";
import NycRecruitDetails, { NYC_FAQ, NYC_H1, NYC_META, NycDemandNotice, NycSignupButtons } from "@/components/NycRecruit";
import RheinRecruitDetails, { isRheinCity, rheinFaq, rheinH1, rheinMeta, RheinDemandNotice, RheinSignupButtons } from "@/components/DeRheinRecruit";

// v547 — page « devenir pet sitter à <ville> » (composant serveur statique,
// indexable). Copie par langue, détail local injecté pour que chaque page
// soit unique aux yeux de Google.

type Copy = {
  kicker: (c: RecruitCity) => string;
  h1: (c: RecruitCity) => string;
  intro: (c: RecruitCity) => string;
  badges: string[];
  howTitle: string;
  steps: { t: string; p: string }[];
  faqTitle: string;
  faq: (c: RecruitCity) => { q: string; a: string }[];
  ctaTitle: (c: RecruitCity) => string;
  ctaText: (c: RecruitCity) => string;
  ctaBtn: string;
  localTitle: (c: RecruitCity) => string;
  inLanguage: string;
  /** Titre et description Google (sinon : titre générique + intro coupée à 155 caractères). */
  metaTitle?: (c: RecruitCity) => string;
  metaDescription?: (c: RecruitCity) => string;
};

const COPY: Record<RecruitLang, Copy> = {
  fr: {
    kicker: (c) => c.region,
    h1: (c) => `Devenir pet sitter à ${c.name} — soyez payé pour aimer les animaux`,
    intro: (c) =>
      `Étudiant, en télétravail, retraité ou simplement passionné ? À ${c.name}, des propriétaires de chiens et de chats cherchent quelqu'un de confiance pour les garder pendant les vacances ou les journées de travail. HoPetSit vous met en relation avec eux : vous fixez vos tarifs, vous choisissez vos services, vous êtes payé en sécurité.`,
    badges: ["💶 Vos tarifs, vos règles", "📅 Vous choisissez vos horaires", "✓ Badge vérifié", "🔒 Zéro impayé"],
    howTitle: "Comment ça marche",
    steps: [
      { t: "Créez votre profil gratuit", p: "Photo, présentation, services proposés (garde à domicile, visites, promenades) et VOS tarifs — c'est vous qui décidez." },
      { t: "Faites vérifier votre identité", p: "5 minutes dans l'app. Le badge ✓ rassure les propriétaires : les profils vérifiés reçoivent beaucoup plus de demandes." },
      { t: "Recevez des demandes et discutez", p: "Les propriétaires de votre quartier vous contactent par chat. Vous acceptez uniquement ce qui vous convient." },
      { t: "Soyez payé en toute sécurité", p: "Le paiement est bloqué dans l'app dès la réservation et versé sur votre compte bancaire une fois le service terminé." },
    ],
    faqTitle: "Questions fréquentes",
    faq: (c) => [
      { q: `Combien peut-on gagner comme pet sitter à ${c.name} ?`, a: `Vous fixez vous-même vos tarifs à ${c.name}, et vous gardez 100 % de votre prix : les frais de service sont payés par le propriétaire. Ce que vous gagnez dépend des gardes que vous acceptez.` },
      { q: "Faut-il un diplôme ou un statut particulier ?", a: "Aucun diplôme n'est requis pour commencer sur HoPetSit — il faut aimer les animaux, être fiable et avoir 18 ans ou plus. Pour une activité régulière, le statut d'auto-entrepreneur se crée gratuitement en ligne." },
      { q: "L'inscription coûte-t-elle quelque chose ?", a: "Non, l'inscription et le profil sont gratuits. La vérification d'identité (badge ✓, fortement recommandée) est à part : son prix éventuel s'affiche dans votre monnaie avant de commencer." },
      { q: "Comment le suivi GPS protège-t-il aussi le sitter ?", a: "Pendant une promenade, le suivi PawFollow prouve que le service a bien été rendu, du départ au retour. Transparence pour le propriétaire, protection pour vous." },
    ],
    ctaTitle: (c) => `Les premiers inscrits à ${c.name} prennent les meilleurs clients`,
    ctaText: (c) => `HoPetSit se lance à ${c.name} : peu de concurrence entre sitters, des propriétaires qui arrivent chaque semaine. C'est le meilleur moment pour créer votre profil.`,
    ctaBtn: "Créer mon profil gratuit",
    localTitle: (c) => `Garder des animaux à ${c.name}`,
    inLanguage: "fr",
    // 04/10 (GUS) — « devenir pet sitter rennes » : 4e place, 14 affichages, 0 clic ; la
    // description était l'intro coupée à 155 caractères, au milieu d'une phrase.
    metaTitle: (c) => `Devenir pet sitter à ${c.name} : inscription gratuite`,
    metaDescription: (c) =>
      `Gardez chiens et chats à ${c.name} : garde à domicile, visites, promenades. Vous fixez vos tarifs. Profil gratuit, paiement par l’app.`,
  },
  en: {
    kicker: (c) => c.region,
    h1: (c) => `Become a pet sitter in ${c.name} — get paid to love animals`,
    intro: (c) =>
      `Student, remote worker, retiree or simply an animal lover? In ${c.name}, dog and cat owners are looking for someone they can trust while they work or travel. HoPetSit connects you with them: you set your rates, you choose your services, you get paid securely.`,
    badges: ["💵 Your rates, your rules", "📅 You choose your hours", "✓ Verified badge", "🔒 Guaranteed payment"],
    howTitle: "How it works",
    steps: [
      { t: "Create your free profile", p: "Photo, bio, services (home sitting, drop-in visits, walks) and YOUR rates — you decide." },
      { t: "Get your identity verified", p: "5 minutes in the app. The ✓ badge reassures owners: verified profiles receive far more requests." },
      { t: "Receive requests and chat", p: "Owners in your neighborhood contact you by chat. You only accept what suits you." },
      { t: "Get paid securely", p: "Payment is held in the app at booking and released to your bank account once the service is done. No unpaid jobs." },
    ],
    faqTitle: "Frequently asked questions",
    faq: (c) => [
      { q: `How much can a pet sitter earn in ${c.name}?`, a: `In ${c.name} you set your own rates and keep 100% of your price: the service fee is paid by the owner. What you earn depends on the bookings you accept.` },
      { q: "Do I need a license or certification?", a: "No certification is required to start on HoPetSit — you need to love animals, be reliable and be 18 or older." },
      { q: "Does it cost anything to sign up?", a: "No. Signing up and creating your profile is free. Identity verification (the ✓ badge, strongly recommended) is separate: any price is shown in your currency before you start." },
      { q: "How does GPS tracking protect the sitter too?", a: "During a walk, PawFollow tracking proves the service was delivered from start to finish. Transparency for the owner, protection for you." },
    ],
    ctaTitle: (c) => `Early sitters in ${c.name} get the best clients`,
    ctaText: (c) => `HoPetSit is launching in ${c.name}: little competition between sitters, new owners every week. This is the best time to create your profile.`,
    ctaBtn: "Create my free profile",
    localTitle: (c) => `Pet sitting in ${c.name}`,
    inLanguage: "en",
    // 04/10 (GUS) — /become-a-pet-sitter/new-york, seattle, philadelphia : 15e-24e place, presque
    // 0 clic ; description = intro coupée au milieu d'une phrase.
    metaTitle: (c) => `Become a Pet Sitter in ${c.name}: Free Sign-Up`,
    metaDescription: (c) =>
      `Dog sitting, cat visits and dog walking in ${c.name}. Set your own rates and your own hours, get paid through the app. Free profile.`,
  },
  pl: {
    kicker: (c) => c.region,
    h1: (c) => `Zostań opiekunem zwierząt w mieście ${c.name} — zarabiaj, robiąc to, co kochasz`,
    intro: (c) =>
      `Studiujesz, pracujesz zdalnie, jesteś na emeryturze albo po prostu kochasz zwierzęta? W mieście ${c.name} właściciele psów i kotów szukają zaufanej osoby na czas pracy lub wyjazdu. HoPetSit łączy Cię z nimi: sam ustalasz stawki, wybierasz usługi i otrzymujesz bezpieczną zapłatę.`,
    badges: ["💰 Twoje stawki, Twoje zasady", "📅 Sam wybierasz godziny", "✓ Zweryfikowany profil", "🔒 Gwarancja zapłaty"],
    howTitle: "Jak to działa",
    steps: [
      { t: "Załóż darmowy profil", p: "Zdjęcie, opis, usługi (opieka w domu, wizyty, spacery) i TWOJE stawki — Ty decydujesz." },
      { t: "Zweryfikuj tożsamość", p: "5 minut w aplikacji. Odznaka ✓ uspokaja właścicieli: zweryfikowane profile dostają znacznie więcej zapytań." },
      { t: "Odbieraj zapytania i rozmawiaj", p: "Właściciele z Twojej okolicy piszą do Ciebie na czacie. Przyjmujesz tylko to, co Ci odpowiada." },
      { t: "Otrzymuj bezpieczną zapłatę", p: "Płatność jest blokowana w aplikacji przy rezerwacji i trafia na Twoje konto po wykonaniu usługi. Zero niezapłaconych zleceń." },
    ],
    faqTitle: "Najczęstsze pytania",
    faq: (c) => [
      { q: `Ile można zarobić jako opiekun zwierząt w mieście ${c.name}?`, a: `W mieście ${c.name} sam ustalasz stawki i zatrzymujesz 100% swojej ceny: opłatę serwisową płaci właściciel. Zarobek zależy od przyjętych rezerwacji.` },
      { q: "Czy potrzebuję uprawnień lub kursu?", a: "Nie. Aby zacząć na HoPetSit, wystarczy kochać zwierzęta, być odpowiedzialnym i mieć ukończone 18 lat." },
      { q: "Czy rejestracja coś kosztuje?", a: "Nie. Rejestracja i profil są darmowe. Weryfikacja tożsamości (odznaka ✓, mocno zalecana) jest osobna: ewentualna cena pojawia się w Twojej walucie, zanim zaczniesz." },
      { q: "Jak śledzenie GPS chroni także opiekuna?", a: "Podczas spaceru śledzenie PawFollow udowadnia, że usługa została wykonana od początku do końca. Przejrzystość dla właściciela, ochrona dla Ciebie." },
    ],
    ctaTitle: (c) => `Pierwsi opiekunowie w mieście ${c.name} zdobywają najlepszych klientów`,
    ctaText: (c) => `HoPetSit startuje w mieście ${c.name}: mała konkurencja między opiekunami, nowi właściciele co tydzień. To najlepszy moment, aby założyć profil.`,
    ctaBtn: "Załóż darmowy profil",
    localTitle: (c) => `Opieka nad zwierzętami — ${c.name}`,
    inLanguage: "pl",
  },
  ko: {
    kicker: (c) => c.region,
    h1: (c) => `${c.name} 펫시터 되기 — 동물을 사랑하며 수입을 얻으세요`,
    intro: (c) =>
      `학생, 재택근무자, 은퇴자, 혹은 그저 동물을 사랑하는 분이신가요? ${c.name}의 반려견·반려묘 보호자들은 출근이나 여행 중 믿고 맡길 사람을 찾고 있습니다. HoPetSit이 여러분을 연결합니다. 요금은 직접 정하고, 서비스는 골라서, 안전하게 정산받으세요.`,
    badges: ["💴 내가 정하는 요금", "📅 내가 정하는 시간", "✓ 인증 배지", "🔒 정산 보장"],
    howTitle: "이용 방법",
    steps: [
      { t: "무료 프로필 만들기", p: "사진, 소개, 서비스(방문 돌봄, 짧은 방문, 산책)와 나만의 요금 — 모든 것은 직접 정합니다." },
      { t: "신원 인증하기", p: "앱에서 5분이면 됩니다. ✓ 배지는 보호자를 안심시키고, 인증된 프로필은 훨씬 더 많은 요청을 받습니다." },
      { t: "요청 받고 대화하기", p: "동네 보호자들이 채팅으로 연락합니다. 마음에 드는 요청만 수락하세요." },
      { t: "안전하게 정산받기", p: "예약 시 결제금이 앱에 보관되고, 서비스 완료 후 계좌로 입금됩니다. 미수금 걱정이 없습니다." },
    ],
    faqTitle: "자주 묻는 질문",
    faq: (c) => [
      { q: `${c.name}에서 펫시터는 얼마나 벌 수 있나요?`, a: `${c.name}에서는 요금을 직접 정하고, 정한 금액의 100%를 받습니다. 서비스 수수료는 보호자가 부담합니다. 수입은 수락한 예약에 따라 달라집니다.` },
      { q: "자격증이 필요한가요?", a: "아니요. HoPetSit을 시작하는 데 자격증은 필요 없습니다. 동물을 사랑하고, 책임감 있고, 만 18세 이상이면 됩니다." },
      { q: "가입 비용이 있나요?", a: "없습니다. 가입과 프로필 작성은 무료입니다. 신원 인증(✓ 배지, 강력 추천)은 별도이며, 비용이 있는 경우 시작하기 전에 현지 통화로 표시됩니다." },
      { q: "GPS 추적이 펫시터도 보호하나요?", a: "산책 중 PawFollow 추적은 출발부터 귀가까지 서비스가 제대로 이루어졌음을 증명합니다. 보호자에게는 투명성, 여러분에게는 보호막입니다." },
    ],
    ctaTitle: (c) => `${c.name}의 첫 펫시터가 가장 좋은 고객을 만납니다`,
    ctaText: (c) => `HoPetSit이 ${c.name}에서 시작합니다. 펫시터 간 경쟁은 적고, 새 보호자는 매주 늘어납니다. 지금이 프로필을 만들 최고의 시기입니다.`,
    ctaBtn: "무료 프로필 만들기",
    localTitle: (c) => `${c.name}에서 반려동물 돌보기`,
    inLanguage: "ko",
  },
  // v560 — moteur de croissance : 5 langues de plus (es/de/it/pt/ja).
  es: {
    kicker: (c) => c.region,
    h1: (c) => `Ser cuidador de mascotas en ${c.name} — cobra por amar a los animales`,
    intro: (c) =>
      `¿Estudiante, teletrabajador, jubilado o simplemente amante de los animales? En ${c.name}, dueños de perros y gatos buscan a alguien de confianza para cuidarlos mientras trabajan o viajan. HoPetSit te pone en contacto con ellos: tú fijas tus tarifas, eliges tus servicios y cobras de forma segura.`,
    badges: ["💶 Tus tarifas, tus reglas", "📅 Tú eliges tus horarios", "✓ Insignia verificada", "🔒 Cero impagos"],
    howTitle: "Cómo funciona",
    steps: [
      { t: "Crea tu perfil gratis", p: "Foto, presentación, servicios (cuidado a domicilio, visitas, paseos) y TUS tarifas: tú decides." },
      { t: "Verifica tu identidad", p: "5 minutos en la app. La insignia ✓ tranquiliza a los dueños: los perfiles verificados reciben muchas más solicitudes." },
      { t: "Recibe solicitudes y chatea", p: "Los dueños de tu barrio te contactan por chat. Solo aceptas lo que te conviene." },
      { t: "Cobra con total seguridad", p: "El pago queda bloqueado en la app desde la reserva y se transfiere a tu cuenta al terminar el servicio." },
    ],
    faqTitle: "Preguntas frecuentes",
    faq: (c) => [
      { q: `¿Cuánto se puede ganar como cuidador de mascotas en ${c.name}?`, a: `En ${c.name} fijas tus propias tarifas y te quedas con el 100 % de tu precio: la comisión de servicio la paga el dueño. Lo que ganes depende de las reservas que aceptes.` },
      { q: "¿Hace falta un título o un estatus especial?", a: "No se requiere ningún título para empezar en HoPetSit: hay que querer a los animales, ser de fiar y tener 18 años o más. Para una actividad regular, infórmate sobre el alta como autónomo." },
      { q: "¿Cuesta algo registrarse?", a: "No, el registro y el perfil son gratuitos. La verificación de identidad (insignia ✓, muy recomendable) va aparte: si tiene un precio, se muestra en tu moneda antes de empezar." },
      { q: "¿Cómo protege también al cuidador el seguimiento GPS?", a: "Durante un paseo, el seguimiento PawFollow demuestra que el servicio se ha realizado, de la salida a la vuelta. Transparencia para el dueño, protección para ti." },
    ],
    ctaTitle: (c) => `Los primeros inscritos en ${c.name} se quedan con los mejores clientes`,
    ctaText: (c) => `HoPetSit acaba de llegar a ${c.name}: poca competencia entre cuidadores y dueños nuevos cada semana. Es el mejor momento para crear tu perfil.`,
    ctaBtn: "Crear mi perfil gratis",
    localTitle: (c) => `Cuidar mascotas en ${c.name}`,
    inLanguage: "es",
  },
  de: {
    kicker: (c) => c.region,
    h1: (c) => `Tiersitter werden in ${c.name} — bezahlt werden, weil du Tiere liebst`,
    intro: (c) =>
      `Student, im Homeoffice, im Ruhestand oder einfach tierlieb? In ${c.name} suchen Hunde- und Katzenhalter jemanden, dem sie ihr Tier während der Arbeit oder im Urlaub anvertrauen können. HoPetSit bringt euch zusammen: du legst deine Preise fest, wählst deine Leistungen und wirst sicher bezahlt.`,
    badges: ["💶 Deine Preise, deine Regeln", "📅 Du wählst deine Zeiten", "✓ Verifiziert-Abzeichen", "🔒 Kein Zahlungsausfall"],
    howTitle: "So funktioniert es",
    steps: [
      { t: "Kostenloses Profil anlegen", p: "Foto, Vorstellung, Leistungen (Betreuung zu Hause, Besuche, Spaziergänge) und DEINE Preise — du entscheidest." },
      { t: "Identität verifizieren lassen", p: "5 Minuten in der App. Das ✓-Abzeichen beruhigt Halter: verifizierte Profile bekommen deutlich mehr Anfragen." },
      { t: "Anfragen erhalten und chatten", p: "Halter aus deinem Viertel schreiben dir per Chat. Du nimmst nur an, was dir passt." },
      { t: "Sicher bezahlt werden", p: "Der Halter bezahlt bei der Buchung in der App. Das Geld wird in deinem Wallet freigegeben, sobald er den Service bestätigt (oder 48 Stunden nach dem Ende), und du überweist es auf dein Bankkonto." },
    ],
    faqTitle: "Häufige Fragen",
    faq: (c) => [
      { q: `Wie viel kann man als Tiersitter in ${c.name} verdienen?`, a: `In ${c.name} legst du deine Preise selbst fest, und du behältst 100 % davon: die Servicegebühr zahlt der Halter. Was du verdienst, hängt von den Buchungen ab, die du annimmst.` },
      { q: "Brauche ich eine Ausbildung oder einen besonderen Status?", a: "Für den Start auf HoPetSit ist keine Ausbildung nötig — du musst Tiere mögen, zuverlässig und mindestens 18 sein. Für eine regelmäßige Tätigkeit informiere dich über die Anmeldung als Kleingewerbe." },
      { q: "Kostet die Anmeldung etwas?", a: "Nein, Anmeldung und Profil sind kostenlos. Die Identitätsprüfung (✓-Abzeichen, sehr empfohlen) ist davon getrennt: Ein möglicher Preis wird dir vor dem Start in deiner Währung angezeigt." },
      { q: "Wie schützt das GPS-Tracking auch den Sitter?", a: "Beim Spaziergang belegt das PawFollow-Tracking, dass der Service erbracht wurde — vom Start bis zur Rückkehr. Transparenz für den Halter, Schutz für dich." },
    ],
    ctaTitle: (c) => `Die ersten Sitter in ${c.name} bekommen die besten Kunden`,
    ctaText: (c) => `HoPetSit startet gerade in ${c.name}: wenig Konkurrenz unter Sittern, jede Woche neue Halter. Der beste Moment für dein Profil.`,
    ctaBtn: "Mein kostenloses Profil anlegen",
    localTitle: (c) => `Tiere betreuen in ${c.name}`,
    inLanguage: "de",
  },
  it: {
    kicker: (c) => c.region,
    h1: (c) => `Diventare pet sitter a ${c.name} — farsi pagare per amare gli animali`,
    intro: (c) =>
      `Studente, in smart working, in pensione o semplicemente appassionato? A ${c.name}, i proprietari di cani e gatti cercano una persona di fiducia a cui affidarli durante il lavoro o le vacanze. HoPetSit vi mette in contatto: fissi le tue tariffe, scegli i tuoi servizi e vieni pagato in sicurezza.`,
    badges: ["💶 Le tue tariffe, le tue regole", "📅 Scegli tu gli orari", "✓ Badge verificato", "🔒 Zero insoluti"],
    howTitle: "Come funziona",
    steps: [
      { t: "Crea il tuo profilo gratuito", p: "Foto, presentazione, servizi (custodia a domicilio, visite, passeggiate) e LE TUE tariffe: decidi tu." },
      { t: "Verifica la tua identità", p: "5 minuti nell'app. Il badge ✓ rassicura i proprietari: i profili verificati ricevono molte più richieste." },
      { t: "Ricevi richieste e chatta", p: "I proprietari del tuo quartiere ti contattano in chat. Accetti solo ciò che ti va." },
      { t: "Vieni pagato in sicurezza", p: "Il pagamento è bloccato nell'app dalla prenotazione e versato sul tuo conto a servizio concluso." },
    ],
    faqTitle: "Domande frequenti",
    faq: (c) => [
      { q: `Quanto si guadagna come pet sitter a ${c.name}?`, a: `A ${c.name} decidi tu le tariffe e tieni il 100% del tuo prezzo: la commissione di servizio la paga il proprietario. Il guadagno dipende dalle prenotazioni che accetti.` },
      { q: "Serve un diploma o una posizione particolare?", a: "Nessun diploma è richiesto per iniziare su HoPetSit: basta amare gli animali, essere affidabili e avere almeno 18 anni. Per un'attività regolare, informati sull'apertura di una partita IVA." },
      { q: "L'iscrizione costa qualcosa?", a: "No, iscrizione e profilo sono gratuiti. La verifica dell'identità (badge ✓, fortemente consigliata) è a parte: l'eventuale prezzo appare nella tua valuta prima di iniziare." },
      { q: "In che modo il monitoraggio GPS protegge anche il sitter?", a: "Durante una passeggiata, il monitoraggio PawFollow prova che il servizio è stato reso, dalla partenza al rientro. Trasparenza per il proprietario, protezione per te." },
    ],
    ctaTitle: (c) => `I primi iscritti a ${c.name} si prendono i clienti migliori`,
    ctaText: (c) => `HoPetSit arriva ora a ${c.name}: poca concorrenza tra sitter, nuovi proprietari ogni settimana. È il momento migliore per creare il tuo profilo.`,
    ctaBtn: "Crea il mio profilo gratuito",
    localTitle: (c) => `Custodire animali a ${c.name}`,
    inLanguage: "it",
  },
  pt: {
    kicker: (c) => c.region,
    h1: (c) => `Ser pet sitter em ${c.name} — ser pago por adorar animais`,
    intro: (c) =>
      `Estudante, em teletrabalho, reformado ou simplesmente apaixonado por animais? Em ${c.name}, donos de cães e gatos procuram alguém de confiança para cuidar deles durante o trabalho ou as férias. A HoPetSit põe-te em contacto com eles: tu defines os teus preços, escolhes os teus serviços e recebes em segurança.`,
    badges: ["💶 Os teus preços, as tuas regras", "📅 Escolhes os teus horários", "✓ Selo verificado", "🔒 Zero calotes"],
    howTitle: "Como funciona",
    steps: [
      { t: "Cria o teu perfil gratuito", p: "Foto, apresentação, serviços (cuidado ao domicílio, visitas, passeios) e OS TEUS preços: és tu que decides." },
      { t: "Verifica a tua identidade", p: "5 minutos na app. O selo ✓ tranquiliza os donos: os perfis verificados recebem muito mais pedidos." },
      { t: "Recebe pedidos e conversa", p: "Os donos do teu bairro contactam-te por chat. Aceitas apenas o que te convém." },
      { t: "Recebe em total segurança", p: "O pagamento fica bloqueado na app desde a reserva e é transferido para a tua conta no fim do serviço." },
    ],
    faqTitle: "Perguntas frequentes",
    faq: (c) => [
      { q: `Quanto se pode ganhar como pet sitter em ${c.name}?`, a: `Em ${c.name} defines os teus preços e ficas com 100 % do teu preço: a taxa de serviço é paga pelo dono. O que ganhas depende das reservas que aceitas.` },
      { q: "É preciso um diploma ou um estatuto especial?", a: "Não é preciso nenhum diploma para começar na HoPetSit: basta gostar de animais, ser de confiança e ter 18 anos ou mais. Para uma atividade regular, informa-te sobre a abertura de atividade." },
      { q: "A inscrição custa alguma coisa?", a: "Não, a inscrição e o perfil são gratuitos. A verificação de identidade (selo ✓, muito recomendada) é à parte: se tiver um preço, aparece na tua moeda antes de começares." },
      { q: "Como é que o rastreio GPS também protege o cuidador?", a: "Durante um passeio, o seguimento PawFollow prova que o serviço foi prestado, da partida ao regresso. Transparência para o dono, proteção para ti." },
    ],
    ctaTitle: (c) => `Os primeiros inscritos em ${c.name} ficam com os melhores clientes`,
    ctaText: (c) => `A HoPetSit está a chegar a ${c.name}: pouca concorrência entre cuidadores, novos donos todas as semanas. É a melhor altura para criares o teu perfil.`,
    ctaBtn: "Criar o meu perfil gratuito",
    localTitle: (c) => `Cuidar de animais em ${c.name}`,
    inLanguage: "pt",
  },
  ja: {
    kicker: (c) => c.region,
    h1: (c) => `${c.name}でペットシッターになる — 動物が好きなことでお金を得る`,
    intro: (c) =>
      `学生、在宅ワーカー、リタイア後の方、あるいは単に動物好きの方へ。${c.name}では、仕事や旅行の間に犬や猫を安心して任せられる人を、飼い主さんが探しています。HoPetSitがあなたと飼い主さんをつなぎます。料金は自分で決め、サービスを選び、安全に報酬を受け取れます。`,
    badges: ["💴 料金はあなたが決める", "📅 時間もあなたが決める", "✓ 認証バッジ", "🔒 未払いゼロ"],
    howTitle: "仕組み",
    steps: [
      { t: "無料でプロフィールを作成", p: "写真、自己紹介、提供サービス（在宅でのお世話、訪問、散歩）と、あなたの料金。すべてあなたが決めます。" },
      { t: "本人確認を受ける", p: "アプリで5分。✓バッジは飼い主さんを安心させ、認証済みプロフィールははるかに多くの依頼を受けます。" },
      { t: "依頼を受けてチャット", p: "近所の飼い主さんがチャットで連絡してきます。引き受けるのは、あなたに合う依頼だけ。" },
      { t: "安全に報酬を受け取る", p: "予約時にお支払いがアプリ内で保管され、サービス完了後にあなたの口座へ振り込まれます。" },
    ],
    faqTitle: "よくある質問",
    faq: (c) => [
      { q: `${c.name}でペットシッターはどのくらい稼げますか？`, a: `${c.name}では料金を自分で決め、その100%を受け取れます。サービス手数料は飼い主が負担します。収入は引き受けた予約によって変わります。` },
      { q: "資格や特別な手続きは必要ですか？", a: "HoPetSitを始めるのに資格は不要です。動物が好きで、責任感があり、18歳以上であれば大丈夫。継続的に行う場合は、開業届などについて調べてみてください。" },
      { q: "登録に費用はかかりますか？", a: "いいえ、登録もプロフィール作成も無料です。本人確認（✓バッジ、強くおすすめ）は別で、料金がある場合は開始前にお使いの通貨で表示されます。" },
      { q: "GPS追跡はシッターも守ってくれますか？", a: "散歩中のPawFollow追跡は、出発から帰宅までサービスが確かに行われたことを証明します。飼い主さんには透明性を、あなたには安心を。" },
    ],
    ctaTitle: (c) => `${c.name}の最初のシッターが、いちばん良いお客様と出会えます`,
    ctaText: (c) => `HoPetSitは${c.name}で始まったばかり。シッター同士の競争は少なく、毎週新しい飼い主さんが登録しています。プロフィールを作るなら今です。`,
    ctaBtn: "無料でプロフィールを作る",
    localTitle: (c) => `${c.name}でペットのお世話をする`,
    inLanguage: "ja",
  },
};

export function recruitMetadata(c: RecruitCity, canonical: string) {
  const copy = COPY[c.lang];
  let title = copy.metaTitle ? copy.metaTitle(c)
    : c.lang === "fr" ? `Devenir pet sitter à ${c.name}`
    : c.lang === "en" ? `Become a pet sitter in ${c.name}`
    : c.lang === "pl" ? `Zostań opiekunem zwierząt — ${c.name}`
    : c.lang === "es" ? `Ser cuidador de mascotas en ${c.name}`
    : c.lang === "de" ? `Tiersitter werden in ${c.name}`
    : c.lang === "it" ? `Diventare pet sitter a ${c.name}`
    : c.lang === "pt" ? `Ser pet sitter em ${c.name}`
    : c.lang === "ja" ? `${c.name}でペットシッターになる`
    : `${c.name} 펫시터 되기`;
  let description = copy.metaDescription ? copy.metaDescription(c) : copy.intro(c).slice(0, 155);
  // 05/10 (GUS) — New York : page de recrutement prioritaire (demande ouverte à Queens).
  if (c.lang === "en" && c.slug === "new-york") { title = NYC_META.title; description = NYC_META.description; }
  // 12/12/2026 (GUS) — Seattle et Dallas (pub gardiens) : titre sur « pet sitting / dog walking jobs ».
  if (c.lang === "en" && US_RECRUIT_META[c.slug]) { title = US_RECRUIT_META[c.slug].title; description = US_RECRUIT_META[c.slug].description; }
  // 06/10 (GUS) — Düsseldorf, Köln, Essen : recrutement (demande ouverte à Düsseldorf pour les fêtes).
  if (isRheinCity(c)) { const m = rheinMeta(c); title = m.title; description = m.description; }
  return {
    title,
    description,
    alternates: { canonical },
    // v577 — voir OwnerCityPage : un `openGraph` de page remplace celui du
    // layout, l'og:image doit donc etre repete ici (1200x630 reels).
    openGraph: { title, description, url: canonical, type: "website" as const, siteName: "HoPetSit", images: [{ url: "https://www.hopetsit.com/og-image.png", width: 1200, height: 630, alt: "HoPetSit" }] },
  };
}

export default function RecruitCityPage({ city }: { city: RecruitCity }) {
  const copy = COPY[city.lang];
  const paris = city.lang === "fr" && !!parisEntry(city.slug);
  // 05/10 (GUS) — New York : premier écran « gagner » + 2 boutons d'inscription
  // (gardien / promeneur, ville pré-remplie), quartiers, tarifs, FAQ dédiée.
  const nyc = city.lang === "en" && city.slug === "new-york";
  // 06/10 (GUS) — Düsseldorf, Köln, Essen : même méthode que New York, en allemand.
  const rhein = isRheinCity(city);
  const faq = paris ? parisFaq(city.slug, "recruit")
    : rhein ? [...rheinFaq(city), ...copy.faq(city).slice(1)]
    : nyc ? [...NYC_FAQ, ...copy.faq(city).slice(1), ...usFaq(city.slug, city.lang, "recruit")]
    : [...copy.faq(city), ...usFaq(city.slug, city.lang, "recruit")];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      // v577 — `primaryImageOfPage` : l'image que Google retient en priorite
      // pour la vignette du resultat de recherche (condition 4 de la vignette).
      {
        "@type": "WebPage",
        name: copy.h1(city),
        inLanguage: copy.inLanguage,
        primaryImageOfPage: { "@type": "ImageObject", url: "https://www.hopetsit.com/og-image.png", width: 1200, height: 630 },
      },
      ...(faq.length ? [{
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }] : []),
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* 29/09 (SAM, demande de Daniel) — même premier écran que les pages
          propriétaires (fil d'Ariane, titre, ligne verte, 4 preuves, UN bouton),
          adapté à la cible gardien : ce qu'on gagne, pas ce qu'on paie. */}
      <CityBreadcrumb city={city} mode="recruit" />
      <header className="hps-head hps-head--ville hps-head--sitter">
        {!paris && <p>{copy.kicker(city)}</p>}
        <h1>{paris ? `Devenir pet sitter, ${city.name}` : nyc ? NYC_H1 : rhein ? rheinH1(city) : copy.h1(city)}</h1>
      </header>
      <p className="mt-4 flex items-start gap-2 text-sm font-semibold text-sitter-dark">
        <span aria-hidden className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[#078A3C]" />
        {GAINS[city.lang](city)}
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        {copy.badges.map((b) => (
          <li key={b} className="rounded-2xl bg-bg-soft px-2 py-3 text-center text-[11px] font-semibold leading-tight text-ink md:text-xs">{b}</li>
        ))}
      </ul>
      {nyc && <NycDemandNotice />}
      {rhein && <RheinDemandNotice />}
      {nyc ? <NycSignupButtons place="top" /> : rhein ? <RheinSignupButtons city={city} place="top" /> : (
      <TrackedLink href="/download" label="recruit_cta" className="mt-5 block w-full rounded-full bg-sitter px-6 py-3.5 text-center text-base font-bold text-white transition hover:bg-sitter-dark md:mx-auto md:w-auto md:min-w-[18rem]">{copy.ctaBtn}</TrackedLink>
      )}
      <p className="mt-2.5 text-center text-xs text-ink-soft">{FREE[city.lang]}</p>
      {!paris && <p className="mt-8 text-base leading-relaxed text-ink-muted md:text-lg">{copy.intro(city)}</p>}

      <div className="mt-10 rounded-2xl border border-[#CBDCFF] bg-[#EDF3FF] p-6">
        <h2 className="font-display text-xl font-extrabold text-ink">{copy.localTitle(city)}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{city.local}</p>
      </div>

      {/* 01/10 (SAM) — guide local réel (New York, San Francisco, Dallas). */}
      <UsLocalGuide slug={city.slug} lang={city.lang} name={city.name} mode="recruit" />

      {nyc && <NycRecruitDetails />}
      {rhein && <RheinRecruitDetails city={city} />}

      {paris && <ParisLocalPlaces slug={city.slug} mode="recruit" />}

      {!paris && (<>
      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">{copy.howTitle}</h2>
      <ol className="mt-6 space-y-4">
        {copy.steps.map((s, i) => (
          <li key={s.t} className="flex gap-5 rounded-3xl bg-white p-6 shadow-card">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sitter-light text-lg font-extrabold text-sitter-dark">{i + 1}</div>
            <div>
              <h3 className="text-base font-bold text-ink">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{s.p}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">{copy.faqTitle}</h2>
      <div className="mt-6 space-y-4">
        {faq.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>
      </>)}

      <div className="mt-14 rounded-3xl bg-sitter-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">{paris ? `${city.name} avec HoPetSit` : copy.ctaTitle(city)}</h2>
        {!paris && <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{copy.ctaText(city)}</p>}
        {nyc ? <NycSignupButtons place="bottom" /> : rhein ? <RheinSignupButtons city={city} place="bottom" /> : (
        <TrackedLink href="/download" label="recruit_cta" className="mt-5 inline-block rounded-full bg-sitter px-7 py-3 text-sm font-bold text-white">{paris ? "Télécharger" : copy.ctaBtn}</TrackedLink>
        )}
        {rhein && <p className="mt-3 text-xs text-ink-soft">Lieber direkt in der App? <TrackedLink href="/download" label={`recruit_${city.slug}_download`} className="underline">HoPetSit herunterladen</TrackedLink></p>}
        {nyc && <p className="mt-3 text-xs text-ink-soft">Prefer the app? <TrackedLink href="/download" label="recruit_nyc_download" className="underline">Download HoPetSit</TrackedLink></p>}
      </div>

      {/* 29/09 (SAM) — maillage : voisins, Paris, petite couronne (ou villes
          voisines aux États-Unis), le hub et la page propriétaire jumelle. */}
      <CityLinks city={city} mode="recruit" />
    </div>
  );
}

// 29/09 (SAM) — la ligne verte des pages gardiens : ce qu'on gagne dans la
// ville — 31/10 (GUS) : plus de fourchette sans source, on dit seulement « vous fixez vos tarifs, 100 % pour vous ».
const GAINS: Record<RecruitLang, (c: RecruitCity) => string> = {
  fr: (_c) => `Vous fixez vos tarifs · vous gardez 100 % de votre prix`,
  en: (_c) => `You set your rates · you keep 100% of your price`,
  es: (_c) => `Tú fijas tus tarifas · te quedas con el 100 % de tu precio`,
  de: (_c) => `Du legst deine Preise fest · du behältst 100 % davon`,
  it: (_c) => `Decidi tu le tariffe · tieni il 100% del tuo prezzo`,
  pt: (_c) => `Tu defines os teus preços · ficas com 100 % do teu preço`,
  pl: (_c) => `Sam ustalasz stawki · zatrzymujesz 100% ceny`,
  ko: (_c) => `요금은 직접 정해요 · 정한 금액의 100%를 받아요`,
  ja: (_c) => `料金は自分で決められます・その100%を受け取れます`,
};
const FREE: Record<RecruitLang, string> = {
  fr: "Inscription gratuite · profil en 5 minutes",
  en: "Free to join · profile in 5 minutes",
  es: "Registro gratis · perfil en 5 minutos",
  de: "Kostenlos · Profil in 5 Minuten",
  it: "Iscrizione gratuita · profilo in 5 minuti",
  pt: "Inscrição grátis · perfil em 5 minutos",
  pl: "Rejestracja bezpłatna · profil w 5 minut",
  ko: "가입 무료 · 5분이면 프로필 완성",
  ja: "登録無料・5分でプロフィール作成",
};

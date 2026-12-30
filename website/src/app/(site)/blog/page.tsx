import type { Metadata } from "next";
import Image from "next/image";
import { Mascotte } from "@/components/Logo";
import { PageHero } from "@/components/PageHero";
import Link from "@/components/SiteLink";
// 1011 (ZOE) — titre et chapeau en 9 langues (la page reste un composant serveur).
import Tx1011 from "@/components/Tx1011";

// v531 — SEO : index du blog (pages 100% statiques côté serveur pour que
// Google indexe le texte — contrairement aux pages app qui sont client-side).
export const metadata: Metadata = {
  // v577 — `absolute` : sans lui le layout ajoute « · HoPetSit » a un titre
  // qui contient deja la marque, et Google coupe la fin du titre pour rien.
  title: { absolute: "Le blog HoPetSit — conseils garde & promenade d'animaux" },
  description:
    "Tarifs des pet sitters, conseils pour faire garder votre chien ou chat, promenades : les guides pratiques de l'équipe HoPetSit.",
  alternates: { canonical: "https://www.hopetsit.com/blog" },
};

const POSTS = [
  // 2026-W53 (Bob, décision hebdo) — Nouvel An dans 4 jours, marché Dallas (priorité égale à
  // Paris) : aucun guide EN sur l'angoisse des feux d'artifice n'existait (seul NYC l'évoquait
  // en une phrase). Tarifs repris de how-much-does-a-pet-sitter-cost-in-dallas, rien d'inventé.
  {
    slug: "dog-fireworks-anxiety-new-years-eve-dallas",
    lang: "🇺🇸",
    title: "Dog Anxiety on New Year's Eve in Dallas: Fireworks, Noise and What Helps",
    excerpt:
      "Fireworks spook most dogs on New Year's Eve in Dallas-Fort Worth. What actually calms them, whether to leave your dog home alone, and when a pet sitter helps.",
  },
  // 2026-W52 (marketing hebdo, dimanche) — semaine paire = propriétaires : vétérinaire de garde
  // pendant les fêtes à Paris + San Francisco (rotation USA du 29/11/2026, semaine 52 mod 8 = 4).
  {
    slug: "veterinaire-de-garde-paris-fetes",
    lang: "🇫🇷",
    title: "Vétérinaire de garde à Paris pendant les fêtes : qui appeler en urgence",
    excerpt:
      "Entre Noël et le jour de l'An, de nombreux cabinets parisiens ferment ou réduisent leurs horaires. Comment trouver un vétérinaire de garde, préparer son animal et ce qu'il faut laisser à son pet sitter.",
  },
  {
    slug: "finding-a-pet-sitter-in-san-francisco",
    lang: "🇺🇸",
    title: "Finding a Pet Sitter in San Francisco: A Guide for Owners",
    excerpt:
      "In-home sitting vs drop-in visits vs boarding, the hills and the fog, questions to ask at a meet-and-greet, and how secure in-app payment works in San Francisco.",
  },
  // 2026-W52 (Bob, décision hebdo) — comparatif pension canine vs pet sitter à domicile, Paris
  // (consigne permanente de Daniel « comparatifs pet sitter vs pension Paris/Dallas », jamais fait).
  {
    slug: "pension-canine-ou-pet-sitter-paris",
    lang: "🇫🇷",
    title: "Pension canine ou pet sitter à domicile à Paris : comment choisir ?",
    excerpt:
      "Chenil, pension ou pet sitter à domicile : ce qui change vraiment pour votre chien, un tableau comparatif honnête et comment décider selon son caractère.",
  },
  // 2026-W51 (marketing hebdo, dimanche) — semaine impaire = recrutement : Paris 19e + Los Angeles
  // (rotation USA du 29/11/2026, ordre Dallas/Seattle/New York/Los Angeles/San Francisco/Seattle/
  // Canada/Amsterdam ; semaine 51 mod 8 = 3 = Los Angeles).
  {
    slug: "devenir-pet-sitter-paris-19e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 19e arrondissement de Paris : le guide",
    excerpt:
      "Buttes-Chaumont, La Villette, le bassin : un arrondissement aux parcs immenses où la promenade est demandée toute la semaine — comment y trouver ses premiers clients.",
  },
  {
    slug: "dog-walker-jobs-los-angeles",
    lang: "🇺🇸",
    title: "Dog Walker Jobs in Los Angeles: How to Get Started",
    excerpt:
      "What you need to start, rules to check, which part of the city to focus on, and how to find your first clients walking dogs in Los Angeles.",
  },
  // 2026-W50 (marketing hebdo, dimanche) — semaine paire = propriétaires : Paris (hiver) + New York
  // (rotation USA, semaine 50 mod 8 = 2 = New York).
  {
    slug: "promener-son-chien-en-hiver-a-paris",
    lang: "🇫🇷",
    title: "Promener son chien en hiver à Paris : nuit qui tombe tôt, froid et sel",
    excerpt:
      "Nuit qui tombe à 17 h, trottoirs salés, coussinets gelés : comment adapter la promenade de votre chien à l'hiver parisien, et trouver un promeneur quand vous rentrez tard.",
  },
  {
    slug: "first-puppy-nyc-apartment",
    lang: "🇺🇸",
    title: "First Puppy in a New York City Apartment: House Training & First Walks",
    excerpt:
      "Elevators, buzzers and no backyard: how to house-train a puppy in a NYC apartment, when it's safe to start walks, and what to do once the daily breaks get hard to fit in.",
  },
  // 2026-W49 (marketing hebdo, dimanche) — semaine impaire = recrutement : Paris 17e + Seattle
  // (rotation USA du 29/11/2026, priorité Seattle/Dallas de Daniel ; semaine 49 mod 8 = 1 = Seattle).
  {
    slug: "devenir-pet-sitter-paris-17e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 17e arrondissement de Paris : le guide",
    excerpt:
      "Batignolles, Ternes, parc Martin-Luther-King : un arrondissement plein de nouveaux chiots à sociabiliser — comment y trouver ses premiers clients.",
  },
  {
    slug: "become-a-pet-sitter-in-seattle",
    lang: "🇺🇸",
    title: "How to become a dog walker or pet sitter in Seattle",
    excerpt:
      "What you need to start, the city, county and state rules to check, and how to land your first dog walking or pet sitting clients in Seattle.",
  },
  // 30/11/2026 (GUS) — semaine 49 = Seattle (priorité USA de Daniel) : article manquant du dimanche.
  {
    slug: "finding-a-pet-sitter-in-seattle",
    lang: "🇺🇸",
    title: "Finding a Pet Sitter in Seattle: A Practical Guide for Owners",
    excerpt:
      "In-home sitting vs boarding, rainy-day walks, what to ask at the meet-and-greet and what to leave for your sitter in Seattle.",
  },
  // 2026-W48 (marketing hebdo, dimanche) — rotation des 4 pôles (sujets_4poles.md) :
  // Paris (transports) + New York (licence de chien, propriétaires).
  {
    slug: "chien-transports-paris",
    lang: "🇫🇷",
    title: "Chien dans le métro à Paris : règles métro, RER, bus et taxi",
    excerpt:
      "Petit chien en sac, grand chien muselé, bus, tramway et taxi : les règles à Paris, et quand préférer un promeneur ou un pet sitter de son quartier.",
  },
  {
    slug: "dog-license-nyc",
    lang: "🇺🇸",
    title: "Getting a Dog License in New York City: What Owners Should Know",
    excerpt:
      "Which dogs need a license in NYC, what you'll need before you apply, how renewal works, and why it matters even for a dog that never leaves the apartment.",
  },
  // 2026-W47 (marketing hebdo, dimanche) — rotation des 4 pôles (sujets_4poles.md) :
  // Paris (ski) + New York (été, publié en avance pour être indexé avant la saison).
  {
    slug: "partir-au-ski-avec-ou-sans-son-chien",
    lang: "🇫🇷",
    title: "Partir au ski avec ou sans son chien : organiser la garde depuis Paris",
    excerpt:
      "Chien au chalet ou garde à Paris pendant les vacances de ski : les critères pour décider, les prix réels et comment réserver à temps avant les vacances scolaires.",
  },
  {
    slug: "summer-in-nyc-with-a-dog",
    lang: "🇺🇸",
    title: "Summer in NYC with a Dog: Heat, Hot Pavement and Midday Walks",
    excerpt:
      "Why NYC sidewalks get hotter than the air temperature, how to tell a walk is too hot, and why midday is the wrong time for a city dog walk in summer.",
  },
  // 2026-W46 (marketing hebdo, dimanche) — rotation des 4 pôles (sujets_4poles.md) :
  // Paris (jardins) + New York (hiver).
  {
    slug: "jardins-parisiens-ouverts-aux-chiens",
    lang: "🇫🇷",
    title: "Les jardins parisiens ouverts aux chiens : règles et bonnes pratiques",
    excerpt:
      "Jardins, squares, bois : tous les espaces verts parisiens n'acceptent pas les chiens de la même façon. Comment savoir où ils sont admis, et les bons réflexes une fois sur place.",
  },
  {
    slug: "nyc-winter-dog-walks",
    lang: "🇺🇸",
    title: "Walking Your Dog in an NYC Winter: Salt, Cold and Short Walks",
    excerpt:
      "Why sidewalk salt is harder on paws than people think, how to tell a walk is too cold, and why shorter, more frequent walks beat one long one.",
  },
  // 08/11 (GUS, ordre de Daniel : « SEO blog gratuit Hollande ») — 5e pôle : Pays-Bas, en anglais.
  {
    slug: "cat-sitting-amsterdam-holidays",
    lang: "🇳🇱",
    title: "Cat Sitting in Amsterdam Over the Holidays: Home Visits, Keys and Fireworks",
    excerpt:
      "Why an Amsterdam cat should stay home over Sinterklaas, Christmas and New Year, how to handle keys in a canal-house apartment, what a visit covers, and the fireworks plan for 31 December.",
  },
  // 2026-W45 (marketing hebdo, dimanche) — rotation des 4 pôles (sujets_4poles.md) :
  // Paris + New York, propriétaires de chats d'appartement.
  {
    slug: "chat-dappartement-paris",
    lang: "🇫🇷",
    title: "Chat d'appartement à Paris : visite à domicile ou garde ailleurs ?",
    excerpt:
      "Comment décider entre visite à domicile et garde chez un sitter pour un chat qui ne sort jamais de l'appartement, et comment organiser l'accès (digicode, clés, voisin).",
  },
  {
    slug: "cat-sitting-nyc-apartment",
    lang: "🇺🇸",
    title: "Cat Sitting in a New York Apartment: Drop-Ins, Keys and Doormen",
    excerpt:
      "Why most NYC apartment cats are better off at home, how to solve building access (doorman, keys, lockbox), and what a drop-in visit should cover.",
  },
  // 2026-W44 (marketing hebdo, dimanche) — rotation des 4 pôles (sujets_4poles.md) :
  // Paris (propriétaires, semaine paire) + New York (propriétaires).
  {
    slug: "premier-chiot-a-paris",
    lang: "🇫🇷",
    title: "Premier chiot à Paris : propreté en appartement et premières sorties",
    excerpt:
      "Apprendre la propreté à un chiot dans un appartement parisien, choisir le bon moment pour ses premières sorties et bien gérer la rue, l'ascenseur et les voisins.",
  },
  {
    slug: "dog-runs-in-nyc",
    lang: "🇺🇸",
    title: "Dog Runs in NYC: Etiquette and How to Pick One in Your Borough",
    excerpt:
      "Off-leash dog runs across New York City: the unwritten etiquette, how to tell if one is right for your dog, and real dog runs in Manhattan, Brooklyn, Queens, the Bronx and Staten Island.",
  },
  // 31/10 (GUS) — consigne Daniel : 4 pôles (Paris, New York, Séoul, Tokyo).
  {
    slug: "faire-garder-son-animal-pendant-les-fetes-a-paris",
    lang: "🇫🇷",
    title: "Faire garder son chien ou son chat pendant les fêtes à Paris",
    excerpt: "Noël, Nouvel An : quand réserver, garde chez le gardien ou chez vous, pétards et repas de fête, ce qu'il faut laisser au pet sitter.",
  },
  {
    slug: "pet-sitting-new-york-holidays",
    lang: "🇺🇸",
    title: "Pet Sitting in New York over Thanksgiving & the Holidays",
    excerpt: "When to book, overnights vs drop-ins, rock salt, fireworks and what to leave your sitter in NYC.",
  },
  // 16/12 (GUS, mercredi) — articles ko + ja de la semaine : 설 연휴, et « 年中無休 動物病院 » (Search Console).
  {
    slug: "seoul-lunar-new-year-pet-care",
    lang: "🇰🇷",
    title: "설 연휴 강아지·고양이 맡기기 : 서울에서 미리 준비할 것",
    excerpt: "함께 가기, 방문 펫시터, 위탁, 애견호텔 비교와 연휴 전 준비 순서, 동물병원 휴진 대비, 명절 음식 주의점.",
  },
  {
    slug: "tokyo-holiday-night-vet-guide",
    lang: "🇯🇵",
    title: "年中無休・夜間の動物病院の選び方 : 東京で休日の急病に備える",
    excerpt: "動物病院の四つのタイプ、選ぶときの確認点、すぐ電話したい症状、シッターに渡すメモ。",
  },
  // 30/12 (GUS, mercredi) — articles ko + ja de la semaine : première nuit chez le gardien (« 강아지 위탁 »),
  // de quoi dépend le prix (« ペットシッター 東京 », « ペットホテル 安い » — Search Console).
  {
    slug: "seoul-dog-boarding-first-night",
    lang: "🇰🇷",
    title: "강아지 위탁이 처음이라면 : 낯선 집에서 첫날 밤을 편하게 보내는 준비",
    excerpt: "일주일 전부터 하는 적응 연습, 챙길 준비물, 맡기는 날 인사하는 법, 첫날 밤에 흔한 모습과 연락해야 할 신호.",
  },
  {
    slug: "tokyo-pet-sitter-cost",
    lang: "🇯🇵",
    title: "ペットシッターの料金は何で決まる？ 東京で見積もりを比べるポイント",
    excerpt: "料金を決める四つの要素、見落としやすい追加料金、見積もりを公平に比べる手順、費用をおさえるコツ。",
  },
  // 23/12 (GUS, mercredi) — articles ko + ja de la semaine : la première rencontre avant de réserver
  // (« 펫시터 », « 방문 펫시터 », « ペットシッター 東京 » — Search Console).
  {
    slug: "seoul-pet-sitter-first-meeting",
    lang: "🇰🇷",
    title: "펫시터 처음 부를 때 : 사전 만남에서 확인할 것과 집 준비",
    excerpt: "예약 전 사전 만남에서 물어볼 질문, 아이 반응 보는 법, 방문 돌봄 전 집 준비, 첫 돌봄을 짧게 시작하는 방법.",
  },
  {
    slug: "tokyo-pet-sitter-first-meeting",
    lang: "🇯🇵",
    title: "ペットシッターとの顔合わせ : 東京で初めて頼む前に確認すること",
    excerpt: "予約前の顔合わせで聞くこと、見ておくこと、鍵の受け渡し、家で用意するメモ、最初は短い依頼から。",
  },
  // 09/12 (GUS, mercredi) — articles ko + ja de la semaine, sujets choisis par la Search Console.
  {
    slug: "seoul-winter-dog-walk",
    lang: "🇰🇷",
    title: "겨울철 강아지 산책 : 서울에서 추위와 제설제로부터 발을 지키는 법",
    excerpt: "겨울 산책 시간 정하기, 추위에 약한 강아지 알아보기, 제설제로부터 발바닥 지키기, 산책 후 5분 관리.",
  },
  {
    slug: "tokyo-dog-private-sitter",
    lang: "🇯🇵",
    title: "犬を個人に預けるには : 東京で信頼できるシッターを選ぶポイント",
    excerpt: "ペットホテルとの違い、個人に預ける三つの方法、登録の確認、顔合わせで聞く六つのこと。",
  },
  // 02/12 (GUS, mercredi) — articles ko + ja de la semaine, sujets choisis par la Search Console.
  {
    slug: "seoul-dog-daycare-guide",
    lang: "🇰🇷",
    title: "강아지 유치원과 낮 돌봄 : 서울 직장인 보호자를 위한 선택 가이드",
    excerpt: "강아지 유치원, 산책 도우미, 방문 펫시터의 차이, 비용이 정해지는 요소, 고르기 전에 확인할 여섯 가지.",
  },
  {
    slug: "tokyo-moving-day-pet-care",
    lang: "🇯🇵",
    title: "ペットと引越し : 東京で引越し当日の預け先と新居で落ち着かせるコツ",
    excerpt: "引越し前の準備、当日の四つの預け先、移動のしかた、新居で落ち着かせるコツと忘れがちな手続き。",
  },
  // 25/11 (GUS, mercredi) — articles ko + ja de la semaine, sujets choisis par la Search Console.
  {
    slug: "seoul-dog-hotel-checklist",
    lang: "🇰🇷",
    title: "애견호텔 고르는 법 : 서울에서 예약 전 확인할 체크리스트",
    excerpt: "직접 가서 볼 네 가지, 예약 전에 물어볼 질문, 맡기기 전 준비물, 애견호텔이 맞지 않는 강아지를 위한 방법.",
  },
  {
    slug: "tokyo-long-trip-pet-care",
    lang: "🇯🇵",
    title: "海外旅行や長期出張でペットを預けるには : 東京での長期預かりの選び方",
    excerpt: "長期で預ける四つの選択肢、期間が長いからこそ確認したいこと、高齢の猫・犬の場合の準備。",
  },
  // 18/11 (GUS, mercredi) — articles ko + ja de la semaine, sujets choisis par la Search Console.
  {
    slug: "seoul-dog-boarding-cost",
    lang: "🇰🇷",
    title: "강아지 맡기는 비용, 무엇으로 정해질까 : 서울에서 견적 비교하는 법",
    excerpt: "비용을 정하는 네 가지, 기본 요금에 포함되지 않을 수 있는 것, 견적을 같은 조건으로 비교하는 법.",
  },
  {
    slug: "tokyo-cat-home-visit-sitter",
    lang: "🇯🇵",
    title: "ペットシッターに家に来てもらう : 東京のマンションで猫の留守番",
    excerpt: "訪問と預かりの比較、訪問でしてもらえること、鍵とオートロックの受け渡し、出発前の準備。",
  },
  // 11/11 (GUS, mercredi) — articles ko + ja de la semaine, sujets choisis par la Search Console.
  {
    slug: "seoul-dog-boarding-guide",
    lang: "🇰🇷",
    title: "서울 강아지 맡기는 곳 : 애견호텔·위탁·방문 펫시터 비교",
    excerpt: "세 가지 방식의 차이, 성격과 나이에 맞는 곳 고르는 법, 맡기기 전에 물어볼 질문과 챙길 준비물.",
  },
  {
    slug: "tokyo-dog-walking-guide",
    lang: "🇯🇵",
    title: "東京で犬の散歩代行を頼むには",
    excerpt: "散歩代行でしてもらえること、ドッグシッターの選び方、顔合わせで確認すること、冬の夕方の散歩。",
  },
  // 04/11 (GUS, mercredi) — articles ko + ja de la semaine (règle Daniel du 01/11).
  {
    slug: "seoul-cat-sitter-guide",
    lang: "🇰🇷",
    title: "서울 아파트 고양이 돌봄 : 방문 캣시터와 탁묘",
    excerpt: "방문 돌봄·탁묘·우리 집 돌봄 비교, 아파트에서 집을 비우기 전 점검할 것, 캣시터에게 남길 메모.",
  },
  {
    slug: "tokyo-new-year-pet-care",
    lang: "🇯🇵",
    title: "年末年始に犬・猫を預けるには",
    excerpt: "早めの予約、動物病院の休診への備え、お正月の食べ物の注意点、シッターに渡すメモ。",
  },
  {
    slug: "seoul-pet-sitter-guide",
    lang: "🇰🇷",
    title: "서울 반려견 산책·펫시터 가이드",
    excerpt: "돌봄 방식 4가지, 한강공원·서울숲 산책 요령, 반려동물 등록과 목줄 규칙, 명절 준비.",
  },
  {
    slug: "tokyo-pet-sitter-guide",
    lang: "🇯🇵",
    title: "東京でペットシッターを頼むときのポイント",
    excerpt: "4つのお世話の形、代々木公園・駒沢公園での散歩、犬の登録と狂犬病予防注射、年末年始の準備。",
  },
  // 28/10 (GUS) — guide propriétaire « dog sitter Paris » (demande Search Console FR).
  {
    slug: "dog-sitter-paris",
    lang: "🇫🇷",
    title: "Dogsitter à Paris : prix et comment trouver un dog sitter",
    excerpt:
      "Garde chez lui ou chez vous, visites, promenade : les 4 formules d'un dog sitter à Paris et comment choisir quelqu'un de confiance près de chez vous.",
  },
  // 2026-W43 — marketing hebdo : recrutement Paris 2e + Miami (recrutement,
  // seule ville de la rotation US encore jamais couverte).
  {
    slug: "devenir-pet-sitter-paris-2e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 2e arrondissement de Paris : le guide",
    excerpt:
      "Sentier, Bourse, les passages couverts : un quartier de bureaux où les chiens attendent toute la journée — comment y trouver ses premiers clients.",
  },
  {
    slug: "become-a-pet-sitter-in-miami",
    lang: "🇺🇸",
    title: "How to become a pet sitter or dog walker in Miami",
    excerpt:
      "Brickell, Wynwood, Coral Gables: realistic Miami rates ($35-60/day, $18-30/walk) and how to land your first regular clients.",
  },
  // 2026-W42 — marketing hebdo : Paris (voyager ou faire garder) + Houston (propriétaires).
  {
    slug: "voyager-avec-son-animal-ou-le-faire-garder",
    lang: "🇫🇷",
    title: "Voyager avec son animal ou le faire garder à Paris : comment décider ?",
    excerpt:
      "Emmener son chien ou son chat en voyage, ou le faire garder à Paris ? Les critères concrets pour trancher, les prix réels et comment bien préparer la garde.",
  },
  {
    slug: "finding-a-pet-sitter-in-houston",
    lang: "🇺🇸",
    title: "Finding a Pet Sitter in Houston: What It Costs and How to Choose (2026)",
    excerpt:
      "What pet sitting and dog walking cost in Houston, why midday heat changes the walk schedule, and how to check a sitter is trustworthy before you book.",
  },
  // 16/10 (SAM) — saisonnier : vacances de la Toussaint à Paris (17/10 → 2/11/2026).
  {
    slug: "garde-animaux-toussaint-paris",
    lang: "🇫🇷",
    title: "Garde de chien et de chat pendant les vacances de la Toussaint à Paris",
    excerpt:
      "Du 17 octobre au 2 novembre 2026 : gardien à domicile, pension ou famille, prix réels, check-list et pourquoi réserver tôt.",
  },
  // 21/10 (GUS) — « cat sitting / cat sitter <ville> » 717 affichages / 0 clic (USA, 28 j).
  {
    slug: "what-is-cat-sitting",
    lang: "🇺🇸",
    title: "Cat sitting explained: what a cat sitter does and how to find one near you",
    excerpt:
      "What happens during a visit, how many visits a day your cat needs, cat sitter or cattery, and how to choose someone you can trust with your keys.",
  },
  // 14/10 (GUS) — « dog sitting » 931 affichages / 0 clic (USA, 28 j) : guide propriétaire général.
  {
    slug: "what-is-dog-sitting",
    lang: "🇺🇸",
    title: "Dog sitting explained: how it works and how to find a dog sitter near you",
    excerpt:
      "Drop-in visits, day sitting or overnight stays: what each format involves, how it differs from boarding, what drives the price, and how to pick a sitter you can trust.",
  },
  // 2026-W41 — recrutement Paris 18e + Los Angeles (routine marketing hebdo).
  {
    slug: "devenir-pet-sitter-paris-18e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 18e arrondissement de Paris : le guide",
    excerpt:
      "Montmartre, Jules-Joffrin, la Goutte-d'Or : un quartier de voisinage où le bouche-à-oreille fait vite le plein — comment y trouver ses premiers clients.",
  },
  {
    slug: "become-a-pet-sitter-in-los-angeles",
    lang: "🇺🇸",
    title: "How to become a pet sitter or dog walker in Los Angeles",
    excerpt:
      "Silver Lake, Santa Monica, the Eastside: realistic LA rates ($40-65/day, $20-30/walk) and how to land your first regular clients.",
  },
  // 06/10 (GUS) — recrutement Düsseldorf / Köln / Essen (mission de BOB, accord de Daniel).
  {
    slug: "haustiersitter-jobs-duesseldorf",
    lang: "🇩🇪",
    title: "Haustiersitter Jobs in Düsseldorf: so verdienst du Geld mit Tierbetreuung",
    excerpt:
      "Übliche Preise in Düsseldorf, Köln und Essen, was du wirklich behältst (100 % deines Preises) und die Regeln in NRW.",
  },
  // 05/10 (GUS) — recrutement New York (ordre de Daniel : plus de prestataires à NY).
  {
    slug: "dog-walker-jobs-nyc",
    lang: "🇺🇸",
    title: "Dog walker jobs in NYC: how to become a dog walker in New York",
    excerpt:
      "Leash and park rules, where the work is in each borough, and how to land your first regular clients. Free to join.",
  },
  {
    slug: "pet-sitting-jobs-new-york",
    lang: "🇺🇸",
    title: "How much do pet sitters make in New York?",
    excerpt:
      "Real median rates of New York sitters per day, visit and walk, what changes the price and what you keep.",
  },
  {
    slug: "choisir-un-pet-sitter-de-confiance-a-paris",
    lang: "🇫🇷",
    title: "Comment choisir un pet sitter de confiance à Paris : le guide",
    excerpt:
      "Profil vérifié, avis, rencontre préalable, paiement sécurisé, suivi GPS : ce qu'il faut vérifier avant de confier son animal à Paris.",
  },
  {
    slug: "how-much-does-a-pet-sitter-cost-in-dallas",
    lang: "🇺🇸",
    title: "Pet Sitting Rates Per Day & Overnight in Dallas (2026)",
    excerpt:
      "What Dallas sitters really charge per day, visit and walk, fees included, how sitting compares to boarding, and how to pay safely.",
  },
  {
    slug: "devenir-pet-sitter-paris-15e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 15e arrondissement de Paris : le guide",
    excerpt:
      "Vaugirard, Convention, parc André-Citroën : le plus grand arrondissement de Paris manque de pet sitters — comment y trouver ses premiers clients.",
  },
  {
    slug: "become-a-pet-sitter-in-san-francisco",
    lang: "🇺🇸",
    title: "How to become a pet sitter or dog walker in San Francisco",
    excerpt:
      "The Mission, Noe Valley, Golden Gate Park: realistic SF rates ($45-75/day, $25-40/walk) and how to land your first regular clients.",
  },
  {
    slug: "faire-garder-son-chien-le-week-end-a-paris",
    lang: "🇫🇷",
    title: "Faire garder son chien le week-end à Paris : le mode d'emploi",
    excerpt:
      "Un mariage, un week-end à la campagne : comment faire garder son chien 2-3 jours à Paris, à quel prix, et comment choisir un pet sitter vérifié.",
  },
  {
    slug: "finding-a-pet-sitter-in-austin",
    lang: "🇺🇸",
    title: "Finding a trusted dog sitter in Austin, TX (2026 guide)",
    excerpt:
      "Realistic Austin rates ($30-55/day, $15-25/walk), how to vet a sitter, and why secure in-app payment and live GPS tracking matter.",
  },
  {
    slug: "become-a-pet-sitter-in-chicago",
    lang: "🇺🇸",
    title: "How to become a pet sitter or dog walker in Chicago",
    excerpt:
      "Lincoln Park, Wicker Park, the lakefront trail: realistic rates, how to land your first regular clients, and where to start.",
  },
  {
    slug: "devenir-pet-sitter-paris-11e",
    lang: "🇫🇷",
    title: "Devenir pet sitter dans le 11e arrondissement de Paris : le guide",
    excerpt:
      "Oberkampf, Bastille, République : pourquoi c'est l'un des meilleurs quartiers pour se lancer, et comment trouver ses premiers clients.",
  },
  {
    slug: "chien-seul-toute-la-journee-paris",
    lang: "🇫🇷",
    title: "Chien seul toute la journée à Paris : la solution de la promenade de midi",
    excerpt:
      "8 h de bureau, un chien seul à la maison : la promenade de midi à 12-20 € et comment bien choisir son promeneur à Paris.",
  },
  {
    slug: "devenir-pet-sitter-combien-ca-rapporte",
    lang: "🇫🇷",
    title: "Devenir pet sitter : combien ça rapporte vraiment ?",
    excerpt:
      "12 à 20 € la balade, 25 à 45 € la garde avec nuit : les revenus réels, le statut à choisir et par où commencer.",
  },
  {
    slug: "promener-son-chien-a-paris",
    lang: "🇫🇷",
    title: "Promener son chien à Paris : parcs, bois et bons plans",
    excerpt:
      "Bois de Vincennes, berges, parcs autorisés : où promener son chien à Paris — et la carte communautaire qui change tout.",
  },
  {
    slug: "tarif-promeneur-de-chien-paris",
    lang: "🇫🇷",
    title: "Tarif d'un promeneur de chien à Paris : 30 min, 1 h, 2 h",
    excerpt:
      "12 € les 30 minutes, 18 € l'heure : les tarifs médians à Paris, frais compris, et comment bien choisir son promeneur.",
  },
  {
    slug: "faire-garder-son-chat-a-paris",
    lang: "🇫🇷",
    title: "Garde de chat à Paris : cat sitter à domicile et prix",
    excerpt:
      "Votre chat déteste bouger — et il a raison. Visites à domicile, prix et check-list pour partir l'esprit tranquille.",
  },
  {
    slug: "how-to-become-a-dog-walker",
    lang: "🇺🇸",
    title: "How to become a dog walker in the US: a beginner's guide",
    excerpt:
      "No degree, no boss: set your rates, choose your hours, get paid securely. The honest guide to starting in the US.",
  },
  {
    slug: "dog-boarding-vs-pet-sitting",
    lang: "🇺🇸",
    title: "Dog boarding vs pet sitting: which is best for your dog?",
    excerpt:
      "Prices, stress levels and safety compared — kennel or in-home sitter, decide in five minutes.",
  },
  {
    slug: "leaving-cat-alone-vacation",
    lang: "🇺🇸",
    title: "How long can you leave a cat alone? Vacation guide",
    excerpt:
      "24-36 hours max — and that's pushing it. What vets recommend and how drop-in visits solve everything.",
  },
  {
    slug: "combien-coute-un-pet-sitter",
    lang: "🇫🇷",
    title: "Combien coûte un pet sitter en 2026 ? Tarifs garde chien & chat",
    excerpt:
      "Garde à domicile, visites, promenades : les fourchettes de prix réelles en France et comment payer le juste tarif.",
  },
  {
    slug: "faire-garder-son-chien-pendant-les-vacances",
    lang: "🇫🇷",
    title: "Faire garder son chien pendant les vacances : le guide complet",
    excerpt:
      "Pension, famille, pet sitter à domicile : les options comparées, les pièges à éviter et notre check-list avant le départ.",
  },
  {
    slug: "how-much-does-a-dog-walker-cost",
    lang: "🇬🇧",
    title: "How much does a dog walker cost in 2026?",
    excerpt:
      "Typical dog walking rates, what changes the price, and how to find a trusted walker near you.",
  },
];

// 14/12/2026 — couvertures affichées dans la liste (fichiers de /public/blog) ; sans couverture : le chiot.
const COVERS = new Set<string>([
  "finding-a-pet-sitter-in-san-francisco",
  "veterinaire-de-garde-paris-fetes",
  "devenir-pet-sitter-paris-17e",
  "become-a-pet-sitter-in-seattle",
  "finding-a-pet-sitter-in-seattle",
  "chien-transports-paris",
  "dog-license-nyc",
  "partir-au-ski-avec-ou-sans-son-chien",
  "summer-in-nyc-with-a-dog",
  "jardins-parisiens-ouverts-aux-chiens",
  "nyc-winter-dog-walks",
  "cat-sitting-amsterdam-holidays",
  "chat-dappartement-paris",
  "cat-sitting-nyc-apartment",
  "premier-chiot-a-paris",
  "dog-runs-in-nyc",
  "seoul-winter-dog-walk",
  "tokyo-dog-private-sitter",
  "seoul-dog-daycare-guide",
  "tokyo-moving-day-pet-care",
  "seoul-dog-hotel-checklist",
  "tokyo-long-trip-pet-care",
  "seoul-dog-boarding-cost",
  "tokyo-cat-home-visit-sitter",
  "seoul-dog-boarding-guide",
  "tokyo-dog-walking-guide",
  "seoul-cat-sitter-guide",
  "tokyo-new-year-pet-care",
  "dog-sitter-paris",
  "what-is-cat-sitting",
  "what-is-dog-sitting",
  "dog-walker-jobs-nyc",
  "how-much-does-a-pet-sitter-cost-in-dallas",
  "finding-a-pet-sitter-in-austin",
  "tarif-promeneur-de-chien-paris",
  "faire-garder-son-chat-a-paris",
]);

export default function BlogIndexPage() {
  return (
    <>
      <PageHero title={<Tx1011 k="blog_h1" />} subtitle={<Tx1011 k="blog_lead" />} />
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-14">
        <div className="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
          {POSTS.map((p, i) => (
            <Link
              key={p.slug}
              href={`/blog/${p.slug}`}
              className="group flex flex-col overflow-hidden rounded-[24px] bg-white shadow-card transition hover:-translate-y-1"
            >
              {COVERS.has(p.slug) ? (
                <Image src={`/blog/${p.slug}.jpg`} alt="" width={1200} height={630} priority={i < 2} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" className={`aspect-[1200/630] h-auto w-full object-cover ${i > 3 ? "max-sm:hidden" : ""}`} />
              ) : (
                <span aria-hidden="true" className={`hps-brand relative block aspect-[1200/630] w-full ${["", "hps-brand--bleu", "hps-brand--vert"][i % 3]} ${i > 3 ? "max-sm:!hidden" : ""}`}><Mascotte size={150} animated={false} className="absolute inset-0 m-auto h-[78%] w-[78%] object-contain" /></span>
              )}
              <span className="flex flex-1 flex-col p-5">
                <span className="text-sm leading-none">{p.lang}</span>
                <h2 className="mt-2 text-[17px] font-bold leading-snug text-ink">{p.title}</h2>
                <span className="mt-2 block text-sm leading-relaxed text-ink-muted">{p.excerpt}</span>
                <span className="mt-auto inline-block pt-4 text-sm font-bold text-owner">
                  <Tx1011 k="blog_read" />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 30/12/2026 (GUS, mercredi) — article ko de la semaine (règle de Daniel du 01/11), avec sa propre image.
// Sujet choisi par la Search Console (Corée, 28 j) : « 강아지 위탁 » (11 aff., 8e), « 강아지 위탁 비용 » (19 aff., 6e),
// « 강아지 맡기는 곳 » (30 aff., 6e) : les articles existants comparent les lieux et les prix, aucun ne dit comment
// préparer le chien à dormir ailleurs. AUCUN chiffre d'activité, prix ni avis. « Chez moi » = choix du SITE seulement.
const URL = "https://www.hopetsit.com/blog/seoul-dog-boarding-first-night";
const IMG = "https://www.hopetsit.com/blog/seoul-dog-boarding-first-night.jpg";
const TITLE = "강아지 위탁이 처음이라면 : 낯선 집에서 첫날 밤을 편하게 보내는 준비";
const DESCRIPTION =
  "강아지 위탁을 처음 맡기는 서울 보호자를 위한 안내입니다. 일주일 전부터 하는 적응 연습, 챙길 준비물, 맡기는 날 인사하는 법, 첫날 밤에 흔한 모습과 연락해야 할 신호, 집에 돌아온 뒤 돌보는 법을 정리했습니다.";
const COVER_ALT = "강아지 사진, 강아지 위탁 첫날 밤 준비 가이드 표지";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: "article",
    locale: "ko_KR",
    siteName: "HoPetSit",
    images: [{ url: IMG, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "위탁 첫날 강아지가 밥을 안 먹으면 어떻게 하나요?",
    a: "환경이 바뀐 첫날에 평소보다 적게 먹는 강아지는 많습니다. 먹던 사료를 그대로 주고 조용히 기다려 주세요. 다만 물도 마시지 않거나, 구토나 설사를 하거나, 다음 날까지 계속 먹지 않는다면 동물병원에 문의하는 것이 좋습니다. 어린 강아지나 지병이 있는 아이는 더 빨리 확인하세요.",
  },
  {
    q: "맡긴 뒤 영상 통화를 해도 될까요?",
    a: "강아지마다 다릅니다. 보호자 목소리를 듣고 안심하는 아이도 있지만, 찾아다니며 더 불안해하는 아이도 있습니다. 처음에는 펫시터에게 사진과 짧은 영상을 받아 보고, 통화는 아이 반응을 보며 정하세요.",
  },
  {
    q: "분리불안이 있는 강아지도 위탁할 수 있나요?",
    a: "가능한 경우도 있지만 반드시 미리 알려야 합니다. 혼자 두는 시간이 거의 없는 펫시터를 찾고, 짧은 낮 돌봄부터 시작해 보세요. 증상이 심하다면 먼저 수의사와 상담하는 것이 좋습니다.",
  },
  {
    q: "위탁과 방문 돌봄 중 어느 쪽이 덜 힘들까요?",
    a: "사람 곁에 있어야 편한 강아지는 위탁이, 집을 떠나면 크게 긴장하는 강아지는 방문 돌봄이 맞는 편입니다. 방문 돌봄은 방문 사이에 혼자 있는 시간이 생긴다는 점도 함께 생각하세요.",
  },
];

const CARDS = [
  {
    t: "냄새가 밴 물건",
    d: "쓰던 담요나 방석을 빨지 않고 그대로 보냅니다. 보호자가 입던 티셔츠 한 장도 좋습니다. 낯선 집에서 익숙한 냄새가 나는 자리가 됩니다.",
  },
  {
    t: "먹던 사료와 간식",
    d: "일정보다 하루 이틀 치를 넉넉하게, 한 끼씩 나눠 담습니다. 사료를 갑자기 바꾸면 배탈이 나기 쉽습니다.",
  },
  {
    t: "산책 용품",
    d: "몸에 맞는 하네스와 리드줄, 연락처가 적힌 인식표, 배변 봉투를 챙깁니다. 동물등록 정보의 전화번호가 지금 번호인지도 확인하세요.",
  },
  {
    t: "종이 한 장 메모",
    d: "밥 시간과 양, 약, 무서워하는 것, 잠자는 습관, 다니는 동물병원과 비상 연락처를 적습니다. 말로만 전하면 잊기 쉽습니다.",
  },
];

const STEPS = [
  "일주일 전 : 펫시터와 먼저 만나 함께 걸어 봅니다. 강아지가 그 사람의 냄새와 목소리를 한 번이라도 겪으면 맡기는 날이 훨씬 수월합니다.",
  "닷새 전 : 보낼 담요를 평소 자는 자리에 깔아 둡니다. 냄새가 충분히 배고, 그 담요가 자는 곳이라는 것도 익힙니다.",
  "사흘 전 : 가능하면 펫시터 집에서 몇 시간만 지내 봅니다. 보호자가 데리러 온다는 경험이 생기면 다음번에 덜 불안해합니다.",
  "전날 : 새 간식이나 미용, 예방접종처럼 몸에 부담이 될 수 있는 일은 피하고 평소와 똑같이 보냅니다.",
];

const NIGHT = [
  "흔한 모습 : 집 안을 돌아다니며 냄새를 맡고, 현관 쪽을 보고, 잠깐 낑낑거리거나 평소보다 얕게 잡니다. 대부분 시간이 지나며 차츰 가라앉습니다.",
  "도움이 되는 것 : 자기 전 짧은 산책, 사람의 기척이 느껴지는 자리, 은은한 조명, 펼쳐 둔 익숙한 담요.",
  "피할 것 : 낑낑거린다고 혼내기, 첫날부터 다른 동물과 한 공간에서 재우기, 억지로 안거나 만지기.",
  "바로 연락할 신호 : 반복되는 구토나 설사, 숨을 힘들게 쉬는 모습, 축 처져 반응이 없을 때, 먹으면 안 되는 것을 삼켰을 때. 이럴 때는 기다리지 말고 동물병원에 연락하도록 미리 약속해 두세요.",
];

export default function ArticleSeoulDogBoardingFirstNight() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ko-KR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-30",
        image: { "@type": "ImageObject", url: IMG, width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: {
          "@type": "Organization",
          name: "HoPetSit",
          url: "https://www.hopetsit.com",
          logo: { "@type": "ImageObject", url: "https://www.hopetsit.com/logo.png" },
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl break-keep px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>생활 가이드 · 서울 · 강아지 위탁</p>
        <h1>강아지 위탁이 처음이라면&nbsp;: 낯선 집에서 첫날 밤을 편하게 보내는 준비</h1>
      </header>
      <Image
        src="/blog/seoul-dog-boarding-first-night.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        {"출장이나 여행 때문에 강아지를 다른 집에 맡기기로 했다면, 장소를 고른 다음에 남는 걱정은 하나입니다. 우리 아이가 낯선 집에서 잘 잘 수 있을까. 강아지에게 위탁은 냄새도 소리도 사람도 다른 곳에서 보내는 하룻밤입니다. 다행히 보호자가 미리 해 줄 수 있는 일이 많습니다. 이 글에서는 맡기기 일주일 전부터 집에 돌아온 다음 날까지, 순서대로 무엇을 하면 되는지 정리했습니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">우리 아이, 위탁이 맞을까</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"위탁은 펫시터의 집에서 함께 지내는 돌봄입니다. 사람 곁을 좋아하고 새로운 곳에서도 금방 냄새를 맡으며 돌아다니는 강아지라면 잘 맞습니다. 반대로 집 밖에서는 잠을 못 자거나, 다른 동물을 무서워하거나, 나이가 많아 움직임이 불편한 아이라면 집으로 와 주는 방문 돌봄이 나을 수 있습니다. 아직 어떤 곳에 맡길지 정하지 못했다면 "}
        <Link href="/blog/seoul-dog-boarding-guide" className="font-semibold text-owner underline">애견호텔·위탁·방문 펫시터 비교</Link>
        {"를 먼저 읽어 보세요."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">일주일 전부터 하는 적응 연습</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"특별한 훈련이 필요한 것은 아닙니다. 낯선 것을 하나씩 미리 익숙하게 만들어 주는 것이 전부입니다."}
      </p>
      <ul className="mt-4 space-y-2">
        {STEPS.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"첫 만남에서 무엇을 묻고 무엇을 보면 좋은지는 "}
        <Link href="/blog/seoul-pet-sitter-first-meeting" className="font-semibold text-owner underline">사전 만남에서 확인할 것</Link>
        {"에 따로 정리해 두었습니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">함께 보낼 준비물 네 가지</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {CARDS.map((f) => (
          <div key={f.t} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">맡기는 날, 인사는 짧고 담담하게</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"맡기기 전에 가볍게 산책을 해서 볼일을 보게 하고, 집에 들어가기 전에 펫시터와 동네를 한 바퀴 함께 걸어 보세요. 나란히 걸은 뒤 자연스럽게 집으로 들어가면 문 앞에서 갑자기 건네지는 것보다 덜 놀랍니다. 담요를 깔고 물그릇 자리를 알려 준 다음, 인사는 평소 출근할 때처럼 짧게 합니다. 미안한 마음에 오래 안고 있거나 여러 번 되돌아오면 강아지는 무슨 일이 생겼다고 느끼기 쉽습니다."}
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"맡기는 시간은 가능하면 오전이나 이른 오후로 잡으세요. 저녁에 도착해 바로 불이 꺼지는 것보다, 낮 동안 집 안을 둘러보고 산책까지 마친 뒤 밤을 맞는 편이 편안합니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">첫날 밤, 흔한 모습과 연락해야 할 신호</h2>
      <ul className="mt-4 space-y-2">
        {NIGHT.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"보호자도 하루에 몇 번, 언제쯤 소식을 받을지 미리 정해 두면 좋습니다. 자기 전에 사진 한 장, 아침 산책 후에 메시지 하나처럼 구체적으로 정하면 서로 부담이 없습니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">집에 돌아온 뒤 하루 이틀</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"돌아온 강아지가 유난히 오래 자거나, 졸졸 따라다니거나, 물을 많이 마시는 일은 드물지 않습니다. 긴장이 풀린 것이니 손님이나 긴 외출 없이 조용히 쉬게 해 주세요. 밥은 평소 양보다 조금 적게 시작하고, 이틀이 지나도 기운이 없거나 설사가 이어지면 동물병원에 가 보세요. 펫시터에게는 잠은 잘 잤는지, 무엇을 무서워했는지 물어보고 메모에 더해 두면 다음 위탁이 한결 쉬워집니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSit으로 위탁 펫시터 찾기</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. App Store와 Google Play에서 앱을 받으면 가까운 펫시터를 총액과 함께 살펴보고 바로 예약을 요청하거나, 무료로 요청을 올려 답장을 받아 볼 수 있습니다. 예약 전에는 무료로 먼저 만나 볼 수 있습니다. 공원 같은 공개된 장소에서 만나도 되고, 웹사이트에서 만남을 제안할 때는 보호자의 집을 고를 수도 있습니다. 집 주소는 두 사람이 모두 만남을 수락한 뒤에만 보입니다."}
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"사는 구의 정보는 "}
        <Link href="/pet-sitting-korea/seoul#districts" className="font-semibold text-owner underline">서울 25개 구별 안내</Link>
        {"에서, 요금이 정해지는 기준은 "}
        <Link href="/blog/seoul-dog-boarding-cost" className="font-semibold text-owner underline">강아지 맡기는 비용 가이드</Link>
        {"에서 확인할 수 있습니다."}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">자주 묻는 질문</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">첫 위탁, 먼저 만나 보고 정하세요</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          요청은 무료입니다. 날짜와 아이의 성격을 적어 올리고, 답장을 준 펫시터와 만나 본 뒤에 정하면 됩니다.
        </p>
        <Link
          href="/#publier"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          요청 올리기
        </Link>
        <p className="mt-4 text-sm font-bold">
          <Link href="/pet-sitter-korea/seoul" className="text-owner underline">
            서울에서 펫시터·산책 도우미로 활동하기 →
          </Link>
        </p>
      </div>
    </div>
  );
}

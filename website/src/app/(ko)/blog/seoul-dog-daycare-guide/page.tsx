import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 02/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la DEMANDE mesurée (Search Console, Corée, 28 j) :
// « 강아지 유치원 한달 비용 » (42e place, sur le guide des prix qui n'en parle pas) et « 강아지 돌봄 »
// (8e place). Aucun article n'expliquait la garde de JOUR d'un chien quand on travaille.
// AUCUN prix ni chiffre inventé. Relié au pilier /pet-sitting-korea/seoul, aux guides
// « 강아지 맡기는 곳 / 비용 » et au recrutement.
const URL = "https://www.hopetsit.com/blog/seoul-dog-daycare-guide";
const IMG = "https://www.hopetsit.com/blog/seoul-dog-daycare-guide.jpg";
const TITLE = "강아지 유치원과 낮 돌봄 : 서울 직장인 보호자를 위한 선택 가이드";
const DESCRIPTION =
  "출근하면 강아지가 하루 종일 혼자 있나요? 서울에서 강아지 유치원, 산책 도우미, 방문 펫시터 중 무엇이 우리 강아지에게 맞는지, 비용은 무엇으로 정해지는지, 고르기 전에 확인할 것을 정리했습니다.";
const COVER_ALT = "강아지 사진, 강아지 유치원과 낮 돌봄 가이드 표지";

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
    q: "강아지 유치원은 매일 보내야 하나요?",
    a: "꼭 그렇지는 않습니다. 매일 가는 것이 즐거운 강아지도 있지만, 사람이 많고 활동이 많은 하루가 피곤한 강아지도 있습니다. 주 2~3일은 유치원, 나머지 날은 산책 도우미처럼 섞어서 정하는 보호자도 많습니다. 집에 와서 너무 지쳐 있지 않은지 살펴보며 조절하세요.",
  },
  {
    q: "강아지 유치원 한 달 비용은 어떻게 정해지나요?",
    a: "곳마다 다르기 때문에 이 글에서 금액을 적지는 않습니다. 보통 주 몇 회 가는지, 픽업 서비스가 있는지, 반나절인지 종일인지, 목욕이나 교육 프로그램이 포함되는지에 따라 달라집니다. 견적을 받을 때는 무엇이 포함되고 무엇이 추가인지 글로 받아 두세요.",
  },
  {
    q: "어린 강아지나 노견도 유치원에 갈 수 있나요?",
    a: "예방접종이 끝나기 전의 어린 강아지는 다른 강아지와 어울리는 것을 미뤄야 할 수 있으니 먼저 동물병원에 물어보세요. 노견은 조용히 쉬는 시간이 더 중요할 수 있어, 집으로 찾아오는 짧은 방문이나 산책이 더 편할 때가 많습니다.",
  },
  {
    q: "HoPetSit에서는 낮 돌봄도 찾을 수 있나요?",
    a: "네. HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. 무료로 요청을 올리면서 산책이나 방문 돌봄을 원하는 요일과 시간을 적으면, 근처 펫시터가 각자 정한 요금으로 답장합니다. 확정하기 전에 총액을 먼저 확인할 수 있습니다.",
  },
];

const OPTIONS = [
  {
    t: "강아지 유치원",
    d: "아침에 맡기고 저녁에 데려오는 낮 돌봄 시설입니다. 다른 강아지와 어울리고 사람과 놀며 하루를 보냅니다. 사회성이 좋고 활동량이 많은 강아지에게 잘 맞지만, 낯가림이 심한 강아지에게는 부담이 될 수 있습니다.",
  },
  {
    t: "산책 도우미",
    d: "정해진 시간에 와서 강아지를 데리고 나가 산책시키고 다시 집에 데려다 줍니다. 강아지는 익숙한 집에서 하루를 보내고, 가장 필요한 산책과 배변 시간을 챙길 수 있습니다.",
  },
  {
    t: "방문 펫시터",
    d: "집으로 찾아와 밥과 물을 챙기고, 잠깐 놀아 주고, 배변 패드를 정리합니다. 산책을 힘들어하는 노견이나 약을 먹어야 하는 강아지, 고양이와 함께 사는 집에 잘 맞습니다.",
  },
  {
    t: "가족·이웃에게 부탁하기",
    d: "가장 편한 방법이지만 매일 부탁하기는 어렵습니다. 갑자기 야근이 생긴 날처럼 가끔 필요한 날의 대안으로 두고, 평소에는 정해진 방법을 쓰는 편이 서로 편합니다.",
  },
];

const CHECK = [
  "사람이 함께 있는 시간 : 강아지들만 두는 시간이 있는지, 몇 명이 몇 마리를 돌보는지 물어보세요.",
  "쉬는 공간 : 놀기만 하는 곳보다 낮잠을 잘 수 있는 조용한 자리가 있는 곳이 좋습니다.",
  "크기와 성향에 따른 구분 : 작은 강아지와 큰 강아지가 따로 노는지 확인하세요.",
  "처음 적응 방법 : 첫날 바로 종일 맡기기보다 짧게 시작하는 과정이 있는지 물어봅니다.",
  "소식 받는 방법 : 하루에 사진이나 메모를 보내 주는지, 무슨 일이 있으면 언제 연락하는지.",
  "픽업 시간 : 퇴근이 늦어지는 날 몇 시까지 기다려 주는지, 추가 요금이 있는지 글로 받아 두세요.",
];

export default function ArticleSeoulDogDaycareGuide() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ko-KR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-02",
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
      <p className="text-sm font-semibold text-owner">생활 가이드 · 서울 · 강아지</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        강아지 유치원과 낮 돌봄 : 서울 직장인 보호자를 위한 선택 가이드
      </h1>
      <Image
        src="/blog/seoul-dog-daycare-guide.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        아침에 현관문을 닫을 때 강아지 눈빛이 마음에 걸리는 보호자가 많습니다. 출퇴근 시간까지 더하면
        강아지가 혼자 보내는 시간은 생각보다 깁니다. 서울에는 강아지 유치원부터 산책 도우미, 방문
        펫시터까지 낮 동안 강아지를 돌봐 줄 방법이 여럿 있습니다. 이 글에서는 각각이 어떤 강아지에게
        맞는지, 비용은 무엇으로 정해지는지, 고르기 전에 무엇을 확인해야 하는지 정리했습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        먼저, 우리 강아지는 혼자 있는 시간을 어떻게 보내나요?
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        어떤 돌봄이 필요한지는 강아지에 따라 다릅니다. 혼자서도 잘 자는 강아지라면 점심때 한 번의
        산책만으로 충분할 수 있습니다. 반대로 문 앞에서 오래 짖거나, 물건을 물어뜯거나, 실수를 자주 한다면
        혼자 있는 시간이 힘들다는 신호일 수 있습니다. 홈캠이 있다면 평일 하루를 녹화해서 강아지가 언제
        불안해하는지 살펴보세요. 그 시간에 맞춰 돌봄을 넣으면 됩니다. 분리불안이 심해 보이면 돌봄을
        정하기 전에 동물병원이나 행동 전문가와 먼저 상담하는 것이 좋습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">낮 돌봄, 네 가지 방법</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {OPTIONS.map((f) => (
          <div key={f.t} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 leading-relaxed text-ink-muted">
        한 가지만 고를 필요는 없습니다. 활동적인 날은 유치원, 비 오는 날이나 강아지가 피곤해 보이는 날은
        산책 도우미나 짧은 방문으로 바꾸는 식으로 섞어 쓰는 보호자도 많습니다. 며칠씩 집을 비울 때의
        선택지는{" "}
        <Link href="/blog/seoul-dog-boarding-guide" className="font-semibold text-owner underline">
          서울 강아지 맡기는 곳 : 애견호텔·위탁·방문 펫시터 비교
        </Link>
        에서 따로 다뤘습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        강아지 유치원 비용은 무엇으로 정해질까
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        강아지 유치원의 한 달 비용은 곳마다 크게 다르기 때문에, 이 글에서는 금액을 적지 않습니다. 대신
        견적을 비교할 때 차이를 만드는 요소를 알아 두면 좋습니다. 주 몇 회 가는지, 반나절인지 종일인지,
        집 앞까지 데리러 오는 픽업이 포함되는지, 목욕·미용·교육 프로그램이 들어 있는지, 늦게 데려갈 때
        추가 요금이 있는지에 따라 총액이 달라집니다. 산책 도우미나 방문 펫시터는 보통 한 번에 걸리는
        시간과 횟수로 정해집니다. 견적을 받을 때 무엇이 포함되는지를 같은 기준으로 맞춰 보면 비교가 훨씬
        쉬워집니다. 자세한 방법은{" "}
        <Link href="/blog/seoul-dog-boarding-cost" className="font-semibold text-owner underline">
          강아지 맡기는 비용, 무엇으로 정해질까
        </Link>
        에 정리해 두었습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        유치원을 고르기 전에 확인할 여섯 가지
      </h2>
      <ul className="mt-4 space-y-2">
        {CHECK.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        가능하면 강아지와 함께 미리 방문해 보세요. 문을 열었을 때 강아지들이 편안해 보이는지, 돌보는
        사람이 강아지 이름을 부르며 대하는지 잠깐만 봐도 많은 것을 알 수 있습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        산책 도우미나 방문 펫시터를 부를 때
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        집으로 오는 돌봄은 처음 만나는 날이 중요합니다. 보호자가 있을 때 한 번 만나서 강아지와 인사하고,
        산책 코스와 하네스 채우는 법, 배변 습관, 무서워하는 것(오토바이, 큰 개, 계단 등)을 함께
        확인하세요. 현관 비밀번호나 열쇠를 어떻게 전달하고 돌려받을지도 미리 정해 둡니다. 겨울에는 해가
        일찍 지고 길이 미끄러우니, 점심 무렵 산책을 부탁하는 편이 강아지에게도 편합니다. 산책이 끝나면
        사진 한 장과 짧은 메모를 받기로 해 두면 회사에서도 마음이 놓입니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        HoPetSit으로 동네에서 낮 돌봄 찾기
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit은 강아지 유치원이 아니라, 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다.
        무료로 요청을 올리면서 원하는 요일과 시간, 강아지의 성격을 적어 두면, 근처 펫시터가 각자 정한
        요금으로 답장합니다. 메시지로 궁금한 것을 물어본 뒤에 정하면 되고, 확정하기 전에 총액을 먼저
        확인할 수 있습니다. 집과 가까운 곳에서 찾고 싶다면{" "}
        <Link href="/pet-sitting-korea/seoul#districts" className="font-semibold text-owner underline">
          서울 25개 구별 정보
        </Link>
        에서 내가 사는 구를 먼저 확인해 보세요.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">자주 묻는 질문</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">혼자 있는 시간을 조금 짧게</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          요청은 무료입니다. 근처 펫시터·산책 도우미의 답장을 받아 보고, 궁금한 것을 물어본 뒤에 정하면 됩니다.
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

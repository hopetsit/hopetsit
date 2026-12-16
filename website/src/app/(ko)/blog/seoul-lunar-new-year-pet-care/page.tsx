import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 16/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet prévu dans sujets_4poles.md (명절, 설날), écrit avant la
// période de recherche de janvier ; répond aussi à « 방문 펫시터 » et « 반려동물 돌봄 서비스 »
// (Search Console, Corée). AUCUN chiffre d'activité, prix ni avis.
const URL = "https://www.hopetsit.com/blog/seoul-lunar-new-year-pet-care";
const IMG = "https://www.hopetsit.com/blog/seoul-lunar-new-year-pet-care.jpg";
const TITLE = "설 연휴 강아지·고양이 맡기기 : 서울에서 미리 준비할 것";
const DESCRIPTION =
  "설 연휴 고향에 내려갈 때 강아지와 고양이는 어떻게 할까요? 함께 이동하기, 방문 펫시터, 위탁, 애견호텔 비교와 연휴 전 준비 순서, 동물병원 휴진 대비, 명절 음식 주의점을 정리했습니다.";
const COVER_ALT = "반려동물 사진, 설 연휴 강아지·고양이 맡기기 가이드 표지";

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
    q: "설 연휴 펫시터는 언제부터 찾아야 하나요?",
    a: "고향에 가는 날짜가 정해졌다면 바로 찾는 것이 좋습니다. 명절에는 같은 날짜에 부탁하려는 사람이 몰리기 때문에, 일찍 알아볼수록 직접 만나 보고 고를 여유가 생깁니다.",
  },
  {
    q: "고양이를 연휴 내내 혼자 두어도 될까요?",
    a: "자동 급식기가 있더라도 하루에 한 번은 사람이 들러 보는 편이 안전합니다. 물이 엎질러지지 않았는지, 화장실을 쓰고 있는지, 밥을 먹었는지는 직접 봐야 알 수 있습니다.",
  },
  {
    q: "명절에는 요금이 더 비싼가요?",
    a: "정해진 요금은 없습니다. 펫시터마다 요금을 직접 정하고, 명절에 대한 기준도 서로 다릅니다. HoPetSit에서는 확정하기 전에 총액을 확인할 수 있으니 날짜와 방문 횟수를 정확히 적어 문의하세요.",
  },
  {
    q: "기차나 고속버스에 강아지를 태울 수 있나요?",
    a: "작은 반려동물을 이동장에 넣어 타는 조건으로 허용하는 경우가 많지만, 크기와 무게, 필요한 서류는 회사마다 다릅니다. 예매하기 전에 이용할 철도나 버스 회사의 최신 규정을 확인하세요.",
  },
];

const OPTIONS = [
  {
    t: "함께 고향에 가기",
    d: "차로 이동하고, 도착한 집에 조용히 쉴 방이 있다면 좋은 방법입니다. 낯선 사람이 많은 자리를 힘들어하거나 차멀미가 심한 아이에게는 오히려 부담이 될 수 있습니다.",
  },
  {
    t: "방문 펫시터",
    d: "펫시터가 집으로 와서 밥과 물, 화장실, 놀이, 짧은 산책을 챙깁니다. 환경이 바뀌면 힘들어하는 고양이나 혼자 있는 데 익숙한 성견에게 잘 맞습니다.",
  },
  {
    t: "펫시터 집에 위탁",
    d: "강아지가 며칠 동안 펫시터의 집에서 지냅니다. 혼자 있는 시간이 짧고 산책 리듬을 지키기 쉽습니다. 그 집에 다른 동물이나 아이가 있는지 꼭 물어보세요.",
  },
  {
    t: "애견호텔",
    d: "시설에서 여러 마리를 함께 돌봅니다. 연휴에는 밤에도 사람이 있는지, 산책은 하는지, 어떤 접종 증명이 필요한지 예약 전에 확인하세요.",
  },
];

const TIMELINE = [
  "일정이 정해지면 바로 : 펫시터나 애견호텔에 문의합니다. 늦을수록 고를 수 있는 폭이 좁아집니다.",
  "몇 주 전 : 펫시터와 직접 만나 봅니다. 가능하면 연휴 전에 짧은 돌봄을 한 번 부탁해 서로 익숙해질 시간을 주세요.",
  "일주일 전 : 사료, 간식, 배변 패드, 모래를 넉넉히 사 둡니다. 연휴에는 택배와 가게가 쉬는 곳이 많습니다.",
  "며칠 전 : 먹는 약의 남은 양을 확인하고, 부족하면 동물병원이 쉬기 전에 받아 둡니다.",
  "떠나기 전날 : 밥 양과 시간, 산책 코스, 비상 연락처를 한 장에 적어 펫시터에게 보냅니다.",
];

const FOOD = [
  "전과 잡채 : 파, 양파, 마늘이 들어간 음식은 강아지와 고양이 모두에게 위험합니다.",
  "갈비와 생선 : 익힌 뼈와 가시는 날카롭게 부서져 목이나 장을 다치게 할 수 있습니다.",
  "떡 : 끈적해서 목에 걸리기 쉽습니다. 낮은 상 위에 두지 마세요.",
  "선물 세트와 간식 : 포도, 초콜릿, 자일리톨이 든 껌과 과자는 닿지 않는 곳에 보관하세요.",
  "현관문 : 손님이 드나들 때 뛰쳐나가기 쉽습니다. 잠시 다른 방에 두거나 안전문을 쓰세요.",
];

export default function ArticleSeoulLunarNewYearPetCare() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ko-KR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-16",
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
        <p>생활 가이드 · 서울 · 설 연휴</p>
        <h1>설 연휴 강아지·고양이 맡기기&nbsp;: 서울에서 미리 준비할 것</h1>
      </header>
      <Image
        src="/blog/seoul-lunar-new-year-pet-care.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        설 연휴가 다가오면 서울의 많은 보호자가 같은 고민을 합니다. 고향에 데려갈까, 집에 두고 누군가에게 부탁할까. 며칠씩 집을
        비우는 사람이 한꺼번에 늘어나는 때라 애견호텔도 펫시터도 자리가 빨리 찹니다. 이 글에서는 함께 내려가는 경우와 맡기는
        경우를 비교하고, 연휴 몇 주 전부터 무엇을 준비하면 좋은지 순서대로 정리했습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">데려갈까, 맡길까 : 네 가지 방법 비교</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {OPTIONS.map((f) => (
          <div key={f.t} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 leading-relaxed text-ink-muted">
        강아지를 맡길 곳을 더 자세히 비교하고 싶다면{" "}
        <Link href="/blog/seoul-dog-boarding-guide" className="font-semibold text-owner underline">
          서울 강아지 맡기는 곳 비교
        </Link>
        를, 고양이와 산다면{" "}
        <Link href="/blog/seoul-cat-sitter-guide" className="font-semibold text-owner underline">
          방문 캣시터와 탁묘 비교
        </Link>
        를 함께 읽어 보세요.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">우리 아이에게는 어떤 방법이 맞을까</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        기준은 거리보다 성격입니다. 평소에 차를 잘 타고 처음 보는 사람에게도 먼저 다가가는 강아지라면 함께 가는 길이 즐거울 수
        있습니다. 반대로 초인종 소리에 놀라고 손님이 오면 숨는 아이라면, 친척이 모이는 집보다 익숙한 내 집이 편합니다. 노령견이나
        노령묘, 약을 먹는 아이는 이동 시간과 돌봄 방식을 먼저 동물병원과 상의하세요. 집에 남는다면 하루에 몇 번 들러야 하는지도
        함께 정해 두는 것이 좋습니다. 고양이는 하루 한 번의 방문으로 충분한 경우가 많지만, 강아지는 산책과 배변 때문에 하루 여러
        번의 방문이나 함께 자는 돌봄이 필요합니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">연휴 전 준비, 이 순서로</h2>
      <ul className="mt-4 space-y-2">
        {TIMELINE.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">연휴에 여는 동물병원을 미리 찾아 두세요</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        명절에는 다니던 동물병원이 쉬는 경우가 많습니다. 떠나기 전에 병원의 휴진일을 물어보고, 집에서 갈 수 있는 24시간 병원이나
        연휴에 진료하는 병원을 두 곳 정도 적어 두세요. 연휴 진료 시간은 평소와 다를 수 있으니 출발 직전에 전화로 한 번 더 확인하는
        것이 안전합니다. 펫시터에게는 병원 이름과 전화번호뿐 아니라, 보호자와 연락이 닿지 않을 때 어디까지 치료를 맡겨도 되는지도
        글로 남겨 두세요. 사는 구의 정보는{" "}
        <Link href="/pet-sitting-korea/seoul#districts" className="font-semibold text-owner underline">
          서울 25개 구별 안내
        </Link>
        에서 확인할 수 있습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">명절 음식과 손님, 이것만은 조심하세요</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        함께 고향에 가거나 집에 손님이 온다면 평소보다 사고가 나기 쉽습니다. 귀엽다고 음식을 건네는 친척이 있을 수 있으니, 먹이면
        안 되는 것을 미리 이야기해 두세요. 위험한 음식을 먹은 것 같다면 증상을 기다리지 말고 바로 동물병원에 전화하세요.
      </p>
      <ul className="mt-4 space-y-2">
        {FOOD.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">함께 이동한다면</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        차에서는 이동장이나 반려동물용 안전벨트를 쓰고, 무릎 위에 안고 타지 마세요. 귀성길은 평소보다 오래 걸리니 출발 직전에
        많이 먹이지 말고, 쉴 때마다 물을 주고 짧게 걷게 해 주세요. 휴게소에서는 차 문을 열기 전에 먼저 리드줄을 채워야 합니다. 낯선
        곳에서 잃어버리는 일에 대비해 인식표와 동물등록 정보의 전화번호가 지금 쓰는 번호인지도 확인하세요.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSit으로 연휴 돌봄 부탁하기</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. 무료로 요청을 올리면서 집을 비우는 날짜와 원하는
        방식(방문 돌봄, 위탁, 산책), 아이의 성격을 적어 두면 근처 펫시터가 각자 정한 요금으로 답장합니다. 메시지로 궁금한 것을
        물어보고 직접 만나 본 뒤에 정할 수 있고, 확정하기 전에 총액을 먼저 확인할 수 있습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">자주 묻는 질문</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">설 연휴, 미리 부탁해 두세요</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          요청은 무료입니다. 근처 펫시터의 답장을 받아 보고, 궁금한 것을 물어본 뒤에 정하면 됩니다.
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

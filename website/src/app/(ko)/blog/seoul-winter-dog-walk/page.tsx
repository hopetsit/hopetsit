import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 09/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet : « 반려견 산책 » (10e place, Corée, 28 j) et « 반려동물 산책 »
// arrivent sur le guide général qui ne parle pas de l'hiver ; sujet prévu dans sujets_4poles.md
// (겨울철 서울 반려견 산책: 추위와 제설제), de saison en décembre. AUCUN chiffre ni prix inventé.
// Relié au pilier /pet-sitting-korea/seoul, au guide « 낮 돌봄 » et au recrutement.
const URL = "https://www.hopetsit.com/blog/seoul-winter-dog-walk";
const IMG = "https://www.hopetsit.com/blog/seoul-winter-dog-walk.jpg";
const TITLE = "겨울철 강아지 산책 : 서울에서 추위와 제설제로부터 발을 지키는 법";
const DESCRIPTION =
  "서울의 겨울, 강아지 산책은 언제 얼마나 해야 할까요? 추위에 약한 강아지 알아보는 법, 제설제(염화칼슘)로부터 발바닥 지키기, 산책 후 관리, 산책을 부탁할 때 전할 것을 정리했습니다.";
const COVER_ALT = "강아지 사진, 겨울철 서울 강아지 산책 가이드 표지";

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
    q: "겨울에는 산책을 쉬어도 되나요?",
    a: "추운 날에도 대부분의 강아지에게는 바깥 산책이 필요합니다. 냄새를 맡고 배변을 하는 시간이 하루의 큰 즐거움이기 때문입니다. 아주 추운 날이나 길이 얼어붙은 날에는 산책을 짧게 여러 번으로 나누고, 집 안 놀이로 나머지 활동량을 채워 주세요.",
  },
  {
    q: "강아지 옷과 신발은 꼭 필요한가요?",
    a: "모든 강아지에게 필요한 것은 아닙니다. 털이 짧거나 몸집이 작은 강아지, 노견, 어린 강아지는 옷이 도움이 될 때가 많습니다. 신발은 제설제가 많이 뿌려진 길에서 발을 지켜 주지만, 처음에는 불편해하는 강아지가 많으니 집 안에서 짧게 신겨 보며 천천히 익숙해지게 하세요.",
  },
  {
    q: "산책 후 발을 핥는데 괜찮을까요?",
    a: "제설제가 묻은 발을 핥지 않도록 산책 후 바로 미지근한 물로 발바닥과 발가락 사이를 씻고 잘 말려 주세요. 발바닥이 빨갛거나 갈라져 있거나, 강아지가 계속 발을 핥고 절뚝거린다면 동물병원에 문의하세요.",
  },
  {
    q: "HoPetSit에서 겨울 산책을 부탁할 수 있나요?",
    a: "네. HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. 무료로 요청을 올리면서 원하는 시간과 강아지의 겨울 습관(옷, 신발, 피해야 할 길)을 적으면, 근처 펫시터가 각자 정한 요금으로 답장합니다. 확정하기 전에 총액을 먼저 확인할 수 있습니다.",
  },
];

const SIGNS = [
  "산책 중에 자꾸 멈춰 서거나 발을 들고 서 있습니다.",
  "몸을 떨거나, 꼬리를 말고 등을 구부린 채 걷습니다.",
  "평소보다 빨리 집 쪽으로 방향을 돌리려고 합니다.",
  "발바닥을 자주 핥거나, 걷다가 절뚝거립니다.",
];

const AFTER = [
  "현관에 수건과 미지근한 물을 준비해 두고, 들어오자마자 발을 씻습니다.",
  "발가락 사이까지 물기를 꼼꼼히 닦아 말립니다. 젖은 털은 쉽게 차가워집니다.",
  "배와 다리에 묻은 눈과 제설제도 젖은 수건으로 닦아 줍니다.",
  "발바닥이 건조해 보이면 동물병원에서 권하는 강아지용 보습제를 바릅니다.",
  "산책 뒤에는 따뜻한 자리에서 쉬게 하고, 물을 충분히 마시는지 봐 주세요.",
];

export default function ArticleSeoulWinterDogWalk() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ko-KR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-09",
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
        겨울철 강아지 산책 : 서울에서 추위와 제설제로부터 발을 지키는 법
      </h1>
      <Image
        src="/blog/seoul-winter-dog-walk.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        서울의 겨울은 바람이 차고, 눈이 오면 인도와 아파트 단지 길에 제설제가 뿌려집니다. 그래도
        강아지에게 산책은 겨울에도 빼놓을 수 없는 시간입니다. 냄새를 맡고, 배변을 하고, 바깥 공기를
        쐬는 것만으로도 하루가 달라지니까요. 이 글에서는 추운 날 산책 시간을 정하는 법, 추위에 약한
        강아지를 알아보는 법, 제설제로부터 발바닥을 지키는 법, 그리고 산책을 다른 사람에게 부탁할 때
        전해야 할 것을 정리했습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        겨울에는 언제, 얼마나 걸을까
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        겨울 산책은 해가 있는 시간이 가장 편합니다. 이른 아침과 해가 진 뒤에는 기온이 더 내려가고 길이
        얼어 미끄럽기 쉽습니다. 출근 전과 퇴근 후밖에 시간이 없다면 아침·저녁 산책은 짧게 하고, 주말
        낮에 조금 길게 걷는 식으로 나눠 보세요. 한 번에 오래 걷기보다 짧게 자주 나가는 편이 체온을
        지키기 쉽습니다. 바깥에서 부족한 활동량은 노즈워크나 장난감 놀이처럼 집 안에서 머리를 쓰는
        놀이로 채울 수 있습니다. 미세먼지가 심한 날에도 같은 방법이 도움이 됩니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        우리 강아지는 추위에 강할까, 약할까
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        추위를 느끼는 정도는 강아지마다 다릅니다. 이중모를 가진 큰 강아지는 눈밭을 좋아하기도 하지만,
        털이 짧거나 몸집이 작은 강아지, 노견과 어린 강아지, 마른 강아지는 금방 추위를 탑니다. 지병이
        있는 강아지라면 겨울 산책 시간을 먼저 동물병원과 상의하세요. 산책 중에 아래와 같은 모습이 보이면
        추위가 힘들다는 신호일 수 있으니 바로 집으로 돌아가는 것이 좋습니다.
      </p>
      <ul className="mt-4 space-y-2">
        {SIGNS.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        제설제(염화칼슘)로부터 발바닥 지키기
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        눈이 온 뒤 길에 뿌려지는 제설제는 강아지 발바닥을 건조하게 하고, 갈라진 곳이 있으면 따갑게 할 수
        있습니다. 발에 묻은 채로 집에 와서 핥으면 입으로 들어가기도 합니다. 눈이 온 날에는 제설제가 하얗게
        남아 있는 인도 가장자리와 아파트 입구 계단을 피하고, 가능하면 흙길이나 잔디가 있는 공원 길을
        골라 걸어 보세요. 강아지 신발이나 발바닥 보호 크림도 방법이지만, 어떤 방법을 쓰든 집에 돌아와서
        씻는 것이 가장 중요합니다. 발가락 사이 털이 길면 눈이 뭉쳐 얼음 덩어리가 되기 쉬우니, 겨울에는
        짧게 정리해 두는 것도 도움이 됩니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">산책 후 5분 관리</h2>
      <ul className="mt-4 space-y-2">
        {AFTER.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        어두운 시간에 걸어야 한다면 반사 띠가 있는 하네스나 작은 불빛을 달아 주세요. 겨울에는 해가 일찍
        지고, 차와 자전거가 강아지를 늦게 알아볼 수 있습니다. 얼음 위에서는 리드줄을 평소보다 짧게 잡고
        천천히 걷는 것이 보호자에게도 안전합니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        바쁜 날, 겨울 산책을 부탁할 때 전할 것
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        야근이 잦거나 연말 모임이 많은 달에는 산책 도우미에게 낮 산책을 부탁하는 보호자도 많습니다.
        처음 만나는 날에는 강아지 옷과 신발을 어떻게 입히는지, 피해야 할 길(제설제가 많은 곳, 얼음이 잘
        어는 언덕), 산책 후 발 씻는 법과 수건 위치를 함께 확인하세요. 산책이 끝나면 사진 한 장과 짧은
        메모를 받기로 해 두면 회사에서도 마음이 놓입니다. 출근하는 동안의 돌봄 방법을 비교하고 싶다면{" "}
        <Link href="/blog/seoul-dog-daycare-guide" className="font-semibold text-owner underline">
          강아지 유치원과 낮 돌봄 가이드
        </Link>
        를, 며칠 집을 비울 때는{" "}
        <Link href="/blog/seoul-dog-boarding-guide" className="font-semibold text-owner underline">
          서울 강아지 맡기는 곳 비교
        </Link>
        를 참고해 보세요.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        HoPetSit으로 동네 산책 도우미 찾기
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. 무료로 요청을 올리면서
        원하는 요일과 시간, 강아지의 겨울 습관을 적어 두면, 근처 펫시터가 각자 정한 요금으로 답장합니다.
        메시지로 궁금한 것을 물어본 뒤에 정하면 되고, 확정하기 전에 총액을 먼저 확인할 수 있습니다. 집과
        가까운 곳에서 찾고 싶다면{" "}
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
        <h2 className="font-display text-2xl font-extrabold text-ink">추운 날에도 즐거운 산책을</h2>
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

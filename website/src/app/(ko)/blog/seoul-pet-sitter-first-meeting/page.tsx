import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 23/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la Search Console (Corée, 28 j) : « 펫시터 » (55 aff.,
// 7e-8e place, 0 clic), « 방문 펫시터 », « 펫시팅 », « 펫 시터 비용 » : aucun article ne dit comment
// se passe la PREMIÈRE fois (rencontre avant de réserver, questions, préparation de la maison).
// Vrai dans l'app (ETAT_APP.md, 675) : rencontre gratuite avant de réserver, proposée dans la
// conversation (lieu public conseillé, sans l'affirmer obligatoire : BOB prépare « chez moi ») ; gardiens proches avec prix total ; réservation directe.
// AUCUN chiffre d'activité, prix ni avis.
const URL = "https://www.hopetsit.com/blog/seoul-pet-sitter-first-meeting";
const IMG = "https://www.hopetsit.com/blog/seoul-pet-sitter-first-meeting.jpg";
const TITLE = "펫시터 처음 부를 때 : 사전 만남에서 확인할 것과 집 준비";
const DESCRIPTION =
  "펫시터를 처음 이용하는 서울 보호자를 위한 안내입니다. 예약 전 사전 만남에서 물어볼 질문, 우리 아이 반응 보는 법, 방문 돌봄 전 집 준비와 전달 메모, 첫 돌봄을 짧게 시작하는 방법을 정리했습니다.";
const COVER_ALT = "반려동물 사진, 펫시터 처음 부를 때 사전 만남 가이드 표지";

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
    q: "사전 만남은 꼭 해야 하나요?",
    a: "의무는 아니지만 처음 맡기는 펫시터라면 권합니다. 글과 사진만으로는 알 수 없는 것, 예를 들어 우리 아이가 그 사람 앞에서 편안해하는지는 직접 만나 봐야 알 수 있습니다.",
  },
  {
    q: "사전 만남에도 비용이 드나요?",
    a: "HoPetSit에서는 예약 전 만남이 무료입니다. 대화창에서 날짜와 시간, 만날 장소를 제안하고 상대가 수락하면 약속이 잡힙니다. 처음 만나는 자리라면 공원처럼 누구나 드나드는 공개된 곳을 권합니다.",
  },
  {
    q: "만나 보고 마음에 들지 않으면 거절해도 되나요?",
    a: "됩니다. 만남은 서로 맞는지 확인하는 자리이고, 만났다고 해서 예약해야 하는 것은 아닙니다. 정중하게 알리고 다른 펫시터를 찾아보세요.",
  },
  {
    q: "고양이도 사전 만남이 필요한가요?",
    a: "고양이는 밖에서 만나기 어렵습니다. 보호자가 먼저 펫시터를 만나 고양이의 성격과 돌봄 방법을 충분히 이야기하고, 사진과 영상으로 아이를 소개해 주세요. 첫 방문 돌봄은 짧은 일정으로 시작하면 좋습니다.",
  },
];

const QUESTIONS = [
  {
    t: "경험과 돌봄 방식",
    d: "비슷한 크기나 성격의 아이를 돌본 적이 있는지, 한 번에 몇 마리까지 맡는지, 다른 동물이나 어린아이와 함께 지내는지 물어보세요.",
  },
  {
    t: "하루 일과",
    d: "산책은 하루 몇 번, 얼마나 하는지, 밥과 간식은 어떻게 챙기는지, 혼자 두는 시간이 있는지 구체적으로 확인하세요.",
  },
  {
    t: "소식 전하는 방법",
    d: "사진과 메시지를 하루에 몇 번 보내 줄 수 있는지 미리 정해 두면 떨어져 있는 동안 마음이 놓입니다.",
  },
  {
    t: "아프거나 다쳤을 때",
    d: "어느 동물병원으로 갈지, 보호자와 연락이 닿지 않으면 어디까지 결정해도 되는지 만나서 합의해 두세요.",
  },
];

const WATCH = [
  "아이에게 먼저 손을 뻗지 않고, 냄새를 맡으며 다가올 때까지 기다려 주는지 봅니다.",
  "보호자의 설명을 끝까지 듣고, 약이나 알레르기처럼 중요한 내용을 다시 확인하는지 봅니다.",
  "함께 몇 분 걸어 보세요. 리드줄을 편하게 잡는지, 다른 개나 자전거가 지나갈 때 어떻게 하는지 알 수 있습니다.",
  "아이가 긴장하면 억지로 만지게 하지 마세요. 첫 만남에 낯을 가리는 것은 자연스럽습니다. 시간이 지나며 풀리는지가 중요합니다.",
];

const HOME = [
  "출입 방법 : 공동현관과 현관 비밀번호, 열쇠를 언제 어떻게 주고받을지 정합니다. 돌봄이 끝나면 비밀번호를 바꾸는 것도 방법입니다.",
  "물건 위치 : 사료, 간식, 배변 패드나 모래, 청소 도구, 리드줄과 하네스를 한곳에 모아 둡니다.",
  "밥과 약 : 한 끼 양과 시간, 먹이면 안 되는 것, 약 먹이는 방법을 종이 한 장에 적습니다.",
  "집 안 규칙 : 들어가면 안 되는 방, 창문과 베란다 문, 현관에서 뛰쳐나가는 버릇이 있는지 알려 줍니다.",
  "비상 연락처 : 보호자 번호, 가까이 사는 가족이나 지인, 다니는 동물병원 이름과 전화번호를 남깁니다.",
];

export default function ArticleSeoulPetSitterFirstMeeting() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ko-KR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-23",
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
        <p>생활 가이드 · 서울 · 펫시터</p>
        <h1>펫시터 처음 부를 때&nbsp;: 사전 만남에서 확인할 것과 집 준비</h1>
      </header>
      <Image
        src="/blog/seoul-pet-sitter-first-meeting.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        펫시터를 처음 이용하려고 하면 요금보다 먼저 걱정되는 것이 있습니다. 처음 보는 사람에게 우리 아이를, 때로는 집 열쇠까지
        맡겨도 될까 하는 마음입니다. 이 걱정을 가장 많이 덜어 주는 것이 예약 전에 한 번 만나 보는 사전 만남입니다. 이 글에서는
        서울에서 펫시터를 처음 부르는 보호자가 만남에서 무엇을 묻고 무엇을 보면 좋은지, 방문 돌봄 전에 집에서 무엇을 준비하면
        되는지 순서대로 정리했습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">사전 만남, 왜 하는 걸까요</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        프로필과 후기는 좋은 출발점이지만, 우리 아이와 맞는지는 알려 주지 않습니다. 활발한 강아지를 잘 다루는 사람이 겁 많은
        아이에게도 잘 맞는 것은 아닙니다. 십 분만 함께 있어 봐도 말투와 손길, 아이를 대하는 속도가 보입니다. 펫시터에게도
        도움이 됩니다. 아이의 성격과 버릇을 직접 보고 나면 돌봄 첫날에 서로 덜 당황합니다. 펫시터의 종류와 고르는 기준부터
        알고 싶다면{" "}
        <Link href="/blog/seoul-pet-sitter-guide" className="font-semibold text-owner underline">
          서울 펫시터·반려견 산책 가이드
        </Link>
        를 먼저 읽어 보세요.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">어디서, 어떻게 만날까</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        강아지라면 평소 산책하는 동네 공원이나 산책로가 좋습니다. 익숙한 곳에서는 아이가 덜 긴장하고, 함께 걸어 보기도
        쉽습니다. 사람이 너무 붐비는 시간은 피하고, 이십 분에서 삼십 분 정도면 충분합니다. 처음 만나는 사이이니 공개된
        장소에서 만나는 편이 보호자와 펫시터 모두에게 편안합니다. 방문 돌봄을 맡길 예정이라 집 안을 보여 주고 싶다면, 서로
        확인을 마치고 예약한 뒤 첫 방문 때 함께 둘러보며 설명해도 늦지 않습니다. 사는 구의 산책 정보는{" "}
        <Link href="/pet-sitting-korea/seoul#districts" className="font-semibold text-owner underline">
          서울 25개 구별 안내
        </Link>
        에서 볼 수 있습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">만나서 꼭 물어볼 네 가지</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {QUESTIONS.map((f) => (
          <div key={f.t} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">말보다 행동 : 만남에서 지켜볼 것</h2>
      <ul className="mt-4 space-y-2">
        {WATCH.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">보호자가 먼저 알려 줄 것</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        좋은 점만 이야기하고 싶은 마음이 들지만, 돌봄에 필요한 것은 솔직한 정보입니다. 다른 개를 보면 짖는지, 천둥이나 초인종
        소리를 무서워하는지, 분리불안이 있는지, 입질을 한 적이 있는지 숨기지 말고 이야기하세요. 먹는 약과 알레르기, 최근에
        아팠던 일도 알려 주세요. 미리 알면 펫시터가 대비할 수 있고, 감당하기 어렵다고 판단하면 솔직하게 말해 줄 수 있습니다.
        그것도 좋은 결과입니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">방문 돌봄 전, 집에서 준비할 것</h2>
      <ul className="mt-4 space-y-2">
        {HOME.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 leading-relaxed text-ink-muted">
        고양이와 산다면 숨는 장소와 화장실 청소 방법까지 적어 두면 좋습니다. 자세한 내용은{" "}
        <Link href="/blog/seoul-cat-sitter-guide" className="font-semibold text-owner underline">
          방문 캣시터와 탁묘 비교
        </Link>
        에 정리했습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">첫 돌봄은 짧게 시작하세요</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        긴 여행을 앞두고 있더라도 첫 돌봄은 한 번의 산책이나 반나절처럼 짧은 일정으로 시작해 보세요. 아이가 돌아와서 밥을
        잘 먹는지, 평소처럼 자는지 보면 맞는 사람인지 알 수 있습니다. 펫시터가 보내 준 사진과 메시지가 약속한 만큼 왔는지도
        확인하세요. 한 번 잘 맞은 펫시터에게 계속 맡기면 아이도 보호자도 훨씬 편해집니다. 요금이 어떻게 정해지는지는{" "}
        <Link href="/blog/seoul-dog-boarding-cost" className="font-semibold text-owner underline">
          강아지 맡기는 비용 가이드
        </Link>
        에서 확인할 수 있습니다.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSit에서 만나 보고 예약하기</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit은 보호자와 동네의 펫시터·산책 도우미를 이어 주는 서비스입니다. 앱에서 근처 펫시터와 산책 도우미를 총액과 함께
        살펴보고 바로 예약을 요청할 수 있고, 무료로 요청을 올려 답장을 받아 볼 수도 있습니다. 예약하기 전에는 대화창에서 무료
        사전 만남을 제안할 수 있습니다. 날짜와 시간, 만날 장소를 정해 보내면 상대가 수락하거나 다른 시간을 이야기합니다.
        만나 본 뒤에 예약할지 말지는 보호자가 정하고, 확정하기 전에 총액을 먼저 확인할 수 있습니다.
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
        <h2 className="font-display text-2xl font-extrabold text-ink">먼저 만나 보고 정하세요</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          요청은 무료입니다. 근처 펫시터의 답장을 받아 보고, 만나서 궁금한 것을 물어본 뒤에 정하면 됩니다.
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

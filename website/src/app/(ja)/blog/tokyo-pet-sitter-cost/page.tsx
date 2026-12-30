import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 30/12/2026 (GUS, mercredi) — article ja de la semaine (règle de Daniel du 01/11), avec sa propre image.
// Sujet choisi par la Search Console (Japon, 28 j) : « ペットシッター 東京 » et variantes (58 aff., 16e-20e), « ペットホテル 安い »,
// « ペット 料金 » ; en Corée, l'article équivalent sur le prix est le mieux placé des articles coréens (3e-4e place, 2 clics).
// Aucun article ja n'explique de quoi dépend le prix. AUCUN montant, chiffre d'activité ni avis.
// En japonais : jamais de retour à la ligne au milieu d'un paragraphe (= espace). « Chez moi » = choix du SITE seulement.
const URL = "https://www.hopetsit.com/blog/tokyo-pet-sitter-cost";
const IMG = "https://www.hopetsit.com/blog/tokyo-pet-sitter-cost.jpg";
const TITLE = "ペットシッターの料金は何で決まる？ 東京で見積もりを比べるポイント";
const DESCRIPTION =
  "ペットシッターの料金は、なぜ人によって違うのでしょう。訪問・散歩・預かりで変わる料金の決まり方、追加料金がかかりやすい場面、東京で見積もりを同じ条件で比べる方法、無理なく費用をおさえるコツをまとめました。";
const COVER_ALT = "ペットの写真、ペットシッターの料金ガイドの表紙";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: "article",
    locale: "ja_JP",
    siteName: "HoPetSit",
    images: [{ url: IMG, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "ペットシッターとペットホテル、どちらが安いですか？",
    a: "一概には言えません。頭数が多いと、一回の訪問でまとめてお世話できる訪問シッターのほうがおさえられることがあります。反対に、一日に何度も訪問が必要な場合は、預かりのほうが合うこともあります。日数、回数、頭数をそろえて、両方の合計を比べてみてください。",
  },
  {
    q: "見積もりの前に、何を伝えればいいですか？",
    a: "日付と時間、ペットの種類と頭数、大きさ、性格、薬の有無、散歩の回数、住んでいる区です。最初にまとめて伝えると、あとから金額が変わりにくくなります。",
  },
  {
    q: "キャンセルしたときの料金はどうなりますか？",
    a: "依頼先によって決まりが違います。いつまでなら無料か、直前の場合はどうなるかを、予約する前に必ず確認してください。",
  },
  {
    q: "安すぎる見積もりは避けたほうがいいですか？",
    a: "安いこと自体は問題ではありません。始めたばかりで料金をおさえている人もいます。含まれる内容、経験、連絡の取り方を聞き、答えがはっきりしているかで判断しましょう。会う前に、サービスの外で全額を送金するよう求められたときは注意してください。",
  },
];

const CARDS = [
  {
    t: "お世話の形",
    d: "自宅への訪問、散歩代行、シッター宅での預かりでは、かかる時間も準備も違います。まず、どの形が必要なのかを決めましょう。",
  },
  {
    t: "時間と回数",
    d: "一回の長さ、一日の回数、日数で変わります。短い訪問を二回にするか、長めの訪問を一回にするかでも合計は違ってきます。",
  },
  {
    t: "ペットの数と大きさ",
    d: "二頭目から追加になることがあります。大型犬や、別々に散歩が必要な犬では、手間の分だけ料金が変わりやすくなります。",
  },
  {
    t: "時期と時間帯",
    d: "年末年始、ゴールデンウィーク、お盆は依頼が集中します。早朝や夜の訪問も、別料金になることがあります。",
  },
];

const EXTRAS = [
  "交通費 : 料金に含まれるのか、別に実費がかかるのか。東京では駅からの距離や駐車場代も確認しておきましょう。",
  "鍵の受け渡し : 事前に鍵を預けるための訪問や、返却のための訪問に料金がかかる場合があります。",
  "薬やケア : 飲み薬、目薬、シニアの介助などは、できるかどうかと追加料金の両方を聞きます。",
  "延長 : 帰りの電車や飛行機が遅れたとき、延長の分をどう計算するのかを決めておきます。",
];

const COMPARE = [
  "条件を一枚にまとめ、同じ文面で全員に送ります。条件が違うと、金額だけを見ても比べられません。",
  "一回いくらではなく、全日程の合計で比べます。交通費と追加料金も入れて計算しましょう。",
  "含まれることを書き出します。ごはん、水の交換、トイレ掃除、遊び、写真の報告までが一回に入っているか。",
  "滞在時間を確認します。同じ「一回」でも、長さが違えば内容も変わります。",
  "仕事として引き受けている人には、第一種動物取扱業の登録があるかを聞きます。",
];

const SAVE = [
  "早めに相談する。日程に余裕があるほど、選べる人が増えます。",
  "近所の人を探す。移動が短ければ、交通費もおさえやすく、急な変更にも対応してもらいやすくなります。",
  "必要な回数を見直す。猫なら一日一回の訪問で足りることもありますが、犬は散歩とトイレの回数を減らさないでください。",
  "合う人に続けて頼む。説明のやり直しがなくなり、ペットも慣れていきます。",
];

export default function ArticleTokyoPetSitterCost() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ja-JP",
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
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>暮らしのガイド · 東京 · ペットシッター</p>
        <h1>{TITLE}</h1>
      </header>
      <Image
        src="/blog/tokyo-pet-sitter-cost.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        {"東京でペットシッターを探し始めると、最初にとまどうのが料金です。同じ「一日」でも金額が違い、何が含まれているのかも書き方がばらばらです。安いと思って頼んだら、交通費や延長の分が加わって予定より高くなった、ということも起こります。この記事では、料金が何で決まるのか、見積もりのどこを見れば公平に比べられるのかを、順番にまとめました。金額はシッターごとに違うため、相場の数字は書いていません。"}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">料金を決める四つの要素</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {CARDS.map((f) => (
          <div key={f.t} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">見落としやすい追加料金</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"見積もりの金額と、最後に支払う金額が違ってしまう原因は、たいてい次の四つです。予約の前に聞いておけば、あとで困ることはほとんどありません。"}
      </p>
      <ul className="mt-4 space-y-2">
        {EXTRAS.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">見積もりを公平に比べる五つの手順</h2>
      <ul className="mt-4 space-y-2">
        {COMPARE.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"登録の確かめ方や、個人に預けるときの約束ごとは、"}
        <Link href="/blog/tokyo-dog-private-sitter" className="font-semibold text-owner underline">犬を個人に預けるときのポイント</Link>
        {"でくわしく説明しています。"}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">例 : 二泊三日の旅行なら、どう頼む？</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"たとえば、猫一匹と暮らしていて二泊三日で出かける場合。出発の日はごはんを用意してから家を出て、二日目に一回、三日目は帰宅の時間しだいで一回、と考えると、必要な訪問の回数が見えてきます。留守番のくわしい準備は、"}
        <Link href="/blog/tokyo-cat-home-visit-sitter" className="font-semibold text-owner underline">猫の留守番と訪問シッター</Link>
        {"をご覧ください。"}
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"犬の場合は、散歩とトイレがあるため、訪問だけで二泊三日を過ごすのは負担になりがちです。シッターの家で預かってもらう形と、一日に何度か来てもらう形の両方で合計を出し、金額だけでなく、ひとりで過ごす時間の長さも並べて比べてみましょう。"}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">無理なく費用をおさえるコツ</h2>
      <ul className="mt-4 space-y-2">
        {SAVE.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"反対に、削らないほうがいいのは、事前の顔合わせです。短い時間でも会っておくと、必要なお世話がはっきりし、余分な依頼を減らせます。聞いておきたいことは"}
        <Link href="/blog/tokyo-pet-sitter-first-meeting" className="font-semibold text-owner underline">ペットシッターとの顔合わせ</Link>
        {"にまとめました。"}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSitなら、合計金額を見てから決められます</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"HoPetSitは、飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。料金はシッターがそれぞれ決めます。App StoreまたはGoogle Playでアプリをダウンロードすると、近くのシッターを合計金額と一緒に見て、そのまま予約を申し込めます。無料で依頼を出し、返事を待つこともできます。"}
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        {"予約の前には、無料で顔合わせができます。公園などの公共の場所のほか、ウェブサイトから提案するときは飼い主の自宅も選べます。自宅の住所は、二人とも顔合わせを承諾したあとにだけ表示されます。お住まいの区の情報は"}
        <Link href="/pet-sitting-japan/tokyo#districts" className="font-semibold text-owner underline">東京23区の案内</Link>
        {"でご確認ください。"}
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">よくある質問</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">まずは合計金額を見てみましょう</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          依頼は無料です。日付とペットの様子を書いて出し、返事をくれたシッターと会ってから決められます。
        </p>
        <Link
          href="/#publier"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          依頼を出す
        </Link>
        <p className="mt-4 text-sm font-bold">
          <Link href="/pet-sitter-japan/tokyo" className="text-owner underline">
            東京でペットシッター・お散歩代行として活動する →
          </Link>
        </p>
      </div>
    </div>
  );
}

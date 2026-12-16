import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 16/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la Search Console (Japon, 28 j) : « 年中無休 動物病院
// 選び方 », « 年中無休で診察可能な動物病院の選定基準 », « 動物病院 祝日 », « 動物病院 費用 »
// tombaient sur l'article du Nouvel An, qui n'y répond qu'en une ligne. AUCUN nom de clinique,
// AUCUN prix. ⚠️ En japonais : jamais de retour à la ligne au milieu d'un paragraphe (= espace).
const URL = "https://www.hopetsit.com/blog/tokyo-holiday-night-vet-guide";
const IMG = "https://www.hopetsit.com/blog/tokyo-holiday-night-vet-guide.jpg";
const TITLE = "年中無休・夜間の動物病院の選び方 : 東京で休日の急病に備える";
const DESCRIPTION =
  "祝日や夜間、年末年始に犬や猫の具合が悪くなったら？東京で年中無休・夜間対応の動物病院を選ぶときの確認点、電話で伝えること、費用と支払い方法、留守中にシッターへ渡すメモをまとめました。";
const COVER_ALT = "ペットの写真、年中無休・夜間の動物病院の選び方ガイドの表紙";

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
    q: "年中無休の動物病院なら、年末年始も必ず開いていますか？",
    a: "そうとは限りません。年中無休と書いてあっても、年末年始は受付時間が短くなったり、急病だけの対応になったりすることがあります。出かける前に電話かホームページで、その年の予定を確認しておきましょう。",
  },
  {
    q: "夜間の動物病院の費用はどのくらいですか？",
    a: "動物病院の料金は病院ごとに決められていて、全国共通の金額はありません。夜間や休日は、通常の診察料に時間外の料金が加わることが多いです。電話をしたときに、診察だけの場合の目安と支払い方法を聞いておくと安心です。",
  },
  {
    q: "様子を見るか、すぐ連れて行くか迷ったら？",
    a: "自分だけで判断せず、まず電話で相談してください。いつから、どんな様子か、何を食べたかを伝えると、すぐ来るべきかどうかを案内してもらえます。呼吸が苦しそうなときや、けいれん、尿が出ないときは待たずに連絡しましょう。",
  },
  {
    q: "シッターに通院を頼めますか？",
    a: "引き受けられるかどうかはシッターによって違います。依頼の段階で、急なときに病院へ連れて行けるか、移動の方法、費用の支払い方を話し合い、メッセージに残しておきましょう。",
  },
];

const TYPES = [
  {
    t: "かかりつけの動物病院",
    d: "これまでの病歴や薬を知っているので、ふだんの相談はここがいちばんです。休診日と、時間外に電話がつながるかどうかを聞いておきましょう。",
  },
  {
    t: "年中無休の動物病院",
    d: "土日や祝日も開いていますが、年末年始だけ時間を短くする病院もあります。夜まで開いているとは限らないので、受付の終了時刻も確認します。",
  },
  {
    t: "夜間・救急の動物病院",
    d: "夜だけ開く病院や、来院前の電話が必要な病院があります。応急の処置をして、翌日かかりつけに引き継ぐ形が一般的です。",
  },
  {
    t: "往診をしている動物病院",
    d: "移動が負担になる高齢の子や、キャリーが苦手な猫に向いています。対応する地域と、急病でも来てもらえるかを先に聞いておきましょう。",
  },
];

const CHECK = [
  "祝日、年末年始、お盆の診療日と受付時間。ホームページの更新日も見ておく。",
  "予約が必要か、急なときはどこに電話すればよいか。",
  "犬と猫以外の動物（うさぎ、鳥、ハムスターなど）も診てもらえるか。",
  "レントゲンや血液検査、入院ができるか。できない場合はどこを紹介してもらえるか。",
  "夜でもタクシーや車で行ける距離か。駐車場があるか、ペットを乗せられるタクシーがあるか。",
  "支払い方法。現金だけか、カードや電子決済も使えるか、加入しているペット保険が窓口で使えるか。",
];

const SIGNS = [
  "呼吸が苦しそう、口を開けて息をしている（猫では特に注意）。",
  "ぐったりして立てない、呼びかけへの反応が弱い。",
  "けいれんを起こした、または繰り返している。",
  "何度も吐く、お腹が張って苦しそうにしている。",
  "トイレに何度も行くのに尿が出ない（オス猫に多いトラブルです）。",
  "チョコレート、ねぎ類、ぶどう、人の薬などを食べてしまった。",
];

const MEMO = [
  "かかりつけの病院と、休日・夜間に行ける病院の名前、電話番号、住所。",
  "診察券の番号、持病、飲んでいる薬、アレルギー、ワクチンの記録。",
  "飼い主と、連絡がつかないときに代わりに判断できる人の電話番号。",
  "どこまでの検査や治療をお願いしてよいか、費用はどう支払うか。",
  "キャリーの置き場所と、入れるときのコツ。",
];

export default function ArticleTokyoHolidayNightVetGuide() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ja-JP",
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
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>暮らしのガイド · 東京 · 動物病院</p>
        <h1>年中無休・夜間の動物病院の選び方&nbsp;: 東京で休日の急病に備える</h1>
      </header>
      <Image
        src="/blog/tokyo-holiday-night-vet-guide.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        犬や猫の体調は、なぜか夜や休みの日に崩れることがあります。かかりつけの動物病院が閉まっているときにあわてて検索しても、どこが本当に診てくれるのかはなかなか分かりません。この記事では、東京で年中無休や夜間対応の動物病院を前もって選んでおくための確認点と、留守中にペットを見てくれる人へ伝えておくことをまとめました。診断の代わりになるものではないので、迷ったときは必ず動物病院に電話で相談してください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">まず知っておきたい、動物病院の四つのタイプ</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {TYPES.map((f) => (
          <div key={f.t} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 leading-relaxed text-ink-muted">
        どれかひとつに決めるのではなく、「ふだんはここ、祝日はここ、夜中はここ」と役割を分けて、二つか三つの病院を控えておくのがおすすめです。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">年中無休の動物病院を選ぶときの確認点</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        急いでいるときは、近さだけで選びがちです。元気なうちに一度電話をするか、健康診断や爪切りで行ってみると、病院の雰囲気や説明の仕方が分かります。次の点を確かめておきましょう。
      </p>
      <ul className="mt-4 space-y-2">
        {CHECK.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        住んでいる区ごとの情報は、<Link href="/pet-sitting-japan/tokyo#districts" className="font-semibold text-owner underline">
          東京23区のエリア別ページ
        </Link>からも探せます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">こんな様子なら、朝まで待たずに電話を</h2>
      <ul className="mt-4 space-y-2">
        {SIGNS.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        吐いたものや便、食べてしまったものの包みは、写真に撮るか袋に入れて持って行くと診察の助けになります。人の薬を飲ませたり、自己判断で吐かせたりするのは危険なので避けてください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">電話で伝えること、持って行くもの</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        電話では、動物の種類と年齢、体重、いつからどんな様子か、持病と飲んでいる薬を短く伝えます。行く前に必ず電話をするのは、受付が終わっていたり、別の急患の対応中だったりすることがあるためです。持ち物は、診察券、ペット保険の保険証、飲んでいる薬やお薬の説明書、ワクチンの記録、そしていつものタオルです。犬は首輪とリードをつけ、猫は洗濯ネットに入れてからキャリーに入れると、待合室での脱走を防ぎやすくなります。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">留守中に預けるなら、シッターに渡すメモ</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        旅行や帰省の間に具合が悪くなったとき、最初に気づくのはシッターです。迷わず動いてもらえるように、次のことを一枚の紙とメッセージの両方で渡しておきましょう。
      </p>
      <ul className="mt-4 space-y-2">
        {MEMO.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        年末年始の預け方と準備は<Link href="/blog/tokyo-new-year-pet-care" className="font-semibold text-owner underline">
          年末年始に犬・猫を預けるには
        </Link>に、高齢の子を長く預ける場合は<Link href="/blog/tokyo-long-trip-pet-care" className="font-semibold text-owner underline">
          海外旅行や長期出張でペットを預けるには
        </Link>に詳しくまとめています。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSitで近所のシッターを探す</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSitは動物病院ではなく、飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。無料で依頼を出し、日付とペットの性格、持病や薬のことを書いておくと、近くのシッターがそれぞれの料金で返事をします。メッセージで急なときの対応を確認し、顔合わせをしてから決められ、確定する前に合計金額も確認できます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">よくある質問</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">留守の間も、見てくれる人がいる安心を</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          依頼は無料です。近くのシッターからの返事を見て、気になることを聞いてから決められます。
        </p>
        <Link
          href="/#publier"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          依頼を出す
        </Link>
        <p className="mt-4 text-sm font-bold">
          <Link href="/pet-sitter-japan/tokyo" className="text-owner underline">
            東京でペットシッターとして活動する →
          </Link>
        </p>
      </div>
    </div>
  );
}

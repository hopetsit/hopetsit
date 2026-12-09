import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 09/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la DEMANDE mesurée (Search Console, Japon, 28 j) :
// « 犬預ける » (23e place), « 犬 預ける » (35e) et « 犬 預かり 個人 » (80e) arrivent sur l'article du
// Nouvel An, qui n'y répond pas. Aucun article n'expliquait comment confier son chien à un
// particulier (シッター個人) à Tokyo. AUCUN prix ni chiffre inventé. Relié au pilier
// /pet-sitting-japan/tokyo, aux guides 散歩代行 / 長期預かり et au recrutement.
const URL = "https://www.hopetsit.com/blog/tokyo-dog-private-sitter";
const IMG = "https://www.hopetsit.com/blog/tokyo-dog-private-sitter.jpg";
const TITLE = "犬を個人に預けるには : 東京で信頼できるシッターを選ぶポイント";
const DESCRIPTION =
  "ペットホテルではなく、個人のシッターに犬を預けたい。東京で個人に預ける方法、ペットホテルとの違い、事前の顔合わせで確認すること、トラブルを防ぐ約束ごとをまとめました。";
const COVER_ALT = "犬の写真、犬を個人に預けるガイドの表紙";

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
    q: "個人のシッターとペットホテル、どちらが安心ですか？",
    a: "犬の性格によります。知らない犬が多い場所や物音で緊張する犬は、自宅や少人数の家庭で過ごすほうが落ち着くことが多いです。一方、ほかの犬と遊ぶのが好きで、スタッフが常にいる環境を望むならペットホテルが合うこともあります。どちらの場合も、事前に一度会って様子を見るのがいちばんの安心材料です。",
  },
  {
    q: "シッターが動物取扱業の登録をしているか確認すべきですか？",
    a: "はい。日本では、ペットシッターやペットの預かりを仕事として行う場合、第一種動物取扱業の登録が必要とされています。登録している人は登録番号を示せるはずなので、気になる場合は遠慮なく聞いてみましょう。",
  },
  {
    q: "料金はどうやって決まりますか？",
    a: "シッターごとに異なるため、この記事では金額を書きません。預ける日数、自宅への訪問か預かりか、散歩の回数、送迎の有無、年末年始などの繁忙期かどうかで変わります。見積もりでは何が含まれ、何が追加料金かを文字で確認しておきましょう。",
  },
  {
    q: "HoPetSitではどうやって個人のシッターを探せますか？",
    a: "HoPetSitは飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。無料で依頼を出し、日付と犬の性格を書くと、近くのシッターがそれぞれの料金で返事をします。メッセージで質問してから決められ、確定する前に合計金額を確認できます。",
  },
];

const WAYS = [
  {
    t: "自宅に来てもらう（訪問シッター）",
    d: "シッターが決まった時間に家へ来て、ごはん、散歩、トイレの片づけをします。犬はいつもの家で過ごせるので、環境の変化に弱い犬やシニア犬に向いています。鍵の受け渡しが必要です。",
  },
  {
    t: "シッターの家で預かってもらう",
    d: "シッターの自宅で数日間一緒に過ごしてもらう方法です。夜もひとりにならないので、留守番が苦手な犬に向いています。先住のペットや小さな子どもがいるか、事前に確認しましょう。",
  },
  {
    t: "日中だけ・散歩だけ頼む",
    d: "仕事で帰りが遅い日や、通院・用事のある日だけ、散歩やお世話を頼む方法です。散歩代行については別の記事で詳しくまとめています。",
  },
];

const MEET = [
  "犬との相性：初対面の犬への接し方、犬が近づいたときの様子を見ます。",
  "これまでの経験：同じくらいの大きさ・年齢の犬を見たことがあるか。",
  "散歩のしかた：リードの持ち方、拾い食いや引っ張りへの対応。",
  "緊急時の対応：体調が急に悪くなったとき、どこの動物病院へ連れて行くか。",
  "連絡のしかた：1日に何回、写真やメッセージで様子を知らせてくれるか。",
  "預かりの場合：家の中で犬が過ごす場所、ほかのペットの有無、脱走対策。",
];

export default function ArticleTokyoDogPrivateSitter() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ja-JP",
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
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-sm font-semibold text-owner">暮らしのガイド · 東京 · 犬</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        犬を個人に預けるには : 東京で信頼できるシッターを選ぶポイント
      </h1>
      <Image
        src="/blog/tokyo-dog-private-sitter.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        出張や帰省、入院などで、犬をしばらく誰かに預けなければならない日があります。ペットホテルも
        ひとつの方法ですが、「知らない犬がたくさんいる場所は苦手」「できればいつもの暮らしに近い形で
        過ごさせたい」と考えて、個人のシッターに預けることを選ぶ飼い主も増えています。この記事では、
        東京で犬を個人に預けるときの方法、ペットホテルとの違い、顔合わせで確認すること、トラブルを
        防ぐための約束ごとをまとめました。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        ペットホテルと個人のシッター、何が違う？
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        ペットホテルは、スタッフが複数いて設備が整っているのが安心な点です。一方で、ほかの犬の鳴き声や
        においが多く、ケージで過ごす時間が長くなることもあります。個人のシッターは、一度に見る犬の数が
        少なく、散歩やごはんの時間をその犬のペースに合わせやすいのが特徴です。ただし、シッターによって
        経験や環境がまったく違うため、「誰に預けるか」を飼い主自身がしっかり見極める必要があります。
        長い留守の場合の選び方は{" "}
        <Link href="/blog/tokyo-long-trip-pet-care" className="font-semibold text-owner underline">
          海外旅行や長期出張でペットを預けるには
        </Link>
        でも比較しています。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">個人に預ける三つの方法</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {WAYS.map((f) => (
          <div key={f.t} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 leading-relaxed text-ink-muted">
        散歩だけをお願いしたい場合は、{" "}
        <Link href="/blog/tokyo-dog-walking-guide" className="font-semibold text-owner underline">
          東京で犬の散歩代行を頼むには
        </Link>
        を参考にしてください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        登録と身元を確認する
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        日本では、ペットシッターや預かりを仕事として行う場合、動物愛護管理法にもとづく第一種動物取扱業の
        登録が必要とされています。仕事として引き受けるシッターであれば登録番号を示せるはずなので、
        気になるときは確認しておきましょう。あわせて、これまでどんな犬を見てきたか、万一のときの
        補償をどう考えているかも聞いておくと安心です。知人や近所の人に好意で預ける場合も、預ける
        期間や費用、困ったときの連絡先を最初に話しておくと、お互いに気持ちよく頼めます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        顔合わせで確認したい六つのこと
      </h2>
      <ul className="mt-4 space-y-2">
        {MEET.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        顔合わせは必ず犬と一緒に行いましょう。言葉よりも、犬がシッターのそばで落ち着いていられるかの
        ほうが多くを教えてくれます。初めて預けるなら、本番の前に半日ほど短く預けてみると、犬も飼い主も
        安心できます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        預ける前に渡しておくもの
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        いつものフードは預ける日数より少し多めに、量と時間をメモにして渡します。薬がある場合は飲ませ方も
        書いておきましょう。かかりつけの動物病院の名前と連絡先、狂犬病予防注射やワクチンの記録、
        苦手なもの（大きな音、自転車、ほかの犬など）、首輪やハーネスの付け方も伝えておくと、シッターが
        迷わずにすみます。においのついたタオルやおもちゃがあると、慣れない場所でも落ち着きやすく
        なります。迷子札やマイクロチップの登録情報が最新になっているかも、預ける前に確認しておきましょう。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        HoPetSitで近所のシッターを探す
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSitはペットホテルではなく、飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。
        無料で依頼を出し、預けたい日付と犬の性格を書いておくと、近くのシッターがそれぞれの料金で返事を
        します。メッセージで気になることを聞き、顔合わせをしてから決められ、確定する前に合計金額を確認
        できます。自宅の近くで探したいときは、{" "}
        <Link href="/pet-sitting-japan/tokyo#districts" className="font-semibold text-owner underline">
          東京23区の地域別ページ
        </Link>
        から住んでいる区を選んでみてください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">よくある質問</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">安心して預けられる人を、近所で</h2>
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

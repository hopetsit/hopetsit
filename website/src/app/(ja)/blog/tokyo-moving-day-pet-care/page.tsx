import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 02/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la DEMANDE mesurée (Search Console, Japon, 28 j) :
// « ペット 引越し 安い » (8 affichages, 7e place, sur l'article du Nouvel An qui n'en parle pas)
// et « ペットホテル 当日 » (2 affichages). Aucun article n'expliquait le déménagement avec un
// animal. AUCUN prix, aucun délai légal chiffré. Relié au pilier /pet-sitting-japan/tokyo,
// aux guides シッター / 長期預かり et au recrutement.
const URL = "https://www.hopetsit.com/blog/tokyo-moving-day-pet-care";
const IMG = "https://www.hopetsit.com/blog/tokyo-moving-day-pet-care.jpg";
const TITLE = "ペットと引越し : 東京で引越し当日の預け先と新居で落ち着かせるコツ";
const DESCRIPTION =
  "犬や猫との引越し、当日はどこに預ける？東京での引越し前の準備、当日の預け先の選び方、移動のしかた、新居に慣れるまでの過ごし方、忘れがちな手続きまでまとめました。";
const COVER_ALT = "ペットの写真、ペットと引越しガイドの表紙";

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
    q: "引越し当日、ペットは家に置いておいても大丈夫ですか？",
    a: "おすすめしません。作業中は玄関のドアが長く開いたままになり、知らない人の出入りや大きな音が続きます。猫が驚いて外に出てしまうことも少なくありません。当日だけでも預けるか、どうしても難しい場合はキャリーに入れて、作業のない一部屋に鍵をかけておきましょう。",
  },
  {
    q: "預ける場合、何日前までに決めればいいですか？",
    a: "決まった目安はありませんが、引越しが多い時期は預け先も混み合います。引越し日が決まったらすぐに相談しましょう。初めての預け先なら、事前に短い時間だけ預けてみると当日の不安が減ります。",
  },
  {
    q: "猫は新居になかなか慣れません。どうすればいいですか？",
    a: "最初は一部屋だけを猫の部屋にして、トイレ・水・ごはん・いつもの寝床を置きます。落ち着いて過ごせるようになってから、少しずつほかの部屋に広げていきます。食欲がない状態が続くときは、動物病院に相談してください。",
  },
  {
    q: "HoPetSitで引越しの日だけ頼めますか？",
    a: "はい。HoPetSitは飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。無料で依頼を出すときに日付と時間、ペットの様子を書いておくと、近くのシッターがそれぞれの料金で返事をします。確定する前に合計金額を確認できます。",
  },
];

const BEFORE = [
  "キャリーに慣らす : 引越しの数週間前から部屋に出しておき、中でおやつをあげて「安心できる場所」にしておきます。",
  "いつものものを残す : 寝床や毛布、おもちゃは洗わずに最後まで使い、新居に最初に運ぶ箱に入れます。",
  "ごはんとトイレは変えない : 引越しの時期にフードや猫砂を変えると、体調を崩しやすくなります。",
  "迷子札を新しい連絡先に : 首輪の迷子札は、引越し前から新しい住所や携帯番号に替えておくと安心です。",
  "かかりつけ医に相談 : 乗り物酔いしやすい子、持病のある子、高齢の子は、移動について事前に聞いておきましょう。",
];

const OPTIONS = [
  {
    t: "家族や友人に頼む",
    d: "ペットが慣れている人なら安心です。当日の朝に迎えに来てもらい、新居の準備が整ってから連れてきてもらいます。",
  },
  {
    t: "ペットシッターの家で預かり",
    d: "シッターの家で数時間〜一泊過ごします。少頭数で静かに過ごせるので、音に敏感な子に向いています。",
  },
  {
    t: "ペットホテル",
    d: "前日から預けて、翌日に新居へ迎えに行く方法です。当日に急いで探すと空きがないこともあるので、早めの予約が安心です。",
  },
  {
    t: "旧居でシッターに付き添ってもらう",
    d: "作業のない部屋でシッターがそばにいて、最後にキャリーごと引き渡してもらいます。移動が苦手な猫に向いています。",
  },
];

export default function ArticleTokyoMovingDayPetCare() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ja-JP",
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
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-sm font-semibold text-owner">暮らしのガイド · 東京 · 犬と猫</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        ペットと引越し : 東京で引越し当日の預け先と新居で落ち着かせるコツ
      </h1>
      <Image
        src="/blog/tokyo-moving-day-pet-care.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        段ボールが積み上がり、知らない人が出入りし、家具が消えていく。引越しは人にとっても大変ですが、
        においと縄張りで暮らす犬や猫にとってはもっと大きな出来事です。東京では引越しの機会も多く、
        マンションからマンションへの移動では、エレベーターや共用部分のルールにも気を配る必要があります。
        この記事では、引越し前の準備、当日の預け先、移動のしかた、新居で落ち着かせるコツを順番に
        まとめました。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">引越し前にしておきたいこと</h2>
      <ul className="mt-4 space-y-2">
        {BEFORE.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        新居がペット可の物件でも、飼える頭数や大きさ、共用部分では抱っこかキャリーに入れるといった
        決まりがあることがあります。契約の前に管理規約を確認しておくと、入居してから困りません。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">引越し当日、ペットはどこにいる？</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        当日いちばん多いトラブルは、開いたドアからの脱走です。作業中の家にペットを置いておくより、
        数時間だけでも別の場所で過ごしてもらうほうが安全です。主な選択肢は次の四つです。
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {OPTIONS.map((f) => (
          <div key={f.t} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 leading-relaxed text-ink-muted">
        料金は預け先や時間、迎えの有無によって変わるため、この記事では金額を書いていません。
        見積もりを比べるときは、何時から何時までか、送迎が含まれるか、延長したときはどうなるかを
        そろえて聞くと比べやすくなります。シッターの選び方は{" "}
        <Link href="/blog/tokyo-pet-sitter-guide" className="font-semibold text-owner underline">
          東京でペットシッターを頼むときのポイント
        </Link>
        にまとめています。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">移動のしかた</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        一般的な引越し業者のトラックでは、ペットは運んでもらえません。自家用車で運ぶなら、キャリーをシートベルトで
        固定し、夏は車内の温度に注意します。電車で移動する場合は、各鉄道会社のルールに合ったケースに
        入れる必要があるので、事前に確認しておきましょう。移動の前は食事を軽めにすると、車酔いが
        起きにくくなります。新居に着いたら、ドアと窓が閉まっているのを確かめてからキャリーを開けます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">新居で落ち着かせるコツ</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        最初の数日は、ペットのための静かな一部屋を用意しましょう。いつもの寝床、水、ごはん、トイレを
        置き、家族の生活音が聞こえる場所にしておくと安心します。犬の場合は、新しい散歩コースを少しずつ
        覚えていきます。最初は短い距離で、同じ道を同じ時間に歩くと早く慣れます。引越しの片付けで忙しい
        時期は、散歩をお散歩代行に頼むのもひとつの方法です。詳しくは{" "}
        <Link href="/blog/tokyo-dog-walking-guide" className="font-semibold text-owner underline">
          東京で犬の散歩代行を頼むには
        </Link>
        をご覧ください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">忘れがちな手続き</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        犬を飼っている場合は、引越し先の市区町村で犬の登録の変更手続きが必要です。手続きの方法や期限は
        自治体のホームページで確認できます。マイクロチップを登録している犬や猫は、登録情報の住所や連絡先
        も新しいものに変えておきましょう。新居の近くで夜間や休日にも相談できる動物病院を、早めに
        調べておくと安心です。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        HoPetSitで近所のシッターに相談する
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSitはペットホテルではなく、飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。
        無料で依頼を出し、引越しの日付と時間、ペットの性格を書いておくと、近くのシッターがそれぞれの
        料金で返事をします。メッセージで気になることを聞いてから決められ、確定する前に合計金額を確認
        できます。新居の近くで探したいときは、{" "}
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
        <h2 className="font-display text-2xl font-extrabold text-ink">引越し日が決まったら、早めに相談を</h2>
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

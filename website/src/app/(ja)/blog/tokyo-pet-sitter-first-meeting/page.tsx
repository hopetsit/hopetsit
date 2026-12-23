import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 23/12/2026 (GUS, mercredi) — règle de Daniel du 01/11 : chaque semaine un article neuf avec
// sa propre image en ko + ja. Sujet choisi par la Search Console (Japon, 28 j) : « ペットシッター 東京 »,
// « 東京 ペットシッター », « ペット シッター 東京 », « ペットシッター東京 » (83 aff., 10e-21e place, 0 clic)
// et « ペット預かり 個人 » : le guide général ne dit qu'une ligne sur la première rencontre
// (事前打ち合わせ / 顔合わせ), étape que les gens cherchent avant une première demande.
// Vrai dans l'app (ETAT_APP.md, 675) : rencontre gratuite avant de réserver, proposée dans la
// conversation (lieu public conseillé, sans l'affirmer obligatoire : BOB prépare « chez moi ») ; gardiens proches avec prix total ; réservation directe.
// AUCUN chiffre d'activité, prix ni avis. ⚠️ En japonais : jamais de retour à la ligne au
// milieu d'un paragraphe (= espace).
const URL = "https://www.hopetsit.com/blog/tokyo-pet-sitter-first-meeting";
const IMG = "https://www.hopetsit.com/blog/tokyo-pet-sitter-first-meeting.jpg";
const TITLE = "ペットシッターとの顔合わせ : 東京で初めて頼む前に確認すること";
const DESCRIPTION =
  "東京で初めてペットシッターを頼む方へ。予約前の顔合わせ（事前打ち合わせ）で聞いておきたい質問、見ておきたいポイント、鍵の受け渡し、当日までに用意するメモ、最初は短い依頼から始めるコツをまとめました。";
const COVER_ALT = "ペットの写真、ペットシッターとの顔合わせガイドの表紙";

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
    q: "顔合わせは必ず必要ですか？",
    a: "決まりではありませんが、初めて頼むシッターならおすすめします。プロフィールや写真では分からない、うちの子との相性は、実際に会ってみないと分かりません。",
  },
  {
    q: "顔合わせに料金はかかりますか？",
    a: "HoPetSitでは、予約前の顔合わせは無料です。チャットから日時と待ち合わせ場所を提案し、相手が承諾すると約束が決まります。初めて会うときは、公園など、だれでも出入りできる公共の場所がおすすめです。",
  },
  {
    q: "会ってみて合わないと感じたら、断ってもいいですか？",
    a: "かまいません。顔合わせはお互いに合うかどうかを確かめる場で、会ったからといって予約しなければならないわけではありません。ていねいに伝えて、ほかのシッターを探しましょう。",
  },
  {
    q: "猫の場合はどうすればいいですか？",
    a: "猫を外に連れ出して会うのは負担になります。まず飼い主がシッターと会い、性格やお世話の方法をくわしく伝え、写真や動画で紹介しましょう。最初の訪問は短い日程から始めると安心です。",
  },
];

const QUESTIONS = [
  {
    t: "経験とお世話の形",
    d: "似た大きさや性格の子を世話したことがあるか、同時に何頭まで預かるのか、ほかの動物や小さな子どもが一緒にいるかを聞きましょう。",
  },
  {
    t: "一日の過ごし方",
    d: "散歩は一日に何回、どのくらいか。ごはんやおやつはどうするか。ひとりにする時間があるか。具体的に確認します。",
  },
  {
    t: "報告のしかた",
    d: "写真やメッセージを一日に何回送ってもらえるか、先に決めておくと離れている間も安心です。",
  },
  {
    t: "体調が悪くなったとき",
    d: "どの動物病院に行くか、飼い主と連絡がつかないときにどこまで任せるかを、会ったときに話し合っておきましょう。",
  },
];

const WATCH = [
  "いきなり手を出さず、ペットのほうから匂いをかぎに来るのを待ってくれるか。",
  "飼い主の説明を最後まで聞き、薬やアレルギーなど大事な点を聞き返して確かめてくれるか。",
  "犬なら数分いっしょに歩いてみましょう。リードの持ち方、ほかの犬や自転車とすれ違うときの対応が分かります。",
  "緊張しているときは無理に触らせなくて大丈夫です。初対面で人見知りをするのは自然なことで、時間とともに落ち着くかどうかが大切です。",
];

const HOME = [
  "入り方と鍵 : オートロックの入り方、鍵をいつ・どう渡していつ返してもらうかを決めます。管理規約で決まりがある建物では、先に確認しておきましょう。",
  "物の場所 : フード、おやつ、トイレシーツや猫砂、掃除用具、リードとハーネスを一か所にまとめます。",
  "ごはんと薬 : 一回の量と時間、あげてはいけないもの、薬の飲ませ方を紙一枚に書きます。",
  "家のルール : 入ってほしくない部屋、窓やベランダの戸締まり、玄関から飛び出す癖があるかを伝えます。",
  "緊急連絡先 : 飼い主の番号、近くに住む家族や知人、かかりつけの動物病院の名前と電話番号を残します。",
];

export default function ArticleTokyoPetSitterFirstMeeting() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "ja-JP",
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
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>暮らしのガイド · 東京 · ペットシッター</p>
        <h1>ペットシッターとの顔合わせ&nbsp;: 東京で初めて頼む前に確認すること</h1>
      </header>
      <Image
        src="/blog/tokyo-pet-sitter-first-meeting.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        初めてペットシッターを頼むとき、料金より先に気になることがあります。会ったことのない人に、うちの子を、ときには家の鍵まで任せて大丈夫だろうか、という不安です。その不安をいちばん軽くしてくれるのが、予約の前に一度会っておく「顔合わせ」、いわゆる事前打ち合わせです。この記事では、東京で初めてシッターを頼む方に向けて、顔合わせで何を聞き、何を見ればよいか、そして当日までに家で用意しておくことを順番にまとめました。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">なぜ顔合わせをするのか</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        プロフィールやレビューは良い手がかりですが、うちの子と合うかどうかまでは教えてくれません。元気な犬の扱いが上手な人が、怖がりな子にも合うとは限りません。十分ほど一緒にいるだけで、声のかけ方や手の出し方、ペットに合わせる速さが見えてきます。シッターにとっても、性格や癖を自分の目で見ておけば、お世話の初日にあわてずに済みます。シッターの種類や選ぶ基準から知りたい方は、
        <Link href="/blog/tokyo-pet-sitter-guide" className="font-semibold text-owner underline">
          東京でペットシッターを頼むときのポイント
        </Link>
        を先にお読みください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">どこで、どのように会うか</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        犬なら、いつもの散歩コースや近所の公園がおすすめです。慣れた場所なら緊張しにくく、一緒に歩いてみることもできます。人が多い時間帯は避け、二十分から三十分もあれば十分です。初めて会う相手ですから、公共の場所で会うほうが飼い主にもシッターにも気が楽です。訪問でのお世話を頼む予定で家の中を見てもらいたい場合は、お互いに確認して予約を決めたあと、最初の訪問のときに一緒に回って説明しても遅くありません。お住まいの区の情報は、
        <Link href="/pet-sitting-japan/tokyo#districts" className="font-semibold text-owner underline">
          東京23区のエリア別ガイド
        </Link>
        で確認できます。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">会ったときに聞いておきたい四つのこと</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {QUESTIONS.map((f) => (
          <div key={f.t} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.d}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">言葉よりも行動 : 顔合わせで見ておくこと</h2>
      <ul className="mt-4 space-y-2">
        {WATCH.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">飼い主から先に伝えておくこと</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        良いところだけを話したくなりますが、お世話に必要なのは正直な情報です。ほかの犬に吠えるか、雷やインターホンの音を怖がるか、留守番が苦手か、噛んだことがあるか。隠さずに伝えましょう。飲んでいる薬やアレルギー、最近の体調の変化も大切です。先に分かっていればシッターは備えることができ、自分には難しいと思えば正直に言ってくれます。それも良い結果のひとつです。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">訪問のお世話の前に、家で用意すること</h2>
      <ul className="mt-4 space-y-2">
        {HOME.map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 leading-relaxed text-ink-muted">
        猫と暮らしている方は、隠れる場所やトイレ掃除の方法も書いておくと安心です。くわしくは
        <Link href="/blog/tokyo-cat-home-visit-sitter" className="font-semibold text-owner underline">
          訪問シッターと預かりの比較
        </Link>
        にまとめています。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">最初は短い依頼から</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        長い旅行を控えていても、最初は一回の散歩や半日など、短い依頼から始めてみましょう。帰ってきたあとにごはんをよく食べるか、いつもどおり眠るかを見れば、合う相手かどうかが分かります。写真やメッセージが約束どおり届いたかも確かめてください。一度うまくいったシッターに続けて頼めば、ペットも飼い主もずっと楽になります。個人のシッターに犬を預けるときの考え方は、
        <Link href="/blog/tokyo-dog-private-sitter" className="font-semibold text-owner underline">
          犬を個人に預けるには
        </Link>
        も参考にしてください。
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">HoPetSitで会ってから予約する</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSitは、飼い主と近所のペットシッター・お散歩代行をつなぐサービスです。アプリでは近くのシッターや散歩代行の人を合計金額と一緒に見て、そのまま予約を申し込むことができます。無料で依頼を出して返事を待つこともできます。予約の前には、チャットから無料の顔合わせを提案できます。日時と待ち合わせ場所を選んで送ると、相手が承諾するか、別の時間を相談してくれます。会ったあとに予約するかどうかは飼い主が決められ、確定する前に合計金額を確認できます。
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
        <h2 className="font-display text-2xl font-extrabold text-ink">まず会ってから決めましょう</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          依頼は無料です。近くのシッターからの返事を見て、会って気になることを聞いてから決められます。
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

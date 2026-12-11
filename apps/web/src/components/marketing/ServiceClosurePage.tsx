const notice = {
  "ja": {
    "title": "Pairlog サービス終了のお知らせ",
    "first": "Pairlogは2026年12月11日（日本時間）にサービスを終了しました。 ログイン、サーバー上の日記や約束の閲覧・追加、ペア間の同期は利用できません。",
    "second": "本番データベースに保存されていたアカウント情報と記録を削除しました。端末内に保存されているデータは、端末に残る場合があります。",
    "thanks": "これまでPairlogをご利用いただき、ありがとうございました。",
    "language": "English",
    "alternative": "/en/",
    "alternativeLanguage": "en",
    "privacy": "プライバシーポリシー"
  },
  "en": {
    "title": "Pairlog has shut down",
    "first": "Pairlog shut down on December 11, 2026 (Japan Standard Time). Signing in, viewing or adding diaries and promises stored on the server, and syncing with your partner are no longer available.",
    "second": "Account information and records stored in Pairlog’s production database were deleted. Data saved on your device may remain there.",
    "thanks": "Thank you for using Pairlog.",
    "language": "日本語",
    "alternative": "/",
    "alternativeLanguage": "ja",
    "privacy": "Privacy Policy"
  }
} as const

export function ServiceClosurePage({ locale }: { locale: keyof typeof notice }) {
  const copy = notice[locale]

  return (
    <main lang={locale} className="min-h-screen bg-[#fffaf9] px-4 py-10 text-[#2f2329] sm:px-6 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <nav aria-label={locale === 'ja' ? '言語' : 'Language'} className="mb-5 flex justify-end">
          <a href={copy.alternative} lang={copy.alternativeLanguage} hrefLang={copy.alternativeLanguage}
            className="inline-flex min-h-11 items-center px-2 underline">
            {copy.language}
          </a>
        </nav>
        <section aria-labelledby="service-closure-notice" className="rounded-[24px] border border-[#ddbac6] bg-white p-5 sm:p-8">
          <h1 id="service-closure-notice" className="text-2xl font-semibold leading-snug sm:text-3xl">
            {copy.title}
          </h1>
          <div className="mt-5 space-y-4 text-base leading-7">
            <p>{copy.first}</p>
            <p>{copy.second}</p>
            <p>{copy.thanks}</p>
          </div>
        </section>
        <footer className="mt-4">
          <a href="/privacy/" className="inline-flex min-h-11 items-center px-2 text-sm underline">
            {copy.privacy}
          </a>
        </footer>
      </div>
    </main>
  )
}

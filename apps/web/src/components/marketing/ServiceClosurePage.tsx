const notice = {
  "ja": {
    "title": "Pairlog サービス終了のお知らせ",
    "first": "Pairlogは、2026年12月7日（月）23:59（日本時間）をもってサービスを終了する予定です。終了後は、ログイン、サーバーに保存された日記や約束の閲覧・追加、ペア間の同期ができなくなります。",
    "second": "サービス終了後、Pairlogのサーバーに保存されているアカウント情報と記録を削除します。終了に伴う一括書き出し機能の提供はありません。",
    "thanks": "これまでPairlogをご利用いただき、ありがとうございました。",
    "language": "English",
    "alternative": "/en/",
    "alternativeLanguage": "en",
    "privacy": "プライバシーポリシー"
  },
  "en": {
    "title": "Pairlog is shutting down",
    "first": "Pairlog is scheduled to shut down on December 7, 2026 at 11:59 p.m. Japan Standard Time (2:59 p.m. UTC). After shutdown, you will no longer be able to sign in, view or add diary entries and promises stored on Pairlog’s servers, or sync with your partner.",
    "second": "We will delete the account information and records stored on Pairlog’s servers after the service closes. Pairlog will not offer a bulk export feature as part of the shutdown.",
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

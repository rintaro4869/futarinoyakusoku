import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL('https://pairlog.pages.dev'),
  applicationName: 'Pairlog',
  title: {
    default: 'Pairlog サービス終了のお知らせ',
    template: '%s | Pairlog',
  },
  description: 'Pairlogは2026年12月11日（日本時間）にサービスを終了しました。',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-[#f6efe8]">{children}</body>
    </html>
  )
}

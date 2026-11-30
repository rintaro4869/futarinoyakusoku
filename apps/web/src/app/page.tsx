import type { Metadata } from 'next'
import { ServiceClosurePage } from '@/components/marketing/ServiceClosurePage'
import { getLandingMetadata } from '@/lib/marketing'

export const metadata: Metadata = {
  ...getLandingMetadata('ja'),
  title: 'Pairlog サービス終了のお知らせ',
  description: 'Pairlogは、2026年12月7日23:59（日本時間）にサービスを終了する予定です。',
  openGraph: { title: 'Pairlog サービス終了のお知らせ' },
  twitter: { title: 'Pairlog サービス終了のお知らせ' },
}

export default function Page() {
  return <ServiceClosurePage locale="ja" />
}

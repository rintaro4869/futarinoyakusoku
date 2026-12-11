import type { Metadata } from 'next'
import { ServiceClosurePage } from '@/components/marketing/ServiceClosurePage'
import { getLandingMetadata } from '@/lib/marketing'

export const metadata: Metadata = {
  ...getLandingMetadata('en'),
  title: 'Pairlog has shut down',
  description: 'Pairlog shut down on December 11, 2026 (Japan Standard Time).',
  openGraph: { title: 'Pairlog has shut down' },
  twitter: { title: 'Pairlog has shut down' },
}

export default function Page() {
  return <ServiceClosurePage locale="en" />
}

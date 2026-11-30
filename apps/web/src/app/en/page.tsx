import type { Metadata } from 'next'
import { ServiceClosurePage } from '@/components/marketing/ServiceClosurePage'
import { getLandingMetadata } from '@/lib/marketing'

export const metadata: Metadata = {
  ...getLandingMetadata('en'),
  title: 'Pairlog is shutting down',
  description: 'Pairlog is scheduled to shut down on December 7, 2026 at 11:59 p.m. Japan Standard Time.',
  openGraph: { title: 'Pairlog is shutting down' },
  twitter: { title: 'Pairlog is shutting down' },
}

export default function Page() {
  return <ServiceClosurePage locale="en" />
}

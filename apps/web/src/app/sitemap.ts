import type { MetadataRoute } from 'next'

const SITE_URL = 'https://pairlog.pages.dev'
const LAST_MODIFIED = new Date('2026-12-11T00:00:00+09:00')
const routes = ['/', '/en', '/privacy']

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path) => ({
    url: new URL(path, SITE_URL).toString(),
    lastModified: LAST_MODIFIED,
  }))
}

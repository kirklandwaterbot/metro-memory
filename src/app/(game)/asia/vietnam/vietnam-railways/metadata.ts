import type { Metadata } from 'next'
import { withCityAssetMetadata } from '@/lib/cityAssets'

export const metadata: Metadata = withCityAssetMetadata('vietnam-railways', {
  icons: {
    icon: '/api/city-icon/vietnam-railways',
    apple: '/api/city-icon/vietnam-railways',
  },
  title: 'Vietnam Railways Memory',
  description: 'How many Vietnam Railways stations can you name from memory?',
  openGraph: {
    title: 'Vietnam Railways Memory',
    description: 'How many Vietnam Railways stations can you name from memory?',
    type: 'website',
    locale: 'vi_VN',
    url: 'https://metro-memory.xyz/asia/vietnam/vietnam-railways',
  },
})

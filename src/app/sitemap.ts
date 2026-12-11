import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.valcura.shop';
  const routes = [
    '',
    '/shop',
    '/collections',
    '/collections/cacaoaveil',
    '/product/cacao-citrine',
    '/product/silken-sambac',
    '/product/roasted-zest',
    '/moods',
    '/fragrance-finder',
    '/our-story',
    '/faq',
    '/contact',
    '/payment-info',
    '/shipping-policy',
    '/privacy-policy',
    '/refund-policy',
    '/terms',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/product/cacao-citrine' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : route.includes('cacao-citrine') ? 0.9 : 0.7,
  }));
}

import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin', '/checkout', '/order-confirmation/', '/pay-balance/', '/account'],
      },
    ],
    sitemap: 'https://www.valcura.shop/sitemap.xml',
  };
}

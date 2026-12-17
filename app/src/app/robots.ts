import type { MetadataRoute } from 'next';

/**
 * @brief generates robots.txt rules for search engine crawlers
 * @return metadata robots configuration
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin/', '/settings/', '/inbox/'],
    },
  };
}

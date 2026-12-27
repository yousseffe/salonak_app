import Service from '../models/Service.js';
import Settings from '../models/Settings.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * @desc    Generate XML sitemap for SEO
 * @route   GET /api/sitemap.xml
 * @access  Public
 */
export const generateSitemap = asyncHandler(async (req, res) => {
  const settings = await Settings.findOne();
  const services = await Service.find({ isActive: true })
    .sort({ updatedAt: -1 })
    .select('slug title updatedAt images');

  // Determine the frontend base URL
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8080';

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n';
  xml += '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';

  // Homepage
  xml += '  <url>\n';
  xml += `    <loc>${frontendUrl}/</loc>\n`;
  xml += '    <changefreq>daily</changefreq>\n';
  xml += '    <priority>1.0</priority>\n';
  xml += '  </url>\n';

  // Service pages
  for (const service of services) {
    xml += '  <url>\n';
    xml += `    <loc>${frontendUrl}/book/${service.slug}</loc>\n`;
    xml += `    <lastmod>${new Date(service.updatedAt).toISOString()}</lastmod>\n`;
    xml += '    <changefreq>weekly</changefreq>\n';
    xml += '    <priority>0.9</priority>\n';

    // Add images for image sitemap
    if (service.images && service.images.length > 0) {
      for (const img of service.images) {
        xml += '    <image:image>\n';
        xml += `      <image:loc>${img.url}</image:loc>\n`;
        xml += `      <image:title>${escapeXml(service.title)}</image:title>\n`;
        xml += '    </image:image>\n';
      }
    }

    xml += '  </url>\n';
  }

  xml += '</urlset>';

  res.set('Content-Type', 'application/xml');
  res.set('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
  res.send(xml);
});

/**
 * @desc    Generate robots.txt
 * @route   GET /api/robots.txt
 * @access  Public
 */
export const generateRobotsTxt = asyncHandler(async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8080';
  const apiUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 3000}`;

  const robotsTxt = `User-agent: *
Allow: /
Allow: /book/
Disallow: /admin/
Disallow: /login
Disallow: /api/

Sitemap: ${apiUrl}/api/sitemap.xml
`;

  res.set('Content-Type', 'text/plain');
  res.set('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
  res.send(robotsTxt);
});

/**
 * Escape special XML characters
 */
function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default {
  generateSitemap,
  generateRobotsTxt
};

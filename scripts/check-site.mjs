import { readFile, readdir, access } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { Script } from 'node:vm';

const root = process.cwd();
const output = join(root, 'site-dist');
const errors = [];
const warnings = [];
const exists = async (path) => access(path).then(() => true).catch(() => false);
const routeFiles = new Map([
  ['/', 'index.html'], ['/web-design', 'web-design.html'],
  ['/seo-services', 'seo-services.html'], ['/digital-marketing', 'digital-marketing.html'],
  ['/graphic-design', 'graphic-design.html'], ['/rental-management', 'rental-management.html'],
  ['/pricing', 'pricing.html'], ['/blog/', 'blog/index.html'],
  ['/admin', 'admin/index.html'], ['/admin/', 'admin/index.html'],
  ['/request', 'admin/index.html'], ['/request/', 'admin/index.html'],
  ['/webazi-admin.html', 'admin/index.html'],
]);

async function htmlFiles(dir, prefix = '') {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const rel = join(prefix, entry.name);
    if (entry.isDirectory()) found.push(...await htmlFiles(path, rel));
    else if (entry.isFile() && entry.name.endsWith('.html')) found.push(rel.split(sep).join('/'));
  }
  return found;
}

function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map((m) => [m[1].toLowerCase(), m[3]]));
}

function targetFor(href) {
  const url = new URL(href, 'https://www.webazi.co.ke');
  if (url.origin !== 'https://www.webazi.co.ke') return null;
  const pathname = decodeURIComponent(url.pathname);
  if (routeFiles.has(pathname)) return join(output, routeFiles.get(pathname));
  if (pathname.endsWith('/')) return join(output, pathname.slice(1), 'index.html');
  if (pathname.endsWith('.html')) return join(output, pathname.slice(1));
  const clean = pathname.slice(1);
  const routeHtml = join(output, `${clean}.html`);
  return routeHtml;
}

const files = await htmlFiles(output);
if (!files.length) errors.push('No HTML files were generated in site-dist.');
let checkedPages = 0;
let checkedLinks = 0;
const canonicalUrls = new Set();

for (const file of files) {
  if (file.startsWith('admin/')) continue;
  const fullPath = join(output, file);
  const html = await readFile(fullPath, 'utf8');
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  const h1s = [...html.matchAll(/<h1\b[^>]*>/gi)];
  const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).filter((a) => (a.rel || '').toLowerCase() === 'canonical');
  const descriptions = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0])).filter((a) => (a.name || '').toLowerCase() === 'description');
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const viewports = metas.filter((a) => (a.name || '').toLowerCase() === 'viewport');
  const metaByName = (name) => metas.find((a) => (a.name || '').toLowerCase() === name.toLowerCase())?.content;
  const metaByProperty = (property) => metas.find((a) => (a.property || '').toLowerCase() === property.toLowerCase())?.content;

  if (titles.length !== 1 || !titles[0][1].trim()) errors.push(`${file}: expected exactly one non-empty title.`);
  if (titles[0]?.[1].replace(/<[^>]+>/g, '').trim().length > 65) warnings.push(`${file}: title exceeds 65 characters; review likely search-result truncation.`);
  if (h1s.length !== 1) errors.push(`${file}: expected exactly one H1; found ${h1s.length}.`);
  if (canonicals.length !== 1 || !canonicals[0].href) errors.push(`${file}: expected exactly one canonical URL.`);
  if (canonicals[0]?.href) canonicalUrls.add(canonicals[0].href);
  if (descriptions.length !== 1 || !descriptions[0].content?.trim()) errors.push(`${file}: expected exactly one meta description.`);
  if (viewports.length !== 1) errors.push(`${file}: expected exactly one viewport meta tag.`);
  if (!metaByName('robots')?.toLowerCase().includes('index')) errors.push(`${file}: public page must explicitly allow indexing.`);
  for (const key of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (!metaByProperty(key)) errors.push(`${file}: missing ${key} social metadata.`);
  }
  for (const key of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
    if (!metaByName(key)) errors.push(`${file}: missing ${key} social metadata.`);
  }
  if (metaByProperty('og:url') && canonicals[0]?.href && metaByProperty('og:url') !== canonicals[0].href) {
    errors.push(`${file}: og:url must match the canonical URL.`);
  }

  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { JSON.parse(match[1]); }
    catch { errors.push(`${file}: invalid JSON-LD structured data.`); }
  }

  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const image = attrs(match[0]);
    if (!Object.hasOwn(image, 'alt')) errors.push(`${file}: image missing alt text (${image.src || 'unknown source'}).`);
    if (image.src && !/^(https?:|data:|blob:)/i.test(image.src)) {
      const target = image.src.startsWith('/') ? join(output, image.src.slice(1)) : resolve(output, file, '..', image.src);
      if (!await exists(target)) errors.push(`${file}: missing image asset ${image.src}.`);
    }
  }

  for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attrs(match[0]).href;
    if (!href || /^(#|mailto:|tel:|javascript:|data:|blob:|https?:|\/\/)/i.test(href)) continue;
    const target = targetFor(href);
    if (!target) continue;
    checkedLinks++;
    if (!await exists(target)) errors.push(`${file}: broken internal link ${href}.`);
  }
  checkedPages++;
}

const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8').catch(() => '');
if (!sitemap) errors.push('sitemap.xml is missing from the production output.');
const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
if (!sitemapUrls.length) errors.push('sitemap.xml contains no URLs.');
for (const canonical of canonicalUrls) {
  if (!sitemapUrls.includes(canonical)) errors.push(`Canonical page is missing from sitemap.xml: ${canonical}`);
}
for (const url of sitemapUrls) {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== 'https://www.webazi.co.ke') errors.push(`Sitemap URL uses an unexpected host: ${url}`);
    const path = parsed.pathname;
    const target = routeFiles.has(path) ? join(output, routeFiles.get(path)) : path.endsWith('/') ? join(output, path.slice(1), 'index.html') : path.endsWith('.html') ? join(output, path.slice(1)) : join(output, `${path.slice(1)}.html`);
    if (!await exists(target)) errors.push(`Sitemap URL has no generated page: ${url}`);
  } catch { errors.push(`Invalid sitemap URL: ${url}`); }
}

const vercel = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
const globalCsp = vercel.headers?.find((rule) => rule.source === '/(.*)')?.headers?.find((header) => header.key.toLowerCase() === 'content-security-policy')?.value || '';
const cspDirective = (name) => globalCsp.split(';').map((part) => part.trim()).find((part) => part.startsWith(name + ' ')) || '';
if (!cspDirective('script-src').includes('https://www.googletagmanager.com')) errors.push('CSP script-src must allow the Google Tag Manager loader.');
if (!cspDirective('connect-src').includes('https://www.google-analytics.com') || !cspDirective('connect-src').includes('https://region1.google-analytics.com')) errors.push('CSP connect-src must allow GA4 collection endpoints.');
if (!cspDirective('img-src').includes('https://www.google-analytics.com')) errors.push('CSP img-src must allow Google Analytics measurement fallback requests.');
const adminNoindex = vercel.headers?.some((rule) => rule.source === '/admin' && rule.headers?.some((header) => header.key.toLowerCase() === 'x-robots-tag' && /noindex/i.test(header.value)));
if (!adminNoindex) errors.push('The /admin route must send X-Robots-Tag: noindex.');

const requestRewrite = vercel.rewrites?.some((rule) => ['/request', '/request/'].includes(rule.source) && rule.destination === '/admin/index.html');
if (!requestRewrite) errors.push('The public /request route must resolve to the request-form application.');
const requestNoindex = vercel.headers?.some((rule) => rule.source === '/request' && rule.headers?.some((header) => header.key.toLowerCase() === 'x-robots-tag' && /noindex/i.test(header.value)));
if (!requestNoindex) errors.push('The /request route must send X-Robots-Tag: noindex.');

const allPublicHtml = (await htmlFiles(output)).filter((file) => !file.startsWith('admin/'));
const consentJs = await readFile(join(output, 'assets/js/webazi-cookie-consent.js'), 'utf8').catch(() => '');
const count = (value, pattern) => [...value.matchAll(pattern)].length;
if (!consentJs) errors.push('The shared Webazi analytics consent manager JavaScript is missing.');
if (consentJs && !consentJs.includes("analytics_storage: accepted ? 'granted' : 'denied'")) errors.push('Analytics consent must remain denied unless the visitor accepts.');
if (consentJs && !consentJs.includes("window.localStorage.getItem(CONSENT_KEY)")) errors.push('Analytics consent choice must persist between visits.');
if (consentJs && !consentJs.includes('https://www.googletagmanager.com/gtm.js?id=')) errors.push('GTM must be loaded dynamically only after analytics consent.');
try { if (consentJs) new Script(consentJs, { filename: 'assets/js/webazi-cookie-consent.js' }); }
catch (error) { errors.push(`Analytics consent manager JavaScript syntax error: ${error.message}`); }

for (const file of allPublicHtml) {
  const html = await readFile(join(output, file), 'utf8');
  const bannerCount = count(html, /id="webazi-cookie-banner"/g);
  const settingsCount = count(html, /id="webazi-cookie-settings"/g);
  const occurrences = (value, needle) => value.split(needle).length - 1;
  const consentScriptCount = occurrences(html, 'src="/assets/js/webazi-cookie-consent.js"');
  const consentStyleCount = occurrences(html, 'href="/assets/css/webazi-cookie-consent.css"');
  const acceptCount = occurrences(html, 'id="webazi-cookie-accept"');
  const rejectCount = occurrences(html, 'id="webazi-cookie-reject"');
  const bootstrapCount = count(html, /id="webazi-consent-default"/g);
  if (bannerCount !== 1) errors.push(`${file}: expected exactly one cookie notice; found ${bannerCount}.`);
  if (settingsCount !== 1) errors.push(`${file}: expected exactly one persistent Cookie settings control; found ${settingsCount}.`);
  if (acceptCount !== 1 || rejectCount !== 1) errors.push(`${file}: expected exactly one Accept analytics and one Reject optional button.`);
  if (consentScriptCount !== 1) errors.push(`${file}: expected exactly one shared consent manager script; found ${consentScriptCount}.`);
  if (consentStyleCount !== 1) errors.push(`${file}: expected exactly one shared consent stylesheet; found ${consentStyleCount}.`);
  if (bootstrapCount !== 1) errors.push(`${file}: expected exactly one Consent Mode default bootstrap; found ${bootstrapCount}.`);
  if (html.includes('Help us improve Webazi') || html.includes('Allow analytics') || html.includes('We use optional Google Analytics')) errors.push(`${file}: legacy duplicate cookie notice copy remains.`);
  if (html.includes('id="cookieBar"') || html.includes('id="cookieSettings"')) errors.push(`${file}: legacy consent controls remain.`);
  if (html.includes('https://www.googletagmanager.com/gtm.js?id=GTM-NPQRHP2W')) errors.push(`${file}: GTM must load only through the consent manager, not directly in page HTML.`);
  if (html.includes('GTM-TXLG57TV')) errors.push(`${file}: obsolete GTM-TXLG57TV container must not be installed.`);
  if ((html.includes("gtag('config'") || html.includes('gtag("config"')) && html.includes('G-2VQ1946WP6')) errors.push(`${file}: GA4 must be configured through GTM, not loaded a second time directly.`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  if (duplicateIds.length) errors.push(`${file}: duplicate HTML IDs: ${duplicateIds.join(', ')}.`);
  const stylesheetHrefs = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => attrs(match[0])).filter((a) => (a.rel || '').toLowerCase() === 'stylesheet').map((a) => a.href).filter(Boolean);
  const repeatedStylesheets = [...new Set(stylesheetHrefs.filter((href, index) => stylesheetHrefs.indexOf(href) !== index))];
  if (repeatedStylesheets.length) errors.push(`${file}: duplicate stylesheet references: ${repeatedStylesheets.join(', ')}.`);
  const scriptSources = [...html.matchAll(/<script\b[^>]*>/gi)].map((match) => attrs(match[0]).src).filter(Boolean);
  const repeatedScripts = [...new Set(scriptSources.filter((src, index) => scriptSources.indexOf(src) !== index))];
  if (repeatedScripts.length) errors.push(`${file}: duplicate script references: ${repeatedScripts.join(', ')}.`);
}
const adminHtmlFiles = await htmlFiles(join(output, 'admin'));
for (const file of adminHtmlFiles) {
  const html = await readFile(join(output, 'admin', file), 'utf8');
  if (html.includes('GTM-NPQRHP2W') || html.includes('G-2VQ1946WP6')) errors.push(`admin/${file}: analytics tracking must not be injected into the private admin/request application.`);
}
for (const file of allPublicHtml) {
  const html = await readFile(join(output, file), 'utf8');
  if (!html.includes('/assets/css/webazi-experience.css')) errors.push(`${file}: shared Webazi experience stylesheet is missing.`);
  if (!html.includes('/assets/js/webazi-site-motion.js')) errors.push(`${file}: shared Webazi motion controller is missing.`);
}

const requestServiceRoutes = new Map([
  ['index.html', 'Other'],
  ['web-design.html', 'Web Design'],
  ['seo-services.html', 'SEO Services'],
  ['digital-marketing.html', 'Digital Marketing'],
  ['graphic-design.html', 'Graphic Design'],
  ['rental-management.html', 'Rental Management System'],
  ['pricing.html', 'Other'],
  ['blog/website-design-cost-kenya.html', 'Web Design'],
  ['blog/how-to-get-business-on-google-kenya.html', 'SEO Services'],
  ['blog/seo-cost-and-results-kenya.html', 'SEO Services'],
  ['blog/digital-marketing-small-business-kenya.html', 'Digital Marketing'],
  ['blog/online-marketing-platforms-kenya.html', 'Digital Marketing'],
  ['blog/graphic-design-services-kenya.html', 'Graphic Design'],
  ['blog/mpesa-ecommerce-website-kenya.html', 'M-Pesa Integration'],
]);
for (const [file, service] of requestServiceRoutes) {
  const html = await readFile(join(output, file), 'utf8');
  const expected = `href="/request?service=${encodeURIComponent(service)}"`;
  if (!html.includes(expected)) errors.push(`${file}: enquiry CTA must preselect the correct service (${service}).`);
}
if (!await exists(join(output, 'assets/css/webazi-experience.css'))) errors.push('Shared Webazi experience stylesheet was not copied to production output.');
if (!await exists(join(output, 'assets/js/webazi-site-motion.js'))) errors.push('Shared Webazi motion controller was not copied to production output.');
if (!await exists(join(output, 'assets/js/webazi-cookie-consent.js'))) errors.push('Analytics consent manager was not copied to production output.');
if (!await exists(join(output, 'assets/css/webazi-cookie-consent.css'))) errors.push('Analytics consent banner stylesheet was not copied to production output.');
for (const file of allPublicHtml) {
  const html = await readFile(join(output, file), 'utf8');
  for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attrs(match[0]).href || '';
    if (/https?:\/\/(?:api\.)?whatsapp\.com\/send|https?:\/\/wa\.me\/|whatsapp:\/\/send/i.test(href)) {
      errors.push(`${file}: public CTA still points directly to WhatsApp instead of /request.`);
    }
  }
}

const homepage = await readFile(join(output, 'index.html'), 'utf8').catch(() => '');
if (!homepage.includes('Google Analytics 4') || !homepage.includes('Cookie settings') || !homepage.includes('Reject optional') || !homepage.includes('We use essential cookies to keep this website working')) errors.push('Privacy policy and the single visitor consent interface must disclose GA4 and explain consent controls.');
const faqButtons = [...homepage.matchAll(/<button\\b[^>]*class=["'][^"']*\\bfq\\b[^"']*["'][^>]*>/gi)].map((match) => match[0]);
if (!faqButtons.length || faqButtons.some((button) => /\\bdisabled(?:\\s|>|=)/i.test(button))) errors.push('Homepage FAQ controls must exist and must not be disabled.');
if (!homepage.includes("panel.style.display='block'") || !homepage.includes("panel.style.display='none'")) errors.push('Homepage FAQ panels must be explicitly shown and hidden when toggled.');
if (!homepage.includes("client.from('agency_enquiries').insert") || !homepage.includes('id="nl-status"') || !homepage.includes('aria-live="polite"')) errors.push('Newsletter registration must save to the enquiry inbox and provide an accessible result message.');
const siteMotionJs = await readFile(join(output, 'assets/js/webazi-site-motion.js'), 'utf8').catch(() => '');
if (siteMotionJs) {
  try { new Script(siteMotionJs, { filename: 'assets/js/webazi-site-motion.js' }); }
  catch (error) { errors.push(`Shared site motion JavaScript syntax error: ${error.message}`); }
  if (!siteMotionJs.includes("prefers-reduced-motion: reduce")) errors.push('Shared site motion controller must respect prefers-reduced-motion.');
  if (!siteMotionJs.includes('IntersectionObserver')) errors.push('Shared site motion controller must provide scroll-triggered reveals.');
}
const motionCss = await readFile(join(output, 'assets/css/webazi-motion.css'), 'utf8').catch(() => '');
const motionJs = await readFile(join(output, 'assets/js/webazi-motion.js'), 'utf8').catch(() => '');
if (!motionCss) errors.push('The Webazi motion stylesheet is missing from production output.');
if (!motionJs) errors.push('The Webazi motion controller is missing from production output.');
if (motionCss && !motionCss.includes('prefers-reduced-motion:reduce')) errors.push('Motion stylesheet must respect prefers-reduced-motion.');
if (motionCss && !motionCss.includes('html:not(.js-ready):not(.js-booting) .page')) errors.push('No-JavaScript fallback must keep public page content visible.');
if (motionJs && !motionJs.includes('document.startViewTransition')) errors.push('Motion controller must provide View Transitions with a fallback.');
if (motionJs && !motionJs.includes("const VERSION = '3.15.1'")) errors.push('GSAP must be pinned to an exact version.');
if (/<video\b[^>]*\bautoplay/i.test(homepage)) errors.push('The intro video must never autoplay.');
if (/preload=["']auto["']/i.test(homepage)) errors.push('The intro video must not preload automatically.');
if (!/id=["']introVideo["'][^>]*preload=["']none["']/i.test(homepage)) errors.push('The optional intro video must use preload=none.');
if (!homepage.includes("document.documentElement.classList.add('js-booting')")) errors.push('The page system must avoid an initial all-page flash while JavaScript initializes.');
if (!homepage.includes("document.documentElement.classList.add('js-ready')")) errors.push('The page system must enable hidden page panels only after the original site script is ready.');
if (motionJs) {
  try { new Script(motionJs, { filename: 'assets/js/webazi-motion.js' }); }
  catch (error) { errors.push(`Motion controller JavaScript syntax error: ${error.message}`); }
  if (!motionJs.includes("ensurePlugin('SplitText'") || !motionJs.includes("ensurePlugin('Flip'")) errors.push('SplitText and Flip must load only on pages that use them.');
}
const importMaps = [...homepage.matchAll(/<script\b[^>]*\btype=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi)];
for (const [index, match] of importMaps.entries()) {
  try { JSON.parse(match[1]); }
  catch { errors.push(`Invalid import map JSON in index.html (block ${index + 1}).`); }
}
const inlineScripts = [...homepage.matchAll(/<script\b(?![^>]*\bsrc=)(?![^>]*\btype=["']application\/ld\+json["'])(?![^>]*\btype=["']importmap["'])[^>]*>([\s\S]*?)<\/script>/gi)];
for (const [index, match] of inlineScripts.entries()) {
  try { new Script(match[1], { filename: `index.html:inline-script-${index + 1}` }); }
  catch (error) { errors.push(`Inline JavaScript syntax error in index.html: ${error.message}`); }
}
for (const staleLabel of ['Open WhatsApp Chat', 'Request Call Back via WhatsApp', 'Confirm Booking via WhatsApp', 'Chat with us on WhatsApp', 'Chat on WhatsApp']) {
  if (homepage.includes(staleLabel)) errors.push(`index.html: outdated contact CTA label remains: ${staleLabel}.`);
}
if (!homepage.includes('sendContactRequest()')) errors.push('index.html: the contact request panel is not connected to the request form.');
if (/from\(['"]projects['"]\)\.select\(['"]\*['"]\)/.test(homepage)) errors.push('index.html: public project tracking must not query the projects table directly.');
if (!homepage.includes("rpc('track_project'")) errors.push('index.html: public project tracking must use the allowlisted track_project RPC.');
for (const privatePath of ['SECURITY.md', 'webazi-admin.html', 'supabase', 'admin-dashboard']) {
  if (await exists(join(output, privatePath))) errors.push(`Private/source-only path leaked into production output: ${privatePath}`);
}

console.log(`Site validation: ${checkedPages} public HTML pages, ${checkedLinks} internal links, ${sitemapUrls.length} sitemap URLs checked.`);
if (warnings.length) console.warn(warnings.join('\n'));
if (errors.length) {
  console.error(`\n${errors.length} validation error(s):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log('All production-site checks passed.');
}

import { cp, mkdir, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const adminDir = join(root, 'admin-dashboard');
const adminDist = join(adminDir, 'dist');
const siteDist = join(root, 'site-dist');
const excluded = new Set([
  '.git', '.github', '.vercel', 'node_modules', 'admin-dashboard', 'site-dist',
  'supabase', 'scripts', 'webazi-admin.html', 'package.json', 'package-lock.json',
  '.gitignore', '.vercelignore', 'README.md', 'SECURITY.md', 'vercel.json'
]);

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['ci', '--no-audit', '--no-fund'], { cwd: adminDir, stdio: 'inherit' });
execFileSync(npm, ['run', 'build'], { cwd: adminDir, stdio: 'inherit' });

await rm(siteDist, { recursive: true, force: true });
await mkdir(siteDist, { recursive: true });
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name) || entry.name.startsWith('.env')) continue;
  await cp(join(root, entry.name), join(siteDist, entry.name), { recursive: true, force: true });
}
await cp(adminDist, join(siteDist, 'admin'), { recursive: true });

const enquiryStyles = `<style id="webazi-request-cta-styles">
/* Correct section intro alignment: heading, supporting sentence and CTA belong together */
.sec>.center{
  width:min(100%,780px);
  margin:0 auto 8px!important;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  text-align:center!important;
}
.sec>.center .sec-eyebrow,
.sec>.center .sec-title,
.sec>.center .sec-sub{display:block;width:100%;text-align:center!important;}
.sec>.center .sec-title{
  max-width:100%;
  margin:0 auto 12px;
  line-height:1.18;
  text-wrap:balance;
}
.sec>.center .sec-sub{
  max-width:620px;
  margin:0 auto;
  padding:0 12px;
  line-height:1.65;
  font-size:clamp(.92rem,1.2vw,1rem);
  text-wrap:pretty;
  overflow-wrap:normal;
  word-break:normal;
}
.sec>.center .btn-p{align-self:center;margin-left:auto;margin-right:auto;}
/* Undo overly aggressive global word splitting; only URLs and long tokens may break */
p,li,h1,h2,h3,h4{word-break:normal;overflow-wrap:break-word;}
a,button{word-break:normal;overflow-wrap:anywhere;}
.sec>.center p{max-width:620px;}
@media(max-width:600px){
  .sec>.center{width:100%;padding-inline:4px;}
  .sec>.center .sec-title{font-size:clamp(1.55rem,7vw,2rem);line-height:1.2;}
  .sec>.center .sec-sub{font-size:.9rem;line-height:1.65;padding-inline:8px;}
}
/* Repair uneven desktop card rows and prevent text overflow */
#page-services .grid-4{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;gap:22px;}
#page-services .grid-4>.card{height:100%;min-width:0;}
.vgrid{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;gap:2px;}
.vc{height:100%;min-width:0;overflow-wrap:anywhere;}
.vc h3,.card h3,.price-card h3{line-height:1.35;overflow-wrap:break-word;text-wrap:pretty;}
.vc p,.card p,.price-card p,.plist li{line-height:1.65;overflow-wrap:break-word;word-break:normal;}
.card,.price-card{min-width:0;}
.card-icon,.vc-icon{flex:0 0 auto;}
@media(min-width:761px) and (max-width:1100px){
  #page-services .grid-4{grid-template-columns:repeat(2,minmax(0,1fr));}
  .vgrid{grid-template-columns:repeat(2,minmax(0,1fr));}
}
@media(max-width:760px){
  #page-services .grid-4,.vgrid{grid-template-columns:minmax(0,1fr);gap:14px;}
  .vc{padding:24px 20px;}
  .vc h3,.card h3{font-size:1rem;}
  .vc p,.card p{font-size:.88rem;line-height:1.7;}
}
body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}
/* Consistent request CTA and message-icon alignment */
.wa-btn,.call-btn,.btn-buy,.btn-p,.wa-popup a{
  display:inline-flex;align-items:center;justify-content:center;gap:.65rem;
  text-align:center;line-height:1.35;vertical-align:middle;white-space:normal;
}
.wa-btn,.call-btn{width:100%;min-height:50px;padding:14px 18px;}
.btn-buy{width:100%;min-height:44px;padding:12px 14px;}
.btn-p{min-height:46px;padding:13px 22px;}
.wa-btn i,.call-btn i,.btn-buy i,.btn-p i,.wa-popup a i{
  display:inline-block;flex:0 0 auto;line-height:1;font-size:1.05em;
}
.tb-soc,.fsoc,.ci-icon,.wa-float{
  display:inline-flex;align-items:center;justify-content:center;line-height:1;
}
.tb-soc i,.fsoc i,.ci-icon i,.wa-float i{display:block;line-height:1;}
.mcb-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;line-height:1.25;text-align:center;}
.mcb-btn i{display:block;line-height:1;font-size:1.15rem;}
.cm-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;line-height:1.35;}
.cm-btn i{display:block;line-height:1;font-size:1.35rem;}
.ci-item{display:flex;align-items:center;gap:14px;min-width:0;}
.ci-item>div:last-child{min-width:0;}
.wa-popup a{min-height:42px;padding:10px 14px;text-decoration:none;}
@media(max-width:600px){
  .wa-btn,.call-btn,.btn-buy,.btn-p,.wa-popup a{gap:9px;font-size:14px;}
  .wa-float{width:54px;height:54px;right:16px;bottom:82px;}
  .wa-popup{right:16px;bottom:145px;max-width:min(280px,calc(100vw - 32px));}
}
</style>
`;

// Preserve the visitor's service intent when replacing legacy WhatsApp links with the public request form.
const requestServiceByFile = new Map([
  ['index.html', 'Other'],
  ['web-design.html', 'Web Design'],
  ['seo-services.html', 'SEO Services'],
  ['digital-marketing.html', 'Digital Marketing'],
  ['graphic-design.html', 'Graphic Design'],
  ['rental-management.html', 'Rental Management System'],
  ['pricing.html', 'Other'],
  ['blog/index.html', 'Other'],
  ['blog/website-design-cost-kenya.html', 'Web Design'],
  ['blog/how-to-get-business-on-google-kenya.html', 'SEO Services'],
  ['blog/seo-cost-and-results-kenya.html', 'SEO Services'],
  ['blog/digital-marketing-small-business-kenya.html', 'Digital Marketing'],
  ['blog/online-marketing-platforms-kenya.html', 'Digital Marketing'],
  ['blog/graphic-design-services-kenya.html', 'Graphic Design'],
  ['blog/mpesa-ecommerce-website-kenya.html', 'M-Pesa Integration'],
]);

// Route website enquiry and quote CTAs into the no-login request form instead of WhatsApp.
async function processPublicHtml(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      // The admin application is a separate private workspace; do not rewrite its generated HTML.
      if (entry.name !== 'admin') await processPublicHtml(filePath);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const html = await readFile(filePath, 'utf8');
    // Analytics is consent-gated by the consent manager appended below.
    const relativePath = filePath.slice(siteDist.length + 1).replaceAll('\\', '/');
    const requestService = requestServiceByFile.get(relativePath) || 'Other';
    const requestHref = `/request?service=${encodeURIComponent(requestService)}`;
    const updated = html
.replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, '')
.replace('</head>', '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">\n' + enquiryStyles + '\n<link rel="stylesheet" href="/assets/css/webazi-experience.css">\n<link rel="stylesheet" href="/assets/css/webazi-clarity.css">\n<link rel="stylesheet" href="/assets/css/webazi-cookie-consent.css">\n</head>')
      // Route every public WhatsApp destination to the shared Webazi request form.
      .replace(/https?:\/\/(?:api\.)?whatsapp\.com\/send\?[^\s"'`<>]*/gi, requestHref)
      .replace(/https?:\/\/wa\.me\/[^\s"'`<>]*/gi, requestHref)
      .replace(/whatsapp:\/\/send\?[^\s"'`<>]*/gi, requestHref)
      .replace(/href=["']\/request["']/gi, `href="${requestHref}"`)
      .replaceAll('fab fa-whatsapp', 'fas fa-comment-dots')
      .replaceAll('fa-whatsapp', 'fa-comment-dots')
      .replaceAll('fab fa-comment-dots', 'fas fa-comment-dots')
      .replaceAll('Open WhatsApp Chat', 'Send Request')
      .replaceAll('WhatsApp Us', 'Send a Request')
      .replaceAll('Chat Now', 'Send a Request')
      .replaceAll('aria-label="WhatsApp"', 'aria-label="Send a request"')
      .replaceAll('Order via WhatsApp', 'Send Enquiry')
      .replaceAll('Get This Quote on WhatsApp', 'Request This Quote')
      .replaceAll('Confirm Booking via WhatsApp', 'Confirm Booking')
      .replaceAll('Request Call Back via WhatsApp', 'Request a Call Back')
      .replace('</body>', '<section id="webazi-cookie-banner" role="region" aria-labelledby="webazi-cookie-title" hidden><h2 id="webazi-cookie-title">Help us improve Webazi</h2><p>We use optional Google Analytics to understand how visitors use this website and improve its pages. Analytics stays off unless you allow it. You can change your choice at any time in Cookie settings. <a href="/#page-privacy">Read our privacy policy</a>.</p><div class="webazi-cookie-actions"><button id="webazi-cookie-accept" type="button">Allow analytics</button><button id="webazi-cookie-reject" type="button">Reject optional</button></div></section>\n<button id="webazi-cookie-settings" type="button" hidden>Cookie settings</button>\n<script defer src="/assets/js/webazi-cookie-consent.js"></script>\n<script defer src="/assets/js/webazi-site-motion.js"></script>\n<script defer src="/assets/js/webazi-seasonal.js"></script>\n</body>');
    if (updated !== html) await writeFile(filePath, updated, 'utf8');
  }
}
await processPublicHtml(siteDist);
console.log('Webazi static website and private /admin app assembled in site-dist.');

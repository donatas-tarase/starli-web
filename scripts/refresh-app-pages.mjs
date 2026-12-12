import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const file = path => new URL(path, root);
const read = path => readFileSync(file(path), 'utf8');
const products = JSON.parse(read('labs/products.json'));
const checking = process.argv.includes('--check');
const stale = [];
function save(path, body) {
  if (existsSync(file(path)) && read(path) === body) return;
  if (checking) stale.push(path);
  else writeFileSync(file(path), body);
}

const escape = text => text.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const base = 'https://starli.app';
const market = /^https:\/\/www\.wix\.com\/app-market\/[a-z0-9-]+$/;
const hasText = value => typeof value === 'string' && value.trim().length > 0;
const entries = Object.entries(products);
assert.equal(entries.length, 5);
for (const [slug, app] of entries) {
  assert.match(slug, /^[a-z0-9-]+$/);
  assert.match(app.wix, market);
  assert.match(app.support, /^[a-z]+@starli\.app$/);
  assert.match(app.checked, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(app.name && existsSync(file(app.image.slice(1))), slug);
  assert.match(app.demo, /^(?:\/[a-z/-]+\.html)?#[a-z-]+$/);
  if (app.demo.startsWith('/')) {
    const [path, hash] = app.demo.slice(1).split('#');
    assert.ok(read(path).includes(`id="${hash}"`), app.demo);
  } else {
    assert.equal(app.demo, '#demo', `${slug}: inline demo anchor`);
  }
  assert.ok(Object.hasOwn(app.plans, 'Free'), slug);
  for (const [tier, copy] of Object.entries(app.plans)) {
    assert.ok(['Free', 'Starter', 'Growth', 'Pro'].includes(tier), tier);
    assert.equal(copy.length, 2, `${slug}: ${tier} translations`);
    assert.ok(copy.every(hasText), `${slug}: ${tier} is missing a translation`);
  }
  for (const lang of ['en', 'lt']) {
    const copy = app[lang];
    assert.ok([copy.title, copy.summary, copy.action].every(hasText), `${slug}: ${lang}`);
    assert.equal(copy.steps.length, 3);
    assert.equal(copy.faq.length, 2);
    assert.ok([...copy.steps, ...copy.faq].every(hasText), `${slug}: ${lang} steps and FAQ`);
    if (slug === 'digital-downloads') {
      assert.ok(copy.deliveryChecks.length && copy.deliveryChecks.length === app.en.deliveryChecks.length);
      assert.ok(copy.deliveryChecks.every(row => row.length === 2 && row.every(hasText)), `${slug}: ${lang} delivery checks`);
    }
    if (slug === 'create-your-own-box') {
      assert.equal(copy.orderFaq.length, 2, `${slug}: ${lang} order FAQ`);
      assert.ok(copy.orderFaq.every(hasText), `${slug}: ${lang} order FAQ`);
    }
  }
}

const planChangesOption = process.argv.indexOf('--plan-changes');
if (planChangesOption !== -1) {
  const ref = process.argv[planChangesOption + 1];
  assert.ok(ref && !ref.startsWith('--'), 'Provide the previously published Git ref after --plan-changes.');
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  const commit = git(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).trim();
  const previous = JSON.parse(git(['show', `${commit}:labs/products.json`]));
  const changes = [];
  for (const [slug, app] of entries) {
    const before = previous[slug];
    const plansBefore = before?.plans ?? {};
    const names = new Set([...Object.keys(plansBefore), ...Object.keys(app.plans)]);
    const edits = [];
    for (const name of names) {
      if (!Object.hasOwn(app.plans, name)) edits.push(`removed ${name}`);
      else if (!Object.hasOwn(plansBefore, name)) edits.push(`added ${name}`);
      else if (app.plans[name].some((copy, i) => copy !== plansBefore[name][i])) edits.push(`updated ${name} limits`);
    }
    if (before && before.wix !== app.wix) edits.push(`Wix link changed from ${before.wix}`);
    if (edits.length) changes.push(`- ${app.name} — ${edits.join(', ')}. Review EN/LT support replies and the Wix App Market gallery for ${app.wix}.`);
  }
  for (const [slug, app] of Object.entries(previous)) {
    if (!Object.hasOwn(products, slug)) changes.push(`- ${app.name} — removed from the catalogue. Review EN/LT support replies and the Wix App Market gallery for ${app.wix}.`);
  }
  console.log(changes.length ? changes.join('\n') : 'No plan, product or Wix link changes.');
  if (!checking) process.exit(0);
}

const appPath = (slug, lang) => `${lang === 'lt' ? '/lt' : ''}/labs/${slug}.html`;
const supportOption = process.argv.indexOf('--support');
if (supportOption !== -1) {
  const lang = process.argv[supportOption + 1];
  assert.ok(['en', 'lt'].includes(lang), 'Use --support en or --support lt.');
  const lt = lang === 'lt';
  const heading = lt ? 'Programėlių planų atsakymų šablonai' : 'App plan support replies';
  const replies = entries.map(([slug, app]) => {
    const limits = Object.entries(app.plans).map(([name, translated]) =>
      `- **${name}** · ${translated[lt ? 1 : 0]}`).join('\n');
    return [
      `## ${app.name}`,
      '',
      limits,
      '',
      lt ? 'Jei naudoji ankstesnį planą, jo limitai gali skirtis.' : 'If you use an earlier plan, its limits may differ.',
      '',
      `[${lt ? 'Dabartinės kainos „Wix“' : 'Current pricing on Wix'}](${app.wix}) · [${lt ? 'Planų palyginimas' : 'Compare plans'}](${base}${appPath(slug, lang)}#plans)`,
    ].join('\n');
  });
  console.log([`# ${heading}`, ...replies].join('\n\n'));
  process.exit(0);
}
const link = (href, title, attr = '') => `<a href="${escape(href)}"${attr}>${escape(title)}</a>`;
const markers = (name, body) => `<!-- BEGIN ${name} -->\n${body}\n<!-- END ${name} -->`;
function replaceBlock(page, name, body) {
  const match = new RegExp(`<!-- BEGIN ${name} -->[\\s\\S]*?<!-- END ${name} -->`);
  assert.ok(match.test(page), `Missing block: ${name}`);
  return page.replace(match, () => markers(name, body));
}

function demoMarkup(slug, lt) {
  const local = (en, lithuanian) => lt ? lithuanian : en;
  if (slug === 'smart-cart-upsell') return `
    <div class="app-demo" data-cart-demo>
      <p>${local('Coffee · $22', 'Kava · 22 USD')}</p>
      <div class="app-demo-row" data-filters hidden>${local('Coffee filters · $8', 'Kavos filtrai · 8 USD')}
        <button type="button">${local('Remove filters', 'Pašalinti filtrus')}</button></div>
      <p role="status">${local('Total', 'Iš viso')} <strong data-total>${local('$22', '22 USD')}</strong></p>
      <div class="app-demo-row">
        <button type="button" data-add>${local('Add filters', 'Pridėti filtrų')}</button>
        <button type="button" data-dismiss>${local('Dismiss offer', 'Atmesti pasiūlymą')}</button>
        <button type="button" data-reset>${local('Reset cart', 'Atstatyti krepšelį')}</button>
      </div>
      <details><summary>${local('Checkout offer · Pro', 'Pasiūlymas atsiskaitant · „Pro“')}</summary>
        <p>${local('Sample checkout: Coffee $22. Add coffee filters for $8 before paying. The final total would be $30.', 'Atsiskaitymo pavyzdys. Kava kainuoja 22 USD. Pridėjus filtrų už 8 USD, galutinė suma būtų 30 USD.')}</p></details>
    </div>`;
  if (slug === 'search-filter') return `
    <div class="app-demo" data-search-demo>
      <p>${local('Search for “hoodie”, then enable the sample Pro synonym and search again.', 'Ieškok „hoodie“, tada įjunk pavyzdinį „Pro“ sinonimą ir pakartok paiešką.')}</p>
      <form>
        <div class="app-demo-row">
          <label>${local('Search term', 'Paieškos frazė')} <input name="query" type="search" value="hoodie" required></label>
          <button>${local('Search', 'Ieškoti')}</button>
        </div>
        <div class="app-demo-row">
          <label><input name="synonym" type="checkbox"> ${local('Use synonym · Pro', 'Naudoti sinonimą · „Pro“')}</label>
          <label>${local('Size', 'Dydis')} <select name="size"><option value="">${local('Any', 'Visi')}</option><option>S</option><option>M</option><option>L</option></select></label>
          <label>${local('Min USD', 'Nuo, USD')} <input name="min" type="number" min="0" max="99999"></label>
          <label>${local('Max USD', 'Iki, USD')} <input name="max" type="number" min="0" max="99999"></label>
        </div>
      </form>
      <p role="status" data-status data-empty="${local('No products found.', 'Prekių nerasta.')}" data-found="${local('1 product found.', 'Rasta 1 prekė.')}"></p>
      <div data-result hidden><details><summary>Sweatshirt · ${local('$32', '32 USD')}</summary>
        <p>${local('Sample cotton sweatshirt. Available in M and L.', 'Pavyzdinis medvilninis džemperis. Siūlomi M ir L dydžiai.')}</p></details></div>
    </div>`;
  if (slug === 'workflow-automation') return `
    <div class="app-demo" data-workflow-demo>
      <p>${local('Three independent events for sample order #1042.', 'Trys atskiri bandomojo užsakymo Nr. 1042 įvykiai.')}</p>
      <label><input type="checkbox" data-matches checked> ${local('Order contains the product required by the payment rule', 'Užsakyme yra apmokėjimo taisyklėje nurodyta prekė')}</label>
      <div class="app-demo-row">
        <button type="button" data-event="${local('Succeeded · Packing task created', 'Atlikta · Sukurta pakavimo užduotis')}">${local('Order created', 'Užsakymas sukurtas')}</button>
        <button type="button" data-filtered data-event="${local('Succeeded · Paid customer label applied', 'Atlikta · Pridėta apmokėto užsakymo žyma')}"
          data-skipped="${local('Skipped · Product condition did not match', 'Praleista · Prekės sąlyga neatitiko')}">${local('Order paid', 'Užsakymas apmokėtas')}</button>
        <button type="button" data-event="${local('Succeeded · Follow-up task created', 'Atlikta · Sukurta tolesnio patikrinimo užduotis')}">${local('Order fulfilled', 'Užsakymas įvykdytas')}</button>
        <button type="button" data-reset>${local('Start over', 'Pradėti iš naujo')}</button>
      </div>
      <p role="status">${local('Sample triggers used', 'Pavyzdyje panaudota suveikimų')} <strong data-used>0</strong></p>
      <ul data-log aria-live="polite"></ul>
    </div>`;
  throw new Error(`No inline demo for ${slug}`);
}

function renderProduct(slug, app, lang, index, header, footer) {
  const lt = lang === 'lt';
  const t = (en, lithuanian) => lt ? lithuanian : en;
  const copy = app[lang];
  const path = appPath(slug, lang);
  const alternateEn = base + appPath(slug, 'en');
  const demo = app.demo.startsWith('#') ? demoMarkup(slug, lt) : link(app.demo, copy.action);
  const deliveryChecks = copy.deliveryChecks ? `
  <section id="delivery-checks" aria-labelledby="delivery-checks-title">
    <h2 id="delivery-checks-title">${t('Delivery and access','Pristatymas ir prieiga')}</h2>
    <table class="app-checks" aria-labelledby="delivery-checks-title">
      <thead><tr><th scope="col">${t('Scenario','Scenarijus')}</th><th scope="col">${t('Checked behavior','Patikrinta eiga')}</th></tr></thead>
      <tbody>
${copy.deliveryChecks.map(([name, result]) => `        <tr><th scope="row">${escape(name)}</th><td>${escape(result)}</td></tr>`).join('\n')}
      </tbody>
    </table>
  </section>` : '';
  const review = copy.review ? `
    <section aria-labelledby="review-title">
      <h2 id="review-title">${t('What merchants say on Wix', 'Ką prekybininkai rašo „Wix“')}</h2>
      <figure><blockquote lang="en">“${escape(copy.review[0])}”</blockquote><figcaption>${link(app.wix, copy.review[1])}</figcaption></figure>
    </section>` : '';
  return `<!doctype html>
<html lang="${lang}"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(app.name)} | Starli Labs</title>
  <meta name="description" content="${escape(copy.summary)}">
  <meta property="og:description" content="${escape(copy.summary)}">
  <meta property="og:title" content="${escape(app.name)} | Starli Labs">
  <meta property="og:image" content="${base}/labs/assets/app-studio/${slug}-social.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta property="og:url" content="${base}${path}">
  <link rel="canonical" href="${base}${path}">
  <link rel="alternate" hreflang="en" href="${alternateEn}">
  <link rel="alternate" hreflang="lt" href="${base}${appPath(slug, 'lt')}">
  <link rel="alternate" hreflang="x-default" href="${alternateEn}">
  <link rel="icon" href="/labs/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/labs/portfolio.css">
  <link rel="stylesheet" href="/labs/bold.css">
  <link rel="stylesheet" href="/labs/human.css">
  <link rel="stylesheet" href="/labs/narrative.css">
  <link rel="stylesheet" href="/labs/apps.css">
  <script src="/labs/portfolio.js" defer></script>
  <script src="/labs/apps-demo.js" defer></script>
</head>
<body>
<a class="skip" href="#main">${t('Skip to content','Pereiti prie turinio')}</a>
${header.replace(/<div class="language"[^>]*>.*?<\/div>/s, `<div class="language" aria-label="${t('Language','Kalba')}">${link(appPath(slug,'en'), 'EN', lt ? ' lang="en"' : ' lang="en" aria-current="page"')}<span>/</span>${link(appPath(slug,'lt'),'LT',lt ? ' lang="lt" aria-current="page"' : ' lang="lt"')}</div>`)}
<main id="main" class="wrap app-product">
  <section class="app-hero">
    <div>
      <p class="eyebrow">${escape(app.name)}</p>
      <h1>${escape(copy.title)}</h1>
      <p>${escape(copy.summary)}</p>
      <div class="app-actions">${link(app.demo, copy.action, ' class="button primary-contact"')} ${link(app.wix,t('Get it on Wix','Įdiegti per „Wix“'))}</div>
    </div>
    <img src="${app.image}" width="1200" height="900" alt="" fetchpriority="high">
  </section>
  <section id="demo" aria-labelledby="demo-title">
    <h2 id="demo-title">${escape(copy.action)}</h2>
    <p>${t('This demo uses sample data and makes no purchases.', 'Demonstracijoje naudojami pavyzdiniai duomenys. Mokėjimų nėra.')}</p>
${demo.trimEnd()}
  </section>
  <section aria-labelledby="steps-title">
    <h2 id="steps-title">${t('How to get started','Kaip pradėti')}</h2>
    <ol class="app-steps">${copy.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
  </section>
  <section id="plans" aria-labelledby="plan-title">
    <h2 id="plan-title">${t('Plan limits','Planų limitai')}</h2>
    <div class="apps-grid">${Object.entries(app.plans).map(([tier, text]) => `<article class="apps-card"><h3>${escape(tier)}</h3><p>${escape(text[index])}</p></article>`).join('')}</div>
    <p>${link(app.wix,t('See current pricing on Wix','Žiūrėti dabartines kainas „Wix“'))}</p>
  </section>${review}${deliveryChecks}
  <section id="support" aria-labelledby="faq-title">
    <h2 id="faq-title">${t('Questions and support','Klausimai ir pagalba')}</h2>
    <details><summary>${escape(copy.faq[0])}</summary><p>${escape(copy.faq[1])}</p></details>${copy.orderFaq ?
      `\n    <details><summary>${escape(copy.orderFaq[0])}</summary><p id="order-example">${escape(copy.orderFaq[1])}</p></details>` : ''}
    <p>${link(`mailto:${app.support}`, app.support)}</p>
    ${link(app.wix, t('Get it on Wix','Įdiegti per „Wix“'), ' class="button primary-contact"')}
  </section>
</main>
${footer}
</body></html>\n`;
}

for (const [index, lang] of ['en', 'lt'].entries()) {
  const lt = lang === 'lt';
  const home = lt ? 'lt/index.html' : 'index.html';
  const page = read(home);
  const prefix = lt ? '/lt/' : '/';
  const nav = [
    ['wix-apps', lt ? 'Wix programėlės' : 'Wix Apps'],
    ['demos', lt ? 'Demonstracijos' : 'Demos'],
    ['app-support', lt ? 'Pagalba' : 'Support'],
    ['services', lt ? 'Paslaugos' : 'Services'],
    ['about', lt ? 'Apie mane' : 'About'],
  ].map(([hash, label]) => link(`${prefix}#${hash}`, label)).join('');
  const header = page.match(/<header class="header">.*?<\/header>/s)[0].replace(/(<nav[^>]+>).*?(<\/nav>)/s, `$1${nav}$2`);
  const footer = page.match(/<footer class="footer">.*?<\/footer>/s)[0];
  const cards = entries.map(([slug, app]) => `
    <article class="apps-card">
      <a class="app-thumbnail" href="${appPath(slug, lang)}" aria-label="${escape(app.name)}"><img src="${app.image}" width="1200" height="900" loading="lazy" alt=""></a>
      <h3>${link(appPath(slug, lang), app.name)}</h3>
      <p>${escape(app[lang].summary)}</p>
      <div class="apps-card-links">
        ${link(app.demo.startsWith('#') ? appPath(slug, lang) + app.demo : app.demo, app[lang].action)}
      </div>
    </article>`).join('');
  const catalog = `<section class="section wrap apps-section" id="wix-apps" aria-labelledby="apps-title">
  <div class="section-top"><div><h2 id="apps-title">${lt ? '„Starli Labs“ Wix programėlės' : 'Wix apps by Starli Labs'}</h2></div>
  <p>${link(appPath('work', lang),lt ? 'Visi darbai ↗' : 'View portfolio ↗')}</p></div>
  <div class="apps-grid apps-section" id="demos">${cards}
  </div>
  <p class="apps-section" id="app-support">${lt ? 'Reikia pagalbos?' : 'Need app support?'} ${link('mailto:support@starli.app', 'support@starli.app')}</p>
</section>`;
  save(home, replaceBlock(page.replace(/<header class="header">.*?<\/header>/s, () => header), 'WIX APPS', catalog));
  for (const [slug, app] of entries) save(appPath(slug, lang).slice(1), renderProduct(slug, app, lang, index, header, footer));
}

if (stale.length) {
  console.error('Run node scripts/refresh-app-pages.mjs. Stale pages:', stale.join(', '));
  process.exitCode = 1;
}

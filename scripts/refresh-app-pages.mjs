import { cartMarkup } from './cart-demo.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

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
const versioned = path => `/${path}?v=${createHash('sha256').update(read(path)).digest('hex').slice(0, 8)}`;
function destination(slug, lang) {
  const app = products[slug];
  if (!app.demo.startsWith('/')) return appPath(slug, lang);
  return (lang === 'lt' ? '/lt' : '') + app.demo.split('#')[0];
}
const landing = (slug, lang) => destination(slug, lang) + (slug === 'create-your-own-box' ? '#build' : '');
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
      `[${lt ? 'Dabartinės kainos „Wix“' : 'Current pricing on Wix'}](${app.wix}) · [${lt ? 'Planų palyginimas' : 'Compare plans'}](${base}${destination(slug, lang)}#plans)`,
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

// Use the same product identity on both languages and on Wix. Prices and
// reviews stay on the listing so they cannot age out in search metadata.
function productHead(slug, app, lang) {
  const url = base + destination(slug, lang);
  const description = app[lang].summary;
  const name = app.name + (lang === 'lt' ? ' – „Wix Stores“ programėlė' : ' for Wix Stores');
  const image = base + '/labs/assets/app-studio/' + slug + '-social.jpg';
  const product = {
    '@context': 'https://schema.org',
    '@type': 'WebPage', '@id': url + '#webpage',
    name, url, description, image, inLanguage: lang,
    isPartOf: { '@type': 'WebSite', '@id': base + '/#website', name: 'Starli Labs', url: base + '/' },
    publisher: { '@type': 'Organization', '@id': base + '/#organization', name: 'Starli Labs', url: base + '/' },
    mainEntity: {
      '@type': 'Service', '@id': base + destination(slug, 'en') + '#app',
      name: app.name, description, sameAs: app.wix,
      serviceType: lang === 'lt' ? '„Wix Stores“ programėlė' : 'Wix Stores app',
      provider: { '@id': base + '/#organization' }
    }
  };
  return `<title>${escape(name)} | Starli Labs</title>
  <meta name="description" content="${escape(description)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:title" content="${escape(name)} | Starli Labs">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta property="og:url" content="${url}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="en" href="${base}${destination(slug, 'en')}">
  <link rel="alternate" hreflang="lt" href="${base}${destination(slug, 'lt')}">
  <link rel="alternate" hreflang="x-default" href="${base}${destination(slug, 'en')}">
  <script type="application/ld+json">${JSON.stringify(product).replaceAll('<', '\\u003c')}</script>`;
}

function demoMarkup(slug, lt) {
  const local = (en, lithuanian) => lt ? lithuanian : en;
  if (slug === 'search-filter') return `
    <div class="app-demo" data-search-demo>
      <p>${local('Search for “hoodie”, then enable the synonym and search again.', 'Ieškok „hoodie“, tada įjunk sinonimą ir pakartok paiešką.')}</p>
      <form>
        <div class="app-demo-row">
          <label>${local('Search term', 'Paieškos frazė')} <input name="query" type="search" value="hoodie" required></label>
          <button>${local('Search', 'Ieškoti')}</button>
        </div>
        <div class="app-demo-row">
          <label><input name="synonym" type="checkbox"> ${local('Use synonym', 'Naudoti sinonimą')}</label>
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
      <p>${local('Choose an event to see what it triggers for order #1042.', 'Pasirink įvykį ir pažiūrėk, kas nutiks užsakymui Nr. 1042.')}</p>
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

// Retain old bookmarks while sending visitors straight to the working examples.
function renderAlias(slug, app, lang) {
  const path = destination(slug,lang);
  const target = landing(slug,lang);
  const box = slug === 'create-your-own-box';
  return `<!doctype html>
<html lang="${lang}"><head>
  <meta charset="utf-8">
  <title>${escape(app.name)} | Starli Labs</title>
  <link rel="canonical" href="${base}${path}">
  <script>
    const target = new URL('${target}', location.origin);
    const aliases = { '#demo': '${box ? '#build' : '#demo'}', '#demo-title': '${box ? '#build' : '#demo'}', '#plan-title': '#plans', '#faq-title': '#faq', '#review-title': '#reviews', '#steps-title': '#setup', '#delivery-checks-title': '#delivery-checks' };
    target.hash = aliases[location.hash] || location.hash || target.hash;
    location.replace(target);
  </script>
  <noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body>${link(target, app.name)}</body></html>\n`;
}

function renderProduct(slug, app, lang, index, header, footer) {
  if (app.demo.startsWith('/')) return renderAlias(slug, app, lang);
  const lt = lang === 'lt';
  const t = (en, lithuanian) => lt ? lithuanian : en;
  const cart = slug === 'smart-cart-upsell';
  const copy = app[lang];
  const menu = [
    [lt ? '/lt/#wix-apps' : '/#wix-apps', t('All Wix apps', 'Visos programėlės')],
    ['#demo', t('Demo', 'Išbandyti')],
    ['#setup', t('Setup', 'Diegimas')],
    ['#plans', t('Plans', 'Planai')],
    ['#support', t('Support', 'Pagalba')],
  ].map(([href,label]) => link(href, label)).join('');
  header = header.replace(/(<nav[^>]+>).*?(<\/nav>)/s, `$1${menu}$2`)
    .replace(/<a class="contact-small".*?<\/a>/, '');
  const review = copy.review ? `
    <section aria-labelledby="review-title">
      <h2 id="review-title">${t('What merchants say on Wix', 'Ką prekybininkai rašo „Wix“')}</h2>
      <figure><blockquote lang="en">“${escape(copy.review[0])}”</blockquote><figcaption>${link(app.wix, copy.review[1])}</figcaption></figure>
    </section>` : '';
  return `<!doctype html>
<html lang="${lang}"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  ${productHead(slug, app, lang)}
  <link rel="icon" href="/labs/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/labs/portfolio.css">
  <link rel="stylesheet" href="/labs/bold.css">
  <link rel="stylesheet" href="/labs/human.css">
  <link rel="stylesheet" href="/labs/narrative.css">
  <link rel="stylesheet" href="${versioned('labs/apps.css')}">
  <script src="/labs/portfolio.js" defer></script>
  ${cart ? `<link rel="stylesheet" href="${versioned('labs/cart-demo.css')}">
  <script src="${versioned('labs/cart-demo.js')}" defer></script>` : '<script src="/labs/apps-demo.js" defer></script>'}
</head>
<body>
<a class="skip" href="#main">${t('Skip to content','Pereiti prie turinio')}</a>
${header.replace(/<div class="language"[^>]*>.*?<\/div>/s, `<div class="language" aria-label="${t('Language','Kalba')}">${link(appPath(slug,'en'), 'EN', lt ? ' lang="en"' : ' lang="en" aria-current="page"')}<span>/</span>${link(appPath(slug,'lt'),'LT',lt ? ' lang="lt" aria-current="page"' : ' lang="lt"')}</div>`)}
<main id="main" class="wrap app-product">
  <div class="app-hero">
    <div class="app-intro">
      <p class="eyebrow">${escape(app.name)}</p>
      <h1>${escape(copy.title)}</h1>
      <p>${escape(copy.summary)}</p>
      ${link(app.wix,t('Get it on Wix','Įdiegti per „Wix“'), ' class="button primary-contact"')}
    </div>
    <section id="demo" aria-labelledby="demo-title"${cart ? ' data-cart-demo' : ''}>${cart ? cartMarkup(t) : `
      <h2 id="demo-title">${escape(copy.action)}</h2>
      ${demoMarkup(slug, lt).trim()}`}
      <p class="demo-note">${t('Sample data only. No purchases or store changes.', 'Naudojami pavyzdiniai duomenys. Parduotuvė nesikeičia, mokėjimų nėra.')}</p>
    </section>
  </div>
  <section id="setup" aria-labelledby="steps-title">
    <h2 id="steps-title">${t('How to get started','Kaip pradėti')}</h2>
    <ol class="app-steps">${copy.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
  </section>
  <section id="plans" aria-labelledby="plan-title">
    <h2 id="plan-title">${t('Plan limits','Planų limitai')}</h2>
    <div class="apps-grid">${Object.entries(app.plans).map(([tier, text]) => `<article class="apps-card"><h3>${escape(tier)}</h3><p>${escape(text[index])}</p></article>`).join('')}</div>
    <p>${link(app.wix,t('See current pricing on Wix','Žiūrėti dabartines kainas „Wix“'))}</p>
  </section>${review}
  <section id="support" aria-labelledby="faq-title">
    <h2 id="faq-title">${t('Help','Pagalba')}</h2>
    <div>
      <details open><summary>${escape(copy.faq[0])}</summary><p>${escape(copy.faq[1])}</p></details>
      <p>${t('Still have a question?', 'Turi kitą klausimą?')} ${link(`mailto:${app.support}`, t('Email app support', 'Parašyk pagalbos komandai'))}</p>
    </div>
  </section>
</main>
${footer}
</body></html>\n`;
}

for (const [index, lang] of ['en', 'lt'].entries()) {
  const lt = lang === 'lt';
  const home = lt ? 'lt/index.html' : 'index.html';
  const page = read(home).replace(/\/labs\/apps\.css(\?v=\w+)?/, versioned('labs/apps.css'));
  const work = appPath('work',lang).slice(1);
  save(work, read(work).replace(/\/labs\/apps\.css(\?v=\w+)?/, versioned('labs/apps.css')));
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
      <a class="app-thumbnail" href="${landing(slug, lang)}" aria-label="${escape(app.name)}"><img src="${app.image}" width="1200" height="900" loading="lazy" alt=""></a>
      <h3>${link(landing(slug, lang), app.name)}</h3>
      <p>${escape(app[lang].summary)}</p>
      <div class="apps-card-links">
        ${link(destination(slug, lang) + '#' + app.demo.split('#')[1], app[lang].action)}
      </div>
    </article>`).join('');
  const catalog = `<section class="section wrap apps-section" id="wix-apps" aria-labelledby="apps-title">
  <div class="section-top"><div><h2 id="apps-title">${lt ? '„Starli Labs“ Wix programėlės' : 'Wix apps by Starli Labs'}</h2></div>
  <p>${link(appPath('work', lang),lt ? 'Visi darbai ↗' : 'View portfolio ↗')}</p></div>
  <div class="apps-grid apps-section" id="demos">${cards}
  </div>
  <p class="apps-section" id="app-support">${lt ? 'Reikia pagalbos?' : 'Need app support?'} ${link('mailto:support@starli.app', lt ? 'Parašyk mums' : 'Email Starli Labs')}</p>
</section>`;
  save(home, replaceBlock(page.replace(/<header class="header">.*?<\/header>/s, () => header), 'WIX APPS', catalog));
  const overview = prefix.slice(1) + 'index.md';
  const summary = entries.map(([slug, app]) =>
    `- [${app.name}](${base}${landing(slug, lang)}) — ${app[lang].summary}`).join('\n');
  const markdown = read(overview);
  const updated = markdown.replace(/(## Wix (?:apps|programėlės)\n\n)(?:- .+\n)+/, (_, title) => title + summary + '\n');
  assert.ok(updated.includes(summary), 'Missing text catalog in ' + overview);
  save(overview, updated);
  for (const [slug, app] of entries) save(appPath(slug, lang).slice(1), renderProduct(slug, app, lang, index, header, footer));
}

// The two full storefront demos are their product pages. Keep plan and help
// copy in sync with support replies without replacing the live demo controls.
const translated = (tag, en, lt) => `<${tag} data-lt="${escape(lt)}">${escape(en)}</${tag}>`;
for (const [slug, app] of entries.filter(([, app]) => app.demo.startsWith('/'))) {
  const path = destination(slug,'en').slice(1);
  const box = slug === 'create-your-own-box';
  const { en, lt } = app;
  const tiers = Object.entries(app.plans).map(([tier, [english, lithuanian]]) =>
    `          <article class="${box ? 'box-plan' : 'dd-card'}"><h3>${escape(tier)}</h3>${translated('p', english, lithuanian)}</article>`).join('\n');
  let page = replaceBlock(read(path), 'DEMO PLANS', `        <div class="${box ? 'box-section-heading' : 'dd-section-head'}">${translated('h2','Plan limits','Planų limitai')}</div>
        <div class="${box ? 'box-plan-grid' : 'dd-card-grid'}">
${tiers}
        </div>
        <p class="${box ? 'box-plan-links' : 'dd-source'}">${link(app.wix,'See current pricing on Wix ↗',' data-lt="Žiūrėti dabartines kainas „Wix“ ↗"')}</p>`);
  const faq = `        <details>${translated('summary', en.faq[0], lt.faq[0])}${translated('p', en.faq[1], lt.faq[1])}</details>`;
  if (box) {
    page = replaceBlock(page, 'DEMO HELP', `${faq}
        <details id="order-example">${translated('summary', en.orderFaq[0], lt.orderFaq[0])}${translated('p', en.orderFaq[1], lt.orderFaq[1])}</details>`);
  } else {
    const checks = en.deliveryChecks.map(([title, note], i) =>
      `          ${translated('dt', title, lt.deliveryChecks[i][0])}${translated('dd', note, lt.deliveryChecks[i][1])}`).join('\n');
    page = replaceBlock(page, 'DEMO HELP', `${faq}
        <details id="delivery-checks">
          ${translated('summary','Which files can buyers access and for how long?', 'Kuriuos failus pirkėjas gali pasiekti ir kiek laiko?')}
          <dl>
${checks}
          </dl>
        </details>`);
    page = replaceBlock(page, 'DEMO STEPS', `          <ol>${en.steps.map((step,i) => translated('li',step,lt.steps[i])).join('')}</ol>`);
  }
  page = page.replace(/\/labs\/demo-page\.js(\?v=\w+)?/,versioned('labs/demo-page.js'))
    .replace(/\/labs\/app-showcase\.css(\?v=\w+)?/,versioned('labs/app-showcase.css'));
  page = replaceBlock(page, 'PRODUCT META', '  ' + productHead(slug, app, 'en'));
  const lead = `<p class="${box ? 'box' : 'dd'}-lead" data-lt="${escape(lt.summary)}">${escape(en.summary)}</p>`;
  page = page.replace(/<p class="(?:dd|box)-lead" [^>]*>[^<]+<\/p>/, () => lead);
  assert.ok(page.includes(lead), 'Missing lead for ' + slug);
  save(path, page);

  // Render translated text as HTML for visitors and crawlers without JS.
  // Product demos and quoted reviews keep their original language.
  const localized = replaceBlock(page, 'PRODUCT META', '  ' + productHead(slug, app, 'lt'))
    .replace('<html lang="en">', '<html lang="lt">')
    .replace(/ data-lt="([^"]*)">[^<]*/g, (_, text) => '>' + text)
    .replaceAll('href="/"', 'href="/lt/"')
    .replace('aria-label="Demo navigation"', 'aria-label="Demonstracija"')
    .replace('aria-label="Support and privacy"', 'aria-label="Pagalba ir privatumas"')
    .replace(`data-language href="${destination(slug, 'lt')}"`, `data-language href="/${path}"`);
  assert.ok(!localized.includes(' data-lt=') && localized.includes(`data-language href="/${path}"`));
  save('lt/' + path, localized);
}

if (stale.length) {
  console.error('Run node scripts/refresh-app-pages.mjs. Stale pages:', stale.join(', '));
  process.exitCode = 1;
}

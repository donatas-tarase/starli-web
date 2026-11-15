import { ReadingMeter } from './dd-reading-state.mjs';

const article = document.querySelector('[data-dd-reading]');
const config = document.querySelector('script[data-dd-analytics]');
const measurementId = config?.dataset.measurementId;
const language = document.documentElement.lang === 'lt' ? 'lt' : 'en';
const params = new URLSearchParams(location.search);
const preview = params.get('analytics_debug') === '1' || !['starli.app', 'www.starli.app'].includes(location.hostname);
const consentKey = 'starli-dd-analytics-v1';
const excludedKey = 'starli-dd-analytics-excluded';
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* This page's choice still works. */ } };
if (params.get('analytics') === 'off') save(excludedKey, 'yes');
if (params.get('analytics') === 'on') save(excludedKey, 'no');

if (article && /^G-[A-Z0-9]+$/.test(measurementId || '')) setup();

function setup() {
  const copy = language === 'lt' ? {
    title: 'Padėsi suprasti, ar straipsnis naudingas?',
    text: 'Su tavo sutikimu „Google Analytics“ matuos aktyvų skaitymo laiką, slinkimą ir paspaudimus į programėlę. Analitikai naudojami slapukai. Straipsnį gali skaityti ir nesutikęs.',
    allow: 'Leisti analitiką', deny: 'Neleisti analitikos', settings: 'Analitikos pasirinkimas', privacy: 'Privatumas',
    excluded: 'Šioje naršyklėje straipsnio analitika išjungta.',
  } : {
    title: 'Help us understand whether this article is useful?',
    text: 'With your consent, Google Analytics measures active reading time, scrolling and clicks to the app. Analytics uses cookies. You can read the article without accepting.',
    allow: 'Allow analytics', deny: 'Reject analytics', settings: 'Analytics preferences', privacy: 'Privacy',
    excluded: 'Article analytics is disabled in this browser.',
  };
  let enabled = false;
  let initialized = false;
  let consent = read(consentKey);
  let meter;
  let diagnostic;
  const blocked = () => read(excludedKey) === 'yes' || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || navigator.webdriver === true;
  const panel = document.createElement('section');
  panel.className = 'dd-analytics-choice';
  panel.setAttribute('aria-label', copy.settings);
  panel.innerHTML = `<div><strong>${copy.title}</strong><p>${copy.text} <a href="/privacy.html#article-analytics">${copy.privacy}</a></p></div><div class="dd-analytics-actions"><button type="button" data-choice="yes">${copy.allow}</button><button type="button" data-choice="no">${copy.deny}</button></div>`;
  panel.hidden = consent === 'yes' || consent === 'no' || blocked();
  document.body.append(panel);
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'dd-analytics-settings';
  settings.textContent = copy.settings;
  document.querySelector('.footer-links')?.append(settings);
  settings.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.querySelector('button').focus();
  });
  const stop = () => {
    enabled = false;
    // Disable first; removing the loader alone would not stop an already loaded tag.
    window[`ga-disable-${measurementId}`] = true;
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (!/^_ga(?:_|$)/.test(name)) continue;
      for (const domain of ['', location.hostname, '.starli.app']) {
        document.cookie = `${name}=; Max-Age=0; path=/;${domain ? ` domain=${domain};` : ''} SameSite=Lax; Secure`;
      }
    }
  };
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-choice]');
    if (!button) return;
    consent = button.dataset.choice;
    save(consentKey, consent);
    panel.hidden = true;
    if (consent === 'yes' && !blocked()) start();
    else stop();
  });
  window.addEventListener('storage', event => {
    if (event.key === consentKey || event.key === excludedKey) {
      // Apply withdrawal immediately across tabs. Grant requires a deliberate reload.
      if (read(consentKey) !== 'yes' || blocked()) stop();
    }
  });
  if (preview) {
    diagnostic = document.createElement('details');
    diagnostic.className = 'dd-analytics-debug';
    diagnostic.innerHTML = '<summary>Analytics preview — no events sent to Google</summary><pre></pre>';
    document.body.append(diagnostic);
  }
  if (blocked()) {
    settings.title = copy.excluded;
    panel.querySelector('p').textContent += ` ${copy.excluded}`;
    panel.querySelector('[data-choice="yes"]').disabled = true;
  }
  if (consent === 'yes' && !blocked()) start();

  function start() {
    if (enabled) return;
    // Restart local state after withdrawing/regranting: no pre-consent history is replayed.
    enabled = true;
    window[`ga-disable-${measurementId}`] = false;
    if (!preview && !initialized) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      });
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      window.gtag('js', new Date());
      window.gtag('config', measurementId, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: `https://starli.app${location.pathname}`, page_referrer: '',
        cookie_expires: 60 * 60 * 24 * 180, cookie_update: false,
      });
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.append(tag);
      initialized = true;
    }
    meter = new ReadingMeter((name, data) => {
      if (!enabled || blocked()) return;
      const payload = { ...data, article_id: 'digital-product-delivery', article_language: language,
        page_location: `https://starli.app${location.pathname}`, page_referrer: '', send_to: measurementId };
      if (preview) {
        diagnostic.querySelector('pre').textContent += `${name} ${JSON.stringify(payload)}\n`;
      } else window.gtag('event', name, payload);
    });
    meter.start(performance.now());
    update();
  }

  function visible() {
    const rect = article.getBoundingClientRect();
    return document.visibilityState === 'visible' && document.hasFocus() && rect.bottom > 0 && rect.top < innerHeight;
  }
  function update() {
    if (!enabled) return;
    const now = performance.now();
    meter.setActive(now, visible());
    const rect = article.getBoundingClientRect();
    meter.scroll(100 * (Math.min(innerHeight, rect.bottom) - rect.top) / rect.height);
  }
  for (const name of ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel']) {
    window.addEventListener(name, event => {
      if (!enabled || !event.isTrusted) return;
      meter.input(performance.now());
      update();
    }, { passive: true });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  window.addEventListener('focus', update);
  window.addEventListener('blur', () => {
    if (!enabled) return;
    meter.setActive(performance.now(), false);
    meter.flush(performance.now());
  });
  document.addEventListener('visibilitychange', () => {
    update();
    if (enabled && document.visibilityState !== 'visible') meter.flush(performance.now());
  });
  window.addEventListener('pagehide', () => {
    if (!enabled) return;
    meter.setActive(performance.now(), false);
    meter.flush(performance.now());
  });
  window.addEventListener('pageshow', update);
  setInterval(() => {
    update();
    if (enabled) meter.flush(performance.now());
  }, 15000);
  // A separate clock preserves the idle boundary and avoids long background timer gaps.
  setInterval(update, 1000);
  for (const name of ['click', 'auxclick']) {
    document.addEventListener(name, event => {
      if (!enabled || !event.isTrusted || (name === 'auxclick' && event.button !== 1)) return;
      const link = event.target.closest('[data-dd-app-link]');
      if (!link || !article.parentElement.contains(link)) return;
      meter.input(performance.now());
      update();
      meter.click(performance.now());
      // Do not delay, cancel or rewrite the app link.
    });
  }
}

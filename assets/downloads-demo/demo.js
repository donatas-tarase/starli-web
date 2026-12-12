const walkthrough = document.querySelector('[data-walkthrough]');

if (walkthrough) {
  const tablist = walkthrough.querySelector('[role="tablist"]');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function activate(index, moveFocus = false) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });

    if (moveFocus) tabs[index].focus();
  }

  tablist.addEventListener('click', event => {
    const index = tabs.indexOf(event.target.closest('[role="tab"]'));
    if (index !== -1) activate(index);
  });

  tablist.addEventListener('keydown', event => {
    const current = tabs.indexOf(document.activeElement);
    const nextByKey = {
      ArrowLeft: (current + tabs.length - 1) % tabs.length,
      ArrowRight: (current + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.hasOwn(nextByKey, event.key)) return;

    event.preventDefault();
    activate(nextByKey[event.key], true);
  });

  walkthrough.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => activate(Number(button.dataset.step), true));
    button.hidden = false;
  });

  panels.forEach((panel, index) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabs[index].id);
    panel.tabIndex = 0;
  });
  const syncPreviewFromUrl = () => {
    const index = panels.findIndex(panel => '#' + panel.id === window.location.hash);
    if (index !== -1) activate(index);
  };

  document.querySelectorAll('[data-preview-step]').forEach(link => {
    link.addEventListener('click', () => activate(Number(link.dataset.previewStep)));
  });

  activate(0);
  syncPreviewFromUrl();
  window.addEventListener('hashchange', syncPreviewFromUrl);
  tablist.hidden = false;
}

const lab = document.querySelector('[data-lab]');

if (lab) {
  const plans = { free: 0, growth: 1, pro: 2 };
  const planButtons = [...lab.querySelectorAll('[data-plan]')];
  const featureButtons = [...lab.querySelectorAll('[data-feature]')];
  const featurePanels = [...lab.querySelectorAll('[data-feature-panel]')];
  const fieldsets = [...lab.querySelectorAll('[data-min-plan]')];
  const get = id => lab.querySelector('#' + id);

  let plan = 'growth';
  let feature = 'rules';
  let revoked = false;
  let expired = false;
  let downloads = {};

  const limit = get('rule-limit');
  const scope = get('rule-scope');
  const expiry = get('rule-expiry');
  const days = get('rule-days');
  const date = get('rule-date');
  const file = get('demo-file');
  const downloadButton = get('rule-download');
  const revokeButton = get('rule-revoke');
  const expiryButton = get('rule-simulate-expiry');
  const ruleResult = lab.querySelector('.dd-demo-result');
  const count = lab.querySelector('[data-rule-count]');
  const windowLabel = lab.querySelector('[data-rule-window]');

  function activeDownloadKey() {
    return plan !== 'free' && scope.value === 'file' ? file.value : 'order';
  }

  function updateRules() {
    const isFree = plan === 'free';
    const maximum = isFree ? 5 : Number(limit.value);
    const expiryMode = isFree ? 'payment' : expiry.value;
    const duration = isFree ? '30' : days.value;
    const remaining = Math.max(0, maximum - (downloads[activeDownloadKey()] ?? 0));
    const hasDownloads = !maximum || remaining > 0;
    const canDownload = !revoked && !expired && hasDownloads;
    const hasStarted = Object.values(downloads).some(total => total > 0);

    lab.querySelector('[data-expiry-days]').hidden = !['payment', 'first'].includes(expiryMode);
    lab.querySelector('[data-expiry-date]').hidden = expiryMode !== 'fixed';
    lab.querySelector('[data-rule-note]').textContent = isFree
      ? 'Free includes 5 downloads per order and 30-day access. Growth unlocks custom rules and revoke or restore.'
      : 'Choose a limit for the whole order or for each file. Try a download, then revoke access or preview an expired link.';

    const fixedDate = date.valueAsDate
      ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(date.valueAsDate)
      : 'the date you choose';
    const expiryText = {
      payment: 'Expires ' + duration + ' days after payment',
      first: duration + ' days from the first download' + (hasStarted ? '' : ' · countdown has not started'),
      fixed: 'Expires on ' + fixedDate,
      lifetime: 'No expiry',
    };

    const remainingText = maximum
      ? remaining + (remaining === 1 ? ' download left' : ' downloads left')
      : 'Unlimited downloads';
    count.textContent = revoked ? 'Access revoked' : expired ? 'Access expired' : !hasDownloads ? 'Limit reached' : remainingText;
    count.toggleAttribute('data-blocked', !canDownload);
    windowLabel.textContent = expiryText[expiryMode];
    downloadButton.disabled = !canDownload;
    revokeButton.textContent = revoked ? 'Restore access' : 'Revoke access';
    expiryButton.hidden = expiryMode === 'lifetime' || (expiryMode === 'first' && !hasStarted);
    expiryButton.textContent = expired ? 'Return to active link' : 'Preview after expiry';
  }

  function resetRules() {
    revoked = false;
    expired = false;
    downloads = {};
    ruleResult.textContent = '';
    updateRules();
  }

  function updateEmail() {
    const canBrand = plan !== 'free';
    const canEdit = plan === 'pro';
    const brand = canBrand && get('demo-brand').value.trim() || 'Digital Downloads';
    const accent = canBrand ? get('demo-accent').value : '#6dbaa1';
    const outline = canEdit && get('demo-button-style').value === 'outline';
    const standardSubject = 'Your files are ready';
    const standardMessage = 'Thanks for your purchase. Use the button below to access your files.';
    const badge = lab.querySelector('.dd-sample-logo');
    const emailButton = lab.querySelector('[data-email-accent]');
    const channels = accent.slice(1).match(/.{2}/g).map(value => {
      const channel = parseInt(value, 16) / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    });
    const luminance = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
    const onAccent = luminance > .179 ? '#101828' : '#fff';

    lab.querySelector('[data-email-brand]').textContent = brand;
    lab.querySelector('[data-email-subject]').textContent = canEdit && get('demo-subject').value.trim() || standardSubject;
    lab.querySelector('[data-email-message]').textContent = canEdit && get('demo-message').value.trim() || standardMessage;
    badge.hidden = !canBrand || !get('demo-logo').checked;
    badge.textContent = brand[0].toUpperCase();
    badge.style.backgroundColor = accent;
    badge.style.color = onAccent;
    emailButton.style.backgroundColor = outline ? '#fff' : accent;
    emailButton.style.borderColor = accent;
    emailButton.style.color = outline ? '#101828' : onAccent;
    lab.querySelector('[data-email-note]').textContent = {
      free: 'Free sends the standard download-ready email. Growth adds store branding and Pro adds content and design controls.',
      growth: 'Growth adds a name, logo and accent color to the download-ready email. Choose Pro to edit its content and button style.',
      pro: 'Pro also lets you configure no-download check-ins and reminders before or after access expires.',
    }[plan];
  }

  function updateStamp() {
    const pro = plan === 'pro';
    const content = pro ? get('stamp-content').value : 'both';
    const position = pro ? get('stamp-position').value : 'diagonal';
    const opacity = pro ? Number(get('stamp-opacity').value) : 35;
    const values = {
      both: 'jules@example.com · Order #1042',
      email: 'jules@example.com',
      order: 'Order #1042',
      name: 'Jules Harper · Order #1042',
      license: 'Licensed to jules@example.com',
    };
    const stamp = lab.querySelector('[data-stamp-preview]');
    stamp.textContent = values[content];
    stamp.dataset.position = position;
    stamp.style.opacity = opacity / 100;
    get('stamp-opacity-value').value = opacity + '%';
    lab.querySelector('[data-pdf-note]').textContent = pro
      ? 'Use your own stamp text and choose buyer and order fields, placement and opacity. Apply it to the first page or every page.'
      : 'Pro only. The example shows a buyer-specific watermark. Choose Pro to edit it.';
  }

  function updatePlan() {
    planButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.plan === plan)));
    fieldsets.forEach(fieldset => { fieldset.disabled = plans[plan] < plans[fieldset.dataset.minPlan]; });
    limit.value = plan === 'free' ? '5' : '3';
    scope.value = 'order';
    expiry.value = 'payment';
    days.value = plan === 'free' ? '30' : '14';
    resetRules();
    updateEmail();
    updateStamp();
  }

  function updateFeature() {
    featureButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.feature === feature)));
    featurePanels.forEach(panel => { panel.hidden = panel.id !== 'feature-' + feature; });
  }

  planButtons.forEach(button => button.addEventListener('click', () => {
    if (plan === button.dataset.plan) return;
    plan = button.dataset.plan;
    updatePlan();
  }));
  featureButtons.forEach(button => button.addEventListener('click', () => {
    feature = button.dataset.feature;
    updateFeature();
  }));
  [limit, scope, expiry, days, date].forEach(control => control.addEventListener('change', resetRules));
  file.addEventListener('change', () => { ruleResult.textContent = ''; updateRules(); });
  downloadButton.addEventListener('click', () => {
    const key = activeDownloadKey();
    downloads[key] = (downloads[key] ?? 0) + 1;
    ruleResult.textContent = 'Sample download counted.';
    updateRules();
  });
  revokeButton.addEventListener('click', () => {
    revoked = !revoked;
    ruleResult.textContent = revoked ? 'The buyer can no longer download.' : 'The buyer’s access has been restored.';
    updateRules();
  });
  expiryButton.addEventListener('click', () => {
    expired = !expired;
    ruleResult.textContent = expired ? 'Downloads are blocked after expiry.' : 'The demo is back before the expiry date.';
    updateRules();
  });
  lab.querySelector('#feature-email').addEventListener('input', updateEmail);
  lab.querySelector('#feature-pdf').addEventListener('input', updateStamp);

  function syncFeatureFromUrl() {
    const match = featureButtons.find(button => '#feature-' + button.dataset.feature === location.hash);
    if (!match) return;
    feature = match.dataset.feature;
    if (feature === 'pdf') plan = 'pro';
    updatePlan();
    updateFeature();
  }

  lab.querySelector('[data-open-delivery]').addEventListener('click', () => {
    feature = 'rules';
    updateFeature();
    downloadButton.focus();
  });
  const version = get('sample-version');
  function showEdition(updated) {
    version.setAttribute('aria-pressed', String(updated));
    version.textContent = updated ? 'Return to original edition' : 'Open updated edition';
    lab.querySelector('[data-edition]').textContent = updated ? 'Studio guide · Edition 2' : 'Studio guide · Edition 1';
  }
  version.addEventListener('click', () => showEdition(version.getAttribute('aria-pressed') !== 'true'));
  get('demo-reset').addEventListener('click', () => {
    lab.querySelectorAll('input, textarea').forEach(input => {
      if (input.type === 'checkbox') input.checked = input.defaultChecked;
      else input.value = input.defaultValue;
    });
    lab.querySelectorAll('select').forEach(select => {
      select.selectedIndex = Math.max(0, [...select.options].findIndex(option => option.defaultSelected));
    });
    plan = 'growth';
    feature = 'rules';
    showEdition(false);
    updatePlan();
    updateFeature();
  });

  updatePlan();
  updateFeature();
  syncFeatureFromUrl();
  window.addEventListener('hashchange', syncFeatureFromUrl);
  lab.querySelector('.dd-plan-switch').hidden = false;
  lab.querySelector('.dd-lab-features').hidden = false;
}

const cart = document.querySelector('[data-cart-demo]');
if (cart) {
  const filters = cart.querySelector('[data-filters]');
  const total = cart.querySelector('[data-total]');
  const add = cart.querySelector('[data-add]');
  const dismiss = cart.querySelector('[data-dismiss]');
  function show({ added = false, dismissed = false } = {}) {
    filters.hidden = !added;
    add.hidden = added || dismissed;
    dismiss.hidden = added || dismissed;
    total.textContent = new Intl.NumberFormat(document.documentElement.lang, {
      style: 'currency', currency: 'USD', maximumFractionDigits: 0,
    }).format(added ? 30 : 22);
  }
  const reset = cart.querySelector('[data-reset]');
  add.addEventListener('click', () => {
    show({ added: true });
    filters.querySelector('button').focus();
  });
  dismiss.addEventListener('click', () => {
    show({ dismissed: true });
    reset.focus();
  });
  filters.querySelector('button').addEventListener('click', () => {
    show();
    add.focus();
  });
  reset.addEventListener('click', () => show());
}

const search = document.querySelector('[data-search-demo]');
if (search) {
  const form = search.querySelector('form');
  const result = search.querySelector('[data-result]');
  const status = search.querySelector('[data-status]');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const term = data.get('query').trim().toLowerCase();
    const min = data.get('min');
    const max = data.get('max');
    const matchesTerm = term === 'sweatshirt' || (term === 'hoodie' && data.has('synonym'));
    const matchesFilters = ['','M','L'].includes(data.get('size')) &&
      (!min || Number(min) <= 32) && (!max || Number(max) >= 32);
    result.hidden = !(matchesTerm && matchesFilters);
    status.textContent = result.hidden ? status.dataset.empty : status.dataset.found;
    if (result.hidden) result.querySelector('details').open = false;
  });
}

const workflow = document.querySelector('[data-workflow-demo]');
if (workflow) {
  let used = 0;
  const log = workflow.querySelector('[data-log]');
  const count = workflow.querySelector('[data-used]');
  const events = [...workflow.querySelectorAll('[data-event]')];
  events.forEach(button => button.addEventListener('click', () => {
    const matches = !button.hasAttribute('data-filtered') ||
      workflow.querySelector('[data-matches]').checked;
    if (matches) used += 1;
    const item = document.createElement('li');
    item.textContent = matches ? button.dataset.event : button.dataset.skipped;
    log.append(item);
    button.disabled = true;
    count.textContent = String(used);
    (events.find(event => !event.disabled) ?? workflow.querySelector('[data-reset]')).focus();
  }));
  workflow.querySelector('[data-reset]').addEventListener('click', () => {
    used = 0;
    log.replaceChildren();
    count.textContent = '0';
    events.forEach(button => { button.disabled = false; });
    workflow.querySelector('[data-matches]').checked = true;
    events[0].focus();
  });
}

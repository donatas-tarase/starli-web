(() => {
  const cart = document.querySelector('[data-cart-demo]');
  const get = selector => cart.querySelector(selector);
  const lt = document.documentElement.lang === 'lt';
  const t = (en, lithuanian) => lt ? lithuanian : en;
  const money = new Intl.NumberFormat(lt ? 'lt-LT' : 'en-US', { style: 'currency', currency: 'USD' });
  const price = cents => money.format(cents / 100);
  const prices = { coffee: 2200, filters: 800 };
  const threshold = 4000;
  const examples = {
    complementary: {
      product: 'filters', discount: 0,
      badge: get('.sc-eyebrow').textContent,
      title: get('.sc-title').textContent,
      body: get('.sc-body').textContent,
      add: get('.sc-add').textContent,
    },
    extra_unit: {
      product: 'coffee', discount: 550,
      badge: t('Second bag · 25% off', 'Antrai pakuotei – 25 %'),
      title: t('One more bag of House Blend?', 'Dar vieną „House Blend“ pakuotę?'),
      body: t('Save $5.50 on your second bag of coffee.', 'Už antrą kavos pakuotę mokėsi 5,50 USD mažiau.'),
      add: t('Add a second bag', 'Pridėti antrą'),
    },
    spend_threshold: {
      product: 'filters', discount: 400,
      badge: t('Spend $40 · Save 50%', 'Nuo 40 USD – 50 % nuolaida'),
      title: t('Your cart unlocked half-price filters', 'Kavos filtrai už pusę kainos'),
      body: t('Spend $40 or more on coffee to get one pack of filters for $4.', 'Perkant kavos už 40 USD ar daugiau, viena filtrų pakuotė kainuoja 4 USD.'),
      add: t('Add filters', 'Pridėti filtrų'),
    },
  };
  const lines = [...cart.querySelectorAll('[data-line]')];
  const choices = [...cart.querySelectorAll('[data-example]')];
  const feedback = get('[data-feedback]');
  const reset = get('[data-reset]');
  const checkout = get('[data-checkout]');
  const back = get('[data-back]');
  let example, qty, dismissed, preview;

  function render() {
    const offer = examples[example];
    const count = qty.coffee + qty.filters;
    const qualifies = qty.coffee * prices.coffee >= (example === 'spend_threshold' ? threshold : prices.coffee);
    const accepted = qualifies && (offer.product === 'coffee' ? qty.coffee >= 2 : qty.filters > 0);
    let total = 0;
    for (const line of lines) {
      const id = line.dataset.line;
      const regular = prices[id] * qty[id];
      const discount = accepted && id === offer.product ? offer.discount : 0;
      line.hidden = !qty[id];
      line.querySelector('[data-qty]').textContent = qty[id];
      line.querySelector('[data-minus]').disabled = qty[id] <= 1;
      line.querySelector('[data-line-price]').textContent = price(regular - discount);
      line.querySelector('del').hidden = !discount;
      line.querySelector('del').textContent = price(regular);
      total += regular - discount;
    }
    get('[data-count]').textContent = count;
    get('[data-total]').textContent = price(total);
    get('[data-empty]').hidden = count > 0;
    get('[data-cart-title]').hidden = preview;
    get('[data-checkout-title]').hidden = !preview;
    checkout.hidden = preview || !count;
    back.hidden = !preview;
    cart.classList.toggle('is-checkout', preview);
    get('.sc-offer').hidden = !qualifies || accepted || dismissed;
    feedback.textContent = '';
    if (accepted && offer.discount) {
      feedback.textContent = t('You saved ', 'Sutaupei ') + price(offer.discount);
    } else if (example === 'spend_threshold' && qty.coffee === 1 && !dismissed) {
      feedback.textContent = t('Add a second bag of coffee to reach $40 and get half-price filters.',
        'Pridėk antrą kavos pakuotę, kad suma pasiektų 40 USD ir filtrams gautum 50 % nuolaidą.');
    }
  }

  function start(type) {
    example = type;
    qty = { coffee: type === 'spend_threshold' ? 2 : 1, filters: 0 };
    dismissed = false;
    preview = false;
    for (const choice of choices) choice.setAttribute('aria-pressed', choice.dataset.example === type);
    const offer = examples[type];
    get('.sc-eyebrow').textContent = offer.badge;
    get('.sc-title').textContent = offer.title;
    get('.sc-body').textContent = offer.body;
    get('.sc-image').className = 'cart-photo sc-image ' + offer.product;
    get('.sc-product-name').textContent = get(`[data-line="${offer.product}"] .cart-name span`).textContent;
    get('.sc-prices strong').textContent = price(prices[offer.product] - offer.discount);
    get('.sc-prices del').hidden = !offer.discount;
    get('.sc-prices del').textContent = price(prices[offer.product]);
    get('[data-add]').textContent = offer.add;
    render();
  }

  for (const choice of choices) choice.onclick = () => start(choice.dataset.example);
  reset.onclick = () => start(example);
  for (const line of lines) {
    const id = line.dataset.line;
    line.querySelector('[data-plus]').onclick = () => { qty[id]++; render(); };
    line.querySelector('[data-minus]').onclick = event => {
      qty[id]--;
      render();
      if (event.currentTarget.disabled) line.querySelector('[data-plus]').focus();
    };
    line.querySelector('[data-remove]').onclick = () => {
      qty[id] = 0;
      render();
      (get('.sc-offer').hidden ? reset : get('[data-add]')).focus();
    };
  }
  get('[data-add]').onclick = () => {
    const id = examples[example].product;
    qty[id]++;
    render();
    if (example === 'complementary') feedback.textContent = t('✓ Filters added', '✓ Filtrai pridėti');
    const undo = id === 'coffee' ? '[data-minus]' : '[data-remove]';
    (preview ? back : get(`[data-line="${id}"] ${undo}`)).focus();
  };
  get('[data-dismiss]').onclick = () => {
    dismissed = true;
    render();
    reset.focus();
  };
  checkout.onclick = () => { preview = true; render(); back.focus(); };
  back.onclick = () => { preview = false; render(); checkout.focus(); };
  start('complementary');
})();

// Static counterpart of Smart Cart's wix/src/offer-element.ts (single product option).
// The storefront example needs no Wix session, catalog access or purchase flow.
export function cartMarkup(t) {
  const coffee = t('House Blend Coffee', 'Kava „House Blend“');
  const filters = t('Paper Coffee Filters', 'Popieriniai kavos filtrai');
  function line(id, name, detail) {
    return `
        <div class="cart-line" data-line="${id}"${id === 'filters' ? ' hidden' : ''}>
          <span class="cart-photo ${id}" aria-hidden="true"></span>
          <div class="cart-name"><span>${name}</span><small>${detail}</small></div>
          <button type="button" data-remove aria-label="${t('Remove', 'Pašalinti')} · ${name}">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 5h18M9 5V2h6v3M5 5l1 16h12l1-16M10 9v8m4-8v8"/></svg>
          </button>
          <div class="cart-quantity">
            <button type="button" data-minus aria-label="${t('Decrease quantity', 'Sumažinti kiekį')} · ${name}">−</button>
            <span data-qty>1</span>
            <button type="button" data-plus aria-label="${t('Increase quantity', 'Padidinti kiekį')} · ${name}">+</button>
          </div>
          <span class="cart-price"><del hidden></del> <span data-line-price>${t('$22.00', '22,00 USD')}</span></span>
        </div>`;
  }
  return `
      <div class="cart-types" role="group" aria-label="${t('Offer type', 'Pasiūlymo tipas')}">
        <button type="button" data-example="complementary" aria-pressed="true">${t('Complementary product', 'Susijusi prekė')}</button>
        <button type="button" data-example="extra_unit" aria-pressed="false">${t('Extra unit', 'Papildomas vienetas')}<small>Pro</small></button>
        <button type="button" data-example="spend_threshold" aria-pressed="false">${t('Spend threshold', 'Krepšelio suma')}<small>Pro</small></button>
      </div>
      <div class="cart-head">
        <h2 id="demo-title"><span data-cart-title>${t('Cart', 'Krepšelis')}</span><span data-checkout-title hidden>${t('Order summary', 'Užsakymo suvestinė')}</span> (<span data-count>1</span>)</h2>
        <button type="button" data-reset>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3v7h7M3 10a9 9 0 1 1 1.4 7"/></svg>
          ${t('Reset cart', 'Pradėti iš naujo')}
        </button>
      </div>
      <div class="cart-lines">${line('coffee', coffee, t('Whole bean · 250 g', 'Kavos pupelės · 250 g'))}${line('filters', filters, t('100 filters', '100 vnt.'))}
        <p data-empty hidden>${t('Your cart is empty.', 'Krepšelis tuščias.')}</p>
      </div>
      <article class="sc-offer">
        <div class="sc-heading">
          <p class="sc-eyebrow">${t('A little something extra', 'Dar šis tas prie kavos')}</p>
          <h3 class="sc-title">${t('Make it a perfect brew', 'Ar turi kavos filtrų?')}</h3>
          <p class="sc-body">${t('Paper filters that pair perfectly with your coffee.', 'Pakuotėje – 100 popierinių filtrų lašelinei kavavirei.')}</p>
        </div>
        <div class="sc-product">
          <span class="cart-photo sc-image filters" aria-hidden="true"></span>
          <div class="sc-product-detail">
            <strong class="sc-product-name">${filters}</strong>
            <div class="sc-prices"><strong>${t('$8.00', '8,00 USD')}</strong><del hidden></del></div>
            <div class="sc-actions">
              <button type="button" class="sc-add" data-add>${t('Add filters', 'Pridėti filtrų')}</button>
              <button type="button" class="sc-dismiss" data-dismiss>${t('No thanks', 'Ne, ačiū')}</button>
            </div>
          </div>
        </div>
        <p class="sc-notice">${t('Physical items may require delivery. Review shipping at checkout.', 'Pristatymo sąlygas galėsi peržiūrėti atsiskaitydamas.')}</p>
      </article>
      <div role="status" aria-atomic="true">
        <p data-feedback></p>
        <p class="cart-total">${t('Estimated total', 'Preliminari suma')} <strong data-total>${t('$22.00', '22,00 USD')}</strong></p>
      </div>
      <button type="button" data-checkout>${t('Preview checkout · Pro', 'Atsiskaitymo peržiūra · „Pro“')}</button>
      <button type="button" data-back hidden>${t('Back to cart', 'Grįžti į krepšelį')}</button>
      <noscript>${t('Enable JavaScript to try the offers.', 'Įjunk „JavaScript“, kad išbandytum pasiūlymus.')}</noscript>`;
}

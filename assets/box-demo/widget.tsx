import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BundleBuilderView, boxChoices, type BoxOffer, type CartState } from '@box-app/BundleBuilderView';
import { formatBundlePrice } from '@box-app/currency';
import {
  DEFAULT_BUNDLE_APPEARANCE,
  groupQuantityRange,
  parseBundleDefinition,
  validateBundleSelection,
  type BundleAppearance,
  type BundleDefinition,
  type BundleItem,
  type BundleSelection,
} from '@box-app/domain';
import {
  bundleBasePriceMinor,
  bundleItemPriceMinor,
  bundlePriceMode,
  calculateBundlePriceMinor,
} from '@box-app/pricing';
import './widget-shell.css';

type DemoProduct = {
  name: string;
  thumbnailUrl: string;
  variants: { id: string; name: string; priceMinor: number }[];
};

const catalog: Record<string, DemoProduct> = {
  'chocolate-chip': {
    name: 'Chocolate chip',
    thumbnailUrl: '/assets/box-demo/catalog/chocolate-chip.webp',
    variants: [
      { id: 'classic', name: 'Classic', priceMinor: 0 },
      { id: 'extra-chocolate', name: 'Extra chocolate', priceMinor: 100 },
    ],
  },
  'double-chocolate': {
    name: 'Double chocolate',
    thumbnailUrl: '/assets/box-demo/catalog/double-chocolate.webp',
    variants: [{ id: 'standard', name: 'Standard', priceMinor: 0 }],
  },
  'salted-caramel': {
    name: 'Salted caramel',
    thumbnailUrl: '/assets/box-demo/catalog/salted-caramel.webp',
    variants: [{ id: 'standard', name: 'Standard', priceMinor: 100 }],
  },
  'gift-box': {
    name: 'Signature gift box',
    thumbnailUrl: '/assets/box-demo/catalog/gift-box.webp',
    variants: [
      { id: 'natural-kraft', name: 'Natural kraft', priceMinor: 0 },
      { id: 'midnight-black', name: 'Midnight black', priceMinor: 300 },
    ],
  },
  'gift-wrap': {
    name: 'Gift wrap',
    thumbnailUrl: '/assets/box-demo/catalog/gift-wrap.webp',
    variants: [{ id: 'standard', name: 'Standard', priceMinor: 400 }],
  },
  'gift-card': {
    name: 'Greeting card',
    thumbnailUrl: '/assets/box-demo/catalog/gift-card.webp',
    variants: [{ id: 'standard', name: 'Standard', priceMinor: 200 }],
  },
};

const currency = 'USD';
const giftCookies: BundleItem[] = ['chocolate-chip', 'double-chocolate', 'salted-caramel'].flatMap(productId =>
  catalog[productId].variants.map(({ id }) => ({ productId, variantId: id, pricing: { mode: 'catalog' } }))
);

const appearance: BundleAppearance = {
  ...DEFAULT_BUNDLE_APPEARANCE,
  layout: 'grid',
  design: {
    copy: {
      addToCart: 'Add to demo cart',
      added: 'Your box was added to the demo cart.',
      viewCart: 'View demo cart',
    },
    gap: 12,
    imageSize: 70,
    parts: {
      title: { weight: 'bold', color: '#202020' },
      step: { weight: 'bold', size: 17 },
      primary: { border: '#202020', radius: 8 },
      secondary: { border: '#D2D2D2', radius: 8 },
    },
  },
};

const definitions = [
  parseBundleDefinition({
    id: 'cookie-sampler',
    title: 'Cookie Sampler',
    description: 'Free example · Pick any four cookies in a single step at a fixed price.',
    status: 'active',
    currency,
    fixedPriceMinor: 1600,
    pricing: { mode: 'fixed' },
    groups: [{
      id: 'cookies',
      title: 'Pick your cookies',
      description: 'Mix flavors or choose four of the same.',
      requiredQuantity: 4,
      items: giftCookies.map(({ productId, variantId }) => ({ productId, variantId })),
    }],
    appearance: {
      ...DEFAULT_BUNDLE_APPEARANCE,
      design: { copy: appearance.design?.copy },
    },
  }),
  parseBundleDefinition({
    id: 'cookie-gift-box',
    title: 'Cookie Gift Box',
    description: 'Pro example · Choose packaging, mix four cookies, and add optional extras.',
    status: 'active',
    currency,
    pricing: { mode: 'mixed', basePriceMinor: 2000 },
    groups: [{
      id: 'packaging',
      title: 'Choose your packaging',
      description: 'Natural kraft is included. Upgrade to midnight black for $3.',
      requiredQuantity: 1,
      items: catalog['gift-box'].variants.map(({ id }) => ({
        productId: 'gift-box', variantId: id, pricing: { mode: 'catalog' },
      })),
    }, {
      id: 'cookies',
      title: 'Pick your cookies',
      description: 'Four cookies are included. Premium choices add $1 each.',
      requiredQuantity: 4,
      items: giftCookies,
    }, {
      id: 'extras',
      title: 'Add a finishing touch',
      description: 'Add up to two extras or skip this step.',
      minQuantity: 0,
      maxQuantity: 2,
      items: [
        { productId: 'gift-wrap', variantId: 'standard', pricing: { mode: 'catalog' } },
        { productId: 'gift-card', variantId: 'standard', pricing: { mode: 'catalog' } },
      ],
    }],
    appearance,
  }),
];

const definitionsById = new Map(definitions.map(definition => [definition.id, definition]));

function catalogPrice(item: BundleItem) {
  return catalog[item.productId]?.variants.find(variant => variant.id === item.variantId)?.priceMinor;
}

const offers: BoxOffer[] = definitions.map(definition => {
  const variable = bundlePriceMode(definition) !== 'fixed';
  return {
    id: definition.id,
    title: definition.title,
    description: definition.description,
    price: variable ? undefined : formatBundlePrice(definition.currency, definition.fixedPriceMinor),
    pricing: { currency: definition.currency, base: bundleBasePriceMinor(definition), variable },
    appearance: definition.appearance,
    groups: definition.groups.map(group => ({
      id: group.id,
      title: group.title,
      description: group.description,
      ...groupQuantityRange(group),
      choices: boxChoices(group.items, catalog, (item, amount) => bundleItemPriceMinor(definition, item, amount)),
    })),
  };
});

type CartEntry = {
  id: number;
  definition: BundleDefinition;
  selections: BundleSelection[];
  price: number;
};

function selectedItemName({ productId, variantId }: BundleSelection) {
  const product = catalog[productId];
  if (product.variants.length === 1) return product.name;
  const variant = product.variants.find(({ id }) => id === variantId);
  return variant ? `${product.name} · ${variant.name}` : product.name;
}

function BoxDemo() {
  const cartDialog = useRef<HTMLDialogElement>(null);
  const [showOrder, setShowOrder] = useState(false);
  const nextId = useRef(1);
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [cartState, setCartState] = useState<CartState>('idle');

  function openCart() {
    cartDialog.current?.showModal();
  }

  function addToCart(boxId: string, selection: BundleSelection[], expectedPrice?: number) {
    if (cartState === 'added') return;
    const definition = definitionsById.get(boxId);
    if (!definition) return;

    try {
      const { selections } = validateBundleSelection(definition, selection);
      const price = calculateBundlePriceMinor(definition, selections, catalogPrice);
      if (price === undefined || price !== expectedPrice) {
        setCartState('failed');
        return;
      }

      const entry = { id: nextId.current++, definition, selections, price };
      setEntries(current => [...current, entry]);
      setCartState('added');
    } catch {
      setCartState('failed');
    }
  }

  function removeFromCart(id: number) {
    setEntries(current => current.filter(entry => entry.id !== id));
    setCartState('idle');
  }

  const total = entries.reduce((sum, entry) => sum + entry.price, 0);

  return <div className="box-preview">
    <div className="box-preview-toolbar">
      <p>Demo store · No orders or payments</p>
      <button type="button" className="box-cart-button" onClick={openCart}>
        Demo cart <span aria-label={`${entries.length} boxes`}>{entries.length}</span>
      </button>
    </div>
    <div className="box-preview-widget" onFocus={event => {
      const heading = event.target;
      if (!heading.matches('h2[data-box-part="title"][tabindex="-1"]')) return;
      const { top, bottom } = heading.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) heading.scrollIntoView({ block: 'start' });
    }}>
      <BundleBuilderView
        boxes={offers}
        cartState={cartState}
        onAdd={addToCart}
        onChange={() => setCartState('idle')}
        onViewCart={openCart}
      />
    </div>
    <dialog ref={cartDialog} className="box-cart-dialog" aria-labelledby="box-demo-cart-title" onClose={() => setShowOrder(false)}>
      <div className="box-cart-heading">
        <h2 id="box-demo-cart-title" aria-live="polite">{showOrder ? 'Sample order' : 'Demo cart'}</h2>
        <button type="button" className="box-cart-button" onClick={() => cartDialog.current?.close()}>Close</button>
      </div>
      {entries.length ? <>
        {showOrder && <p className="box-cart-note">Preview only. No order was placed or payment taken.</p>}
        <ol className="box-cart-entries">
          {entries.map(({ id, definition, selections, price }) => <li key={id} className="box-cart-entry">
            <div className="box-cart-entry-top">
              <h3>{definition.title}</h3>
              <strong>{formatBundlePrice(currency, price)}</strong>
            </div>
            <ul className="box-cart-contents">
              {selections.map(item => <li key={`${item.groupId}:${item.productId}:${item.variantId}`}>
                {item.quantity} × {selectedItemName(item)}
              </li>)}
            </ul>
            {!showOrder && <button type="button" className="box-cart-button" onClick={() => removeFromCart(id)}
              aria-label={`Remove ${definition.title}`}>Remove</button>}
          </li>)}
        </ol>
        <p className="box-cart-total"><strong>{showOrder ? 'Order total' : 'Subtotal'}</strong><strong>{formatBundlePrice(currency, total)}</strong></p>
        <button type="button" className="box-cart-button box-order-toggle" onClick={() => {
          setShowOrder(!showOrder);
          cartDialog.current?.scrollTo(0, 0);
        }}>
          {showOrder ? 'Back to demo cart' : 'View sample order'}
        </button>
      </> : <p>Your demo cart is empty.</p>}
      {!showOrder && <p className="box-cart-note">Your selections stay on this page. The prices and products are for demonstration.</p>}
      {entries.length > 0 && <a className="box-button box-button-dark"
        href="https://www.wix.com/app-market/starli-labs-create-your-own-bundle"
        target="_blank" rel="noopener noreferrer">Make this box in your store</a>}
    </dialog>
  </div>;
}

const mount = document.getElementById('box-demo-root');
if (mount) createRoot(mount).render(<BoxDemo />);

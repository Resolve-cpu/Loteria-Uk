// Monthly subscriptions → a Stripe Customer + Subscription. The first month is
// paid now through the subscription's first invoice.
const { getStripe, priceCart, validateCustomer, newReference, orderMetadata, handle } = require('./_lib');
const { DRAW_NAME } = require('./_catalog');

// Finds the monthly Price for a plan, creating the Product/Price the first time.
async function monthlyPrice(stripe, item) {
  const lookup = `dreamworth_${item.id}_gbp_monthly`;
  const found = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const product = await stripe.products.create({
    name: `Dreamworth monthly subscription — ${item.entries} entries`,
    metadata: { plan: item.id, entries: String(item.entries) },
  });
  const price = await stripe.prices.create({
    product: product.id,
    currency: 'gbp',
    unit_amount: Math.round(item.price * 100),
    recurring: { interval: 'month' },
    lookup_key: lookup,
  });
  return price.id;
}

module.exports = handle(async (body) => {
  const order = priceCart(body.cart, 'sub');
  const customer = validateCustomer(body.customer);
  const stripe = getStripe();
  const reference = newReference();
  const metadata = orderMetadata(reference, order, customer, DRAW_NAME);

  const price = await monthlyPrice(stripe, order.items[0]);
  const stripeCustomer = await stripe.customers.create({
    email: customer.email,
    name: customer.name,
    phone: customer.phone,
    address: {
      line1: customer.address.line1, line2: customer.address.line2 || undefined,
      city: customer.address.city, state: customer.address.county || undefined,
      postal_code: customer.address.postcode, country: 'GB',
    },
    metadata,
  });

  const subscription = await stripe.subscriptions.create({
    customer: stripeCustomer.id,
    items: [{ price }],
    payment_behavior: 'default_incomplete',
    payment_settings: { save_default_payment_method: 'on_subscription' },
    expand: ['latest_invoice.payment_intent'],
    metadata,
  });

  const intent = subscription.latest_invoice && subscription.latest_invoice.payment_intent;
  if (!intent || !intent.client_secret) throw new Error('Subscription has no payment to confirm');
  return { clientSecret: intent.client_secret, reference };
});

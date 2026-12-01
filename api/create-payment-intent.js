// One-off entry bundles → a single Stripe PaymentIntent.
const { getStripe, priceCart, validateCustomer, newReference, orderMetadata, handle } = require('./_lib');
const { DRAW_NAME } = require('./_catalog');

module.exports = handle(async (body) => {
  const order = priceCart(body.cart, 'one');
  const customer = validateCustomer(body.customer);
  const stripe = getStripe();
  const reference = newReference();

  const intent = await stripe.paymentIntents.create({
    amount: order.amountPence,
    currency: 'gbp',
    automatic_payment_methods: { enabled: true },
    receipt_email: customer.email,
    description: `${DRAW_NAME} — ${order.entries} entries (${reference})`,
    metadata: orderMetadata(reference, order, customer, DRAW_NAME),
  });

  return { clientSecret: intent.client_secret, reference };
});

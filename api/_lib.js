const crypto = require('crypto');
const Stripe = require('stripe');
const { BUNDLES, SUBSCRIPTIONS, MONTHLY_LIMIT_GBP } = require('./_catalog');

class PublicError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; this.public = true; }
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith('sk_')) throw new PublicError('Payments are not set up yet.', 503);
  return Stripe(key, { apiVersion: '2023-10-16' });
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

// Prices the basket on the server. kind: 'one' (bundles) or 'sub' (one subscription).
function priceCart(cart, kind) {
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) throw new PublicError('Your basket is empty.');
  const ids = Object.keys(cart);
  if (!ids.length) throw new PublicError('Your basket is empty.');
  const catalog = kind === 'sub' ? SUBSCRIPTIONS : BUNDLES;
  const other = kind === 'sub' ? BUNDLES : SUBSCRIPTIONS;
  const items = [];
  for (const id of ids) {
    if (other[id]) throw new PublicError('Subscriptions and bundles must be checked out separately.');
    const p = catalog[id];
    const qty = Number(cart[id]);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 50) throw new PublicError('Your basket has an invalid item. Please refresh and try again.');
    items.push({ id, qty, price: p.price, entries: p.entries });
  }
  if (kind === 'sub' && (items.length !== 1 || items[0].qty !== 1)) throw new PublicError('Choose one subscription at a time.');
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  if (total > MONTHLY_LIMIT_GBP) throw new PublicError(`The most you can spend is £${MONTHLY_LIMIT_GBP} per month.`);
  return {
    items,
    totalGbp: total,
    amountPence: Math.round(total * 100),
    entries: items.reduce((s, i) => s + i.entries * i.qty, 0),
    summary: items.map(i => `${i.id}x${i.qty}`).join(','),
  };
}

const clip = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);

function validateCustomer(c) {
  if (!c || typeof c !== 'object') throw new PublicError('Please fill in your details.');
  const a = c.address || {};
  const out = {
    name: clip(c.name, 120), email: clip(c.email, 200).toLowerCase(), phone: clip(c.phone, 40), dob: clip(c.dob, 10),
    address: { line1: clip(a.line1), line2: clip(a.line2), city: clip(a.city, 100), county: clip(a.county, 100), postcode: clip(a.postcode, 10).toUpperCase(), country: 'GB' },
    marketing: c.marketing === true,
  };
  if (!out.name || !out.phone || !out.address.line1 || !out.address.city || !out.address.postcode) throw new PublicError('Please fill in all the required fields.');
  if (!/^\S+@\S+\.\S+$/.test(out.email)) throw new PublicError('Please enter a valid email address.');
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/.test(out.address.postcode)) throw new PublicError('Please enter a valid UK postcode.');
  const dob = new Date(out.dob);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.dob) || isNaN(dob)) throw new PublicError('Please enter your date of birth.');
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--;
  if (age < 18) throw new PublicError('You must be 18 or over to enter.');
  if (c.ageConfirmed !== true || c.termsAccepted !== true) throw new PublicError('Please confirm you are 18+ and a UK resident, and accept the Official Rules.');
  return out;
}

function newReference() {
  return 'DW-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

// Shared metadata saved on every payment/subscription in Stripe (visible in the Dashboard).
function orderMetadata(ref, order, customer, drawName) {
  return {
    reference: ref,
    draw: drawName,
    items: order.summary,
    entries: String(order.entries),
    entrant_name: customer.name,
    entrant_dob: customer.dob,
    entrant_phone: customer.phone,
    address: [customer.address.line1, customer.address.line2, customer.address.city, customer.address.county, customer.address.postcode].filter(Boolean).join(', ').slice(0, 480),
    marketing_opt_in: customer.marketing ? 'yes' : 'no',
    age_and_terms_confirmed: 'yes',
  };
}

function handle(fn) {
  return async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    try {
      const body = await readBody(req);
      const result = await fn(body);
      send(res, 200, result);
    } catch (err) {
      if (err && err.public) return send(res, err.status, { error: err.message });
      console.error(err);
      // Card errors from Stripe are safe to show; anything else gets a generic message.
      const msg = err && err.type === 'StripeCardError' ? err.message : 'Something went wrong starting your payment. Please try again.';
      send(res, 500, { error: msg });
    }
  };
}

module.exports = { PublicError, getStripe, priceCart, validateCustomer, newReference, orderMetadata, handle, send };

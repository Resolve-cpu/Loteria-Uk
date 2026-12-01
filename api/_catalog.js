// Prices and entries for every product. The server always prices the basket
// from this list, never from what the browser sends.
// If you change a price here, change it in index.html too (BUNDLES / SUBS).
const BUNDLES = {
  b10:  { price: 10,  entries: 15 },
  b15:  { price: 15,  entries: 20 },
  b25:  { price: 25,  entries: 40 },
  b50:  { price: 50,  entries: 85 },
  b150: { price: 150, entries: 320 },
};

const SUBSCRIPTIONS = {
  s10: { price: 10, entries: 65 },
  s15: { price: 15, entries: 100 },
  s25: { price: 25, entries: 200 },
  s50: { price: 50, entries: 640 },
};

// Most a person can spend in one order (the Official Rules limit is £500 per month).
const MONTHLY_LIMIT_GBP = 500;

const DRAW_NAME = 'East Road House Draw';

module.exports = { BUNDLES, SUBSCRIPTIONS, MONTHLY_LIMIT_GBP, DRAW_NAME };

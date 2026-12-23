/** A customer can have a billing portal without having a paid storage plan. */
export function activePaidPlan(subscription) {
  const plan = subscription?.plan?.trim().toLowerCase();
  const state = subscription?.status?.split(' ')[0];
  return !plan || plan === 'free' || ['canceled', 'incomplete_expired'].includes(state)
    ? null
    : plan;
}

/** Resolve the next billing destination; errors must never fall back to purchase. */
export async function subscriptionCheckout(api, priceId) {
  const subscription = await api.get('/billing/subscription-status');
  if (typeof subscription?.plan !== 'string' || !subscription.plan.trim() ||
      typeof subscription.status !== 'string' || !subscription.status.trim()) {
    throw new Error('Unable to verify your subscription. Please try again.');
  }
  const openPortal = () => api.post('/billing/create-portal-session');
  if (activePaidPlan(subscription)) {
    return openPortal();
  }
  try {
    return await api.post('/billing/create-checkout-session', { price_id: priceId });
  } catch (error) {
    // Stripe may know about a subscription before our webhook has updated the
    // local account. The API's 409 is authoritative; never retry as a purchase.
    if (error?.status === 409) return openPortal();
    throw error;
  }
}

import type { SubscriptionStatusResponse } from './api-client';
import type { License } from './plugins/access-client';
import { activePaidPlan } from './subscription-checkout.mjs';

type Plan = Pick<SubscriptionStatusResponse, 'plan' | 'status' | 'can_manage_billing'>;
type PluginLicense = Pick<License, 'productId' | 'kind' | 'status' | 'subscription'>;

/** A bundle member or a perpetual purchase isn't a recurring subscription. */
export function allPluginsSubscription(licenses: readonly PluginLicense[]) {
  for (const license of licenses) {
    if (license.productId !== 'cadencea.all-plugins' || license.kind !== 'subscription') continue;
    const details = license.subscription as {
      status?: unknown;
      cancelAtPeriodEnd?: unknown;
      currentPeriodEnd?: unknown;
    } | null;
    const state = typeof details?.status === 'string' ? details.status : undefined;
    if (state === 'canceled' || state === 'incomplete_expired') continue;
    // A paused or delinquent subscription can still be billed even when plugin access expired.
    if (!state && license.status !== 'active') continue;
    return {
      state,
      ending: details?.cancelAtPeriodEnd === true,
      periodEnd: typeof details?.currentPeriodEnd === 'string' ? details.currentPeriodEnd : null,
    };
  }
  return null;
}

export function canManageBilling(plan: Plan, hasPluginsSubscription: boolean): boolean {
  return plan.can_manage_billing ?? (Boolean(activePaidPlan(plan)) || hasPluginsSubscription);
}

/** Keep a price/configuration 409 distinct from a subscription conflict. */
export function isSubscriptionConflict(error: unknown): boolean {
  const failure = error as { status?: number; code?: string; message?: string } | null;
  return failure?.status === 409 && (
    failure.code === 'subscription_conflict' ||
    (failure.code === 'not_entitled' && failure.message === 'You already have All Plugins')
  );
}

/** Recheck just before checkout. A delayed webhook can leave the displayed licenses behind Stripe. */
export async function allPluginsDestination(
  interval: 'month' | 'year',
  actions: {
    licenses: () => Promise<readonly PluginLicense[]>;
    checkout: (interval: 'month' | 'year') => Promise<string>;
    portal: () => Promise<string>;
  },
) {
  if (allPluginsSubscription(await actions.licenses())) return actions.portal();
  try {
    return await actions.checkout(interval);
  } catch (error) {
    if (isSubscriptionConflict(error)) return actions.portal();
    throw error;
  }
}

export function formatInvoiceAmount(amountMinor: number, currency: string): string {
  if (!Number.isSafeInteger(amountMinor) || !/^[a-z]{3}$/i.test(currency ?? '')) return '—';
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amountMinor / 10 ** digits);
}

/** Only the API's current account state can be shown on the checkout return page. */
export function activeStoragePlan(plan: Plan | null): string | null {
  return plan?.status?.split(' ')[0] === 'active' ? activePaidPlan(plan) : null;
}

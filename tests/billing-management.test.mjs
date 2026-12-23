import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  activeStoragePlan,
  allPluginsDestination,
  allPluginsSubscription,
  canManageBilling,
  formatInvoiceAmount,
} from '../lib/billing.ts'
import { activePaidPlan, subscriptionCheckout } from '../lib/subscription-checkout.mjs'

const free = { plan: 'free', status: 'active' }
const pro = { plan: 'pro', status: 'active' }
const bundle = {
  kind: 'subscription', status: 'active', productId: 'cadencea.all-plugins',
  subscription: { status: 'active', cancelAtPeriodEnd: true, currentPeriodEnd: '2026-12-31T10:00:00Z' },
}

test('billing is available to a customer independently of storage and license sync', () => {
  assert.equal(canManageBilling({ ...free, can_manage_billing: true }, false), true)
  assert.equal(canManageBilling({ ...free, can_manage_billing: true }, true), true)
  assert.equal(canManageBilling({ ...pro, can_manage_billing: false }, true), false)
  assert.equal(canManageBilling({ ...free, can_manage_billing: false }, false), false)
})

test('older status responses allow management through paid storage or a plugin subscription', () => {
  assert.equal(canManageBilling(free, false), false)
  assert.equal(canManageBilling(free, true), true)
  assert.equal(canManageBilling(pro, false), true)
  assert.equal(canManageBilling({ ...pro, status: 'past_due quota_over' }, false), true)
  assert.equal(canManageBilling({ ...pro, status: 'canceled quota_over' }, false), false)
})

test('a plugin-only customer can still buy storage', async () => {
  const calls = []
  await subscriptionCheckout({
    get: async () => ({ ...free, can_manage_billing: true }),
    post: async (...args) => calls.push(args),
  }, 'price_basic')
  assert.deepEqual(calls, [['/billing/create-checkout-session', { price_id: 'price_basic' }]])
})

test('plan and status must both be present before a checkout decision', async () => {
  for (const value of [{ plan: '' }, { plan: '  ', status: 'active' }, { plan: 'free' }, { plan: 'free', status: ' ' }]) {
    const calls = []
    await assert.rejects(subscriptionCheckout({
      get: async () => value,
      post: async (...args) => calls.push(args),
    }, 'price_basic'), /verify your subscription/)
    assert.equal(calls.length, 0)
  }
})

test('storage checkout return distinguishes active plans from pending or canceled states', () => {
  for (const status of ['past_due', 'paused', 'unpaid', 'incomplete', 'trialing']) {
    assert.equal(activePaidPlan({ ...pro, status }), 'pro')
    assert.equal(activeStoragePlan({ ...pro, status }), null)
  }
  for (const status of ['canceled quota_over', 'incomplete_expired']) {
    assert.equal(activePaidPlan({ ...pro, status }), null)
  }
  assert.equal(activeStoragePlan(free), null)
  assert.equal(activeStoragePlan(null), null)
  assert.equal(activeStoragePlan({ ...pro, status: 'active quota_over' }), 'pro')
})

test('All Plugins billing considers only the recurring bundle and retains scheduled cancellation', () => {
  const ended = { ...bundle, status: 'expired', subscription: { status: 'canceled' } }
  const other = [
    { ...bundle, productId: 'cadencea.athena-complex' },
    { ...bundle, kind: 'perpetual' },
    ended,
    { ...ended, subscription: null },
  ]
  assert.equal(allPluginsSubscription(other), null)
  assert.deepEqual(allPluginsSubscription([...other, bundle]), {
    state: 'active', ending: true, periodEnd: bundle.subscription.currentPeriodEnd,
  })
  assert.ok(allPluginsSubscription([{ ...bundle, subscription: null }]))
  for (const status of ['paused', 'past_due', 'unpaid', 'incomplete']) {
    assert.ok(allPluginsSubscription([{ ...ended, subscription: { status } }]))
  }
})

function shop({ licenses = [], conflict, errorOnRead, errorOnPortal } = {}) {
  const calls = []
  const actions = {
    licenses: async () => {
      calls.push('licenses')
      if (errorOnRead) throw errorOnRead
      return licenses
    },
    checkout: async interval => {
      calls.push(interval)
      if (conflict) throw conflict
      return 'checkout'
    },
    portal: async () => {
      calls.push('portal')
      if (errorOnPortal) throw errorOnPortal
      return 'portal'
    },
  }
  return { actions, calls }
}

test('a fresh license check catches subscriptions added since the pricing page loaded', async () => {
  const { actions, calls } = shop({ licenses: [bundle] })
  assert.equal(await allPluginsDestination('year', actions), 'portal')
  assert.deepEqual(calls, ['licenses', 'portal'])
})

test('All Plugins passes the selected interval once when there is no subscription', async () => {
  for (const period of ['month', 'year']) {
    const { actions, calls } = shop()
    assert.equal(await allPluginsDestination(period, actions), 'checkout')
    assert.deepEqual(calls, ['licenses', period])
  }
})

test('a new or legacy All Plugins conflict opens management once with no checkout retry', async () => {
  for (const conflict of [
    { status: 409, code: 'subscription_conflict' },
    { status: 409, code: 'not_entitled', message: 'You already have All Plugins' },
  ]) {
    const { actions, calls } = shop({ conflict })
    assert.equal(await allPluginsDestination('month', actions), 'portal')
    assert.deepEqual(calls, ['licenses', 'month', 'portal'])
  }
})

test('unavailable prices, rate limits and service failures neither open the portal nor retry', async () => {
  for (const conflict of [
    { status: 409, code: 'not_entitled', message: "All Plugins can't be bought yet" },
    { status: 429 }, { status: 503 }, { status: 0 },
  ]) {
    const { actions, calls } = shop({ conflict })
    await assert.rejects(allPluginsDestination('month', actions), e => e === conflict)
    assert.deepEqual(calls, ['licenses', 'month'])
  }
})

test('license or portal failure never falls back to a purchase', async () => {
  const failure = new Error('offline')
  const read = shop({ errorOnRead: failure })
  await assert.rejects(allPluginsDestination('year', read.actions), /offline/)
  assert.deepEqual(read.calls, ['licenses'])
  const portal = shop({ licenses: [bundle], errorOnPortal: failure })
  await assert.rejects(allPluginsDestination('year', portal.actions), /offline/)
  assert.deepEqual(portal.calls, ['licenses', 'portal'])
})

test('invoice amount respects supplied currency and rejects missing data', () => {
  assert.equal(formatInvoiceAmount(4999, 'eur'), '€49.99')
  assert.equal(formatInvoiceAmount(0, 'USD'), '$0.00')
  assert.equal(formatInvoiceAmount(4999, 'JPY'), '¥4,999')
  assert.match(formatInvoiceAmount(4999, 'KWD'), /4\.999$/)
  assert.equal(formatInvoiceAmount(4999, ''), '—')
  assert.equal(formatInvoiceAmount(4999, null), '—')
  assert.equal(formatInvoiceAmount(NaN, 'eur'), '—')
})

test('account and return pages do not assume a renewal, monthly billing, or payment confirmation', async () => {
  const page = async path => readFile(new URL('../app/' + path + '/page.tsx', import.meta.url), 'utf8')
  const account = await page('account/subscription')
  assert.match(account, /canManageBilling\(status, Boolean\(bundle\)\)/)
  assert.match(account, /Manage billing and subscriptions/)
  assert.doesNotMatch(account, /per month|Next billing date|Plan renews|stripe_customer_id/)
  assert.doesNotMatch(await page('billing/success'), /Payment confirmed|Thank you for subscribing/)
  assert.doesNotMatch(await page('billing/cancel'), /No charge was made/)
})

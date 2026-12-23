'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type SubscriptionStatusResponse } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { activeStoragePlan } from '@/lib/billing';

/**
 * Stripe Checkout success landing page.
 *
 * A return URL doesn't verify payment. Report only the signed-in account's
 * storage plan and give the webhook time to update it.
 */
export default function BillingSuccessPage() {
  const { user, loading: authLoading } = useAuth();
  if (authLoading || !user) return <p className="p-8 text-center">Checking your account…</p>;
  return <CheckoutReturn key={user.id} />;
}

function CheckoutReturn() {
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 5;

    const poll = async () => {
      while (!cancelled && attempts < MAX_ATTEMPTS) {
        attempts += 1;
        try {
          const res = await api.get<SubscriptionStatusResponse>(
            '/billing/subscription-status'
          );
          if (cancelled) return;
          setStatus(res);
          if (activeStoragePlan(res)) {
            setChecking(false);
            return;
          }
        } catch (err) {
          console.warn('[billing/success] status poll failed:', err);
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (!cancelled) setChecking(false);
    };

    poll();
    return () => {
      cancelled = true;
    };
  }, []);

  const plan = activeStoragePlan(status);
  const planName = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : null;

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-ink-subtle">
          Storage subscription
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">
          {checking ? 'Checking your plan…' : planName
            ? `Your current plan is ${planName}.`
            : 'We couldn’t confirm an active paid plan yet.'}
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted">
          Changes can take a few minutes to appear. Check your invoices or contact support
          before trying another payment.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/account/subscription"
            className="inline-flex h-11 items-center rounded-sm bg-accent px-6 text-sm font-semibold tracking-wide text-white hover:bg-accent-hover"
          >
            View my subscription
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-sm border border-ink px-6 text-sm font-semibold tracking-wide text-ink hover:bg-elevated"
          >
            Go to home
          </Link>
        </div>
      </div>
    </div>
  );
}

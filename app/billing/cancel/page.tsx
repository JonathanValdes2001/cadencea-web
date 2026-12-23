import React from 'react';
import Link from 'next/link';

/**
 * Stripe Checkout cancel landing page.
 *
 * The return URL alone says nothing about another session or payment.
 */
export default function BillingCancelPage() {
  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-ink-subtle">
          Checkout cancelled
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">
          You left checkout.
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted">
          If you submitted a payment, check your billing details before trying again.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/pricing"
            className="inline-flex h-11 items-center rounded-sm bg-accent px-6 text-sm font-semibold tracking-wide text-white hover:bg-accent-hover"
          >
            Back to pricing
          </Link>
          <Link
            href="/account/subscription"
            className="inline-flex h-11 items-center rounded-sm border border-ink px-6 text-sm font-semibold tracking-wide text-ink hover:bg-elevated"
          >
            Check billing
          </Link>
        </div>
      </div>
    </div>
  );
}

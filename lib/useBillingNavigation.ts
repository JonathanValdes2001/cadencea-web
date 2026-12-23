'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from './api-client';
import { AccessApiError, isStripeCheckoutUrl } from './plugins/access-client';

type Destination = { url: string } | { message: string };

/** Serialize clicks through navigation, including clicks before React disables a button. */
export function useBillingNavigation(userId?: string) {
  const pending = useRef<symbol | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ action: string; message: string } | null>(null);

  useEffect(() => {
    const reset = () => {
      pending.current = null;
      setBusy(null);
      setError(null);
    };
    reset();
    // Returning via browser history can restore the page with a disabled button.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) reset();
    };
    window.addEventListener('pageshow', restore);
    return () => {
      pending.current = null;
      window.removeEventListener('pageshow', restore);
    };
  }, [userId]);

  const navigate = async (action: string, request: () => Promise<Destination>) => {
    if (!userId || pending.current) return;
    const ticket = Symbol();
    pending.current = ticket;
    setBusy(action);
    setError(null);
    let message = 'Could not open billing. Please try again.';
    try {
      const res = await request();
      if (ticket !== pending.current) return;
      if ('url' in res && isStripeCheckoutUrl(res.url)) {
        window.location.href = res.url;
        return;
      }
      if ('message' in res && res.message) message = res.message;
    } catch (err) {
      if (err instanceof ApiError || err instanceof AccessApiError) message = err.message || message;
    }
    if (ticket !== pending.current) return;
    pending.current = null;
    setBusy(null);
    setError({ action, message });
  };
  return { busy, error, navigate };
}

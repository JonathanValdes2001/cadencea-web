import { iosBetaRelease } from '@/lib/cadencea-mobile-release';

export default function IPhoneBetaButton() {
  if (!iosBetaRelease.invitationUrl) return null;

  return (
    <div>
      <a
        href={iosBetaRelease.invitationUrl}
        className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-sm border border-[#c4b5fd]/50 bg-[#c4b5fd]/10 px-6 py-3 text-base font-semibold text-[#ddd6fe] transition-colors hover:bg-[#c4b5fd]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c4b5fd]"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-7 w-7 shrink-0">
          <rect x="6" y="2" width="12" height="20" rx="3" />
          <path d="M10 5h4M10 19h4" />
        </svg>
        Join the iPhone beta
        <span className="rounded border border-[#c4b5fd]/30 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide">TestFlight</span>
      </a>
      <p className="mt-2 text-xs text-dark-muted">Install with Apple TestFlight. A Cadencea account is required.</p>
    </div>
  );
}

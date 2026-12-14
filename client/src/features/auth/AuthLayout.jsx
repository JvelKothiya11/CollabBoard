import { BrandLogo } from "../../components/BrandLogo";

function CursorBadge({ name, bgClass, textClass, className = "" }) {
  return (
    <div className={`pointer-events-none select-none ${className}`}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        className={`drop-shadow-sm ${textClass}`}
        aria-hidden="true"
      >
        <path
          d="M2 1.5L13.5 7.5L7.8 9.2L5.5 14.5L2 1.5Z"
          fill="currentColor"
          stroke="var(--card)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`ml-2 -mt-1 inline-block rounded-chip px-2 py-0.5 text-[11px] font-semibold shadow-rest ${bgClass} ${textClass}`}
      >
        {name}
      </span>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[600px_1fr] bg-canvas text-ink">
      {/* Left 600px form column */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-14 sm:py-10">
        <div>
          <BrandLogo size={28} />
        </div>

        <div className="w-full max-w-[380px] mx-auto lg:mx-0 my-10">
          <h1 className="font-display text-[38px] sm:text-[44px] leading-[1.1] font-normal tracking-[-0.01em]">
            {title}
          </h1>
          <p className="mt-2.5 text-[14px] leading-[1.45] text-muted">
            {subtitle}
          </p>

          <div className="mt-7">{children}</div>
        </div>

        <p className="text-[12px] text-muted">
          Your session stays signed in for 7 days on this device.
        </p>
      </div>

      {/* Right miniature live board scene */}
      <aside
        aria-hidden="true"
        className="hidden lg:flex flex-col items-center justify-center bg-rail border-l border-line px-12 py-10"
      >
        <div className="w-full max-w-[540px]">
          <div className="grid grid-cols-3 gap-3 items-start">
            {/* Backlog */}
            <div className="rounded-list bg-col p-2.5 space-y-2 border border-line/60">
              <p className="px-1 text-[12px] font-semibold text-ink">Backlog</p>
              <div className="rounded-card bg-card p-3 shadow-rest border border-line/70 space-y-2">
                <span className="inline-block rounded-chip px-2 py-0.5 text-[11px] font-medium bg-label-backend-bg text-label-backend">
                  Backend
                </span>
                <p className="text-[13px] font-medium text-ink leading-snug">
                  Rate-limit refresh
                </p>
              </div>
              <div className="rounded-card bg-card p-3 shadow-rest border border-line/70 space-y-2">
                <span className="inline-block rounded-chip px-2 py-0.5 text-[11px] font-medium bg-label-design-bg text-label-design">
                  Design
                </span>
                <p className="text-[13px] font-medium text-ink leading-snug">
                  Empty-state art
                </p>
              </div>
            </div>

            {/* In progress */}
            <div className="rounded-list bg-col p-2.5 space-y-2 border border-line/60">
              <p className="px-1 text-[12px] font-semibold text-ink">
                In progress
              </p>
              <div className="relative rounded-card bg-card p-3 shadow-rest border border-line/70 space-y-2">
                <span className="inline-block rounded-chip px-2 py-0.5 text-[11px] font-medium bg-label-backend-bg text-label-backend">
                  Backend
                </span>
                <p className="text-[13px] font-medium text-ink leading-snug">
                  Socket handshake
                </p>
                <CursorBadge
                  name="Kabir"
                  bgClass="bg-label-bug-bg"
                  textClass="text-label-bug"
                  className="absolute right-2 -bottom-4"
                />
              </div>
            </div>

            {/* In review */}
            <div className="rounded-list bg-col p-2.5 space-y-2 border border-line/60">
              <p className="px-1 text-[12px] font-semibold text-ink">
                In review
              </p>
              <div className="relative rounded-card bg-card p-3 shadow-lift border border-acc -rotate-[2.2deg] space-y-2">
                <span className="inline-block rounded-chip px-2 py-0.5 text-[11px] font-medium bg-label-bug-bg text-label-bug">
                  Bug
                </span>
                <p className="text-[13px] font-medium text-ink leading-snug">
                  Optimistic move
                </p>
                <CursorBadge
                  name="Mira"
                  bgClass="bg-label-backend-bg"
                  textClass="text-label-backend"
                  className="absolute right-1 -bottom-5 rotate-[2.2deg]"
                />
              </div>
              <div className="rounded-card bg-card p-3 shadow-rest border border-line/70 space-y-2">
                <span className="inline-block rounded-chip px-2 py-0.5 text-[11px] font-medium bg-label-design-bg text-label-design">
                  Design
                </span>
                <p className="text-[13px] font-medium text-ink leading-snug">
                  Presence avatars
                </p>
              </div>
            </div>
          </div>

          <p className="mt-10 font-display text-[22px] leading-[1.25] font-normal text-ink max-w-[340px]">
            Every move shows up for everyone, as it happens.
          </p>
        </div>
      </aside>
    </div>
  );
}
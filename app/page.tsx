import Link from "next/link";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -left-32 h-[28rem] w-[28rem] rounded-full bg-orange-500/20 blur-3xl animate-orb-float"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-32 h-[32rem] w-[32rem] rounded-full bg-amber-500/20 blur-3xl animate-orb-float"
        style={{ animationDelay: "2s" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-orange-600/10 blur-3xl"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center px-6 py-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/60 px-4 py-1.5 text-sm text-zinc-300 backdrop-blur">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          AI Voice Assistant Online
        </div>

        <h1 className="mt-8 text-6xl font-bold tracking-tight sm:text-7xl md:text-8xl">
          <span className="bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 bg-clip-text text-transparent animate-glow">
            Drive Thru
          </span>{" "}
          <span className="text-zinc-100">AI</span>
        </h1>

        <p className="mt-6 max-w-2xl text-lg text-zinc-400 sm:text-xl">
          The future of fast food ordering. Just talk — our AI understands your
          order, confirms in real time, and gets you on your way faster than
          ever.
        </p>

        <div className="mt-12 grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
          <FeatureCard
            title="Voice First"
            description="Order naturally with your voice. No menus, no taps."
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            }
          />
          <FeatureCard
            title="Instant"
            description="Real-time speech recognition with sub-second response."
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
              >
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            }
          />
          <FeatureCard
            title="Accurate"
            description="Smart order parsing handles sizes, quantities, and combos."
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            }
          />
        </div>

        <div className="mt-12">
          <Link
            href="/order"
            className="group inline-flex items-center gap-3 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 px-8 py-4 text-lg font-semibold text-white shadow-xl shadow-orange-500/30 ring-1 ring-orange-400/30 transition-all duration-300 hover:from-orange-400 hover:to-orange-500 hover:shadow-orange-500/40 hover:scale-[1.02] active:scale-[0.98]"
          >
            Start Ordering
            <span className="transition-transform duration-200 group-hover:translate-x-1">
              →
            </span>
          </Link>
        </div>

        <p className="mt-8 text-sm text-zinc-500">
          Best experienced in Chrome or Edge browser.
        </p>
      </div>
    </main>
  );
}

function FeatureCard({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="group rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 text-left backdrop-blur transition-all duration-300 hover:border-orange-500/40 hover:bg-zinc-900/80">
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500/20 to-amber-500/20 text-orange-400 ring-1 ring-orange-500/30">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold tracking-tight text-zinc-100">
        {title}
      </h3>
      <p className="mt-1 text-sm text-zinc-400">{description}</p>
    </div>
  );
}

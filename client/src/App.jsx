import { BrandLogo } from "./components/BrandLogo";
import { ThemeSwitch } from "./components/ThemeSwitch";

export default function App() {
  return (
    <main className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-list border border-line bg-card p-6 shadow-rest space-y-5">
        <div className="flex items-center justify-between">
          <BrandLogo size={30} />
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-chip bg-acc-soft text-acc">
            Design tokens ready
          </span>
        </div>

        <div>
          <h1 className="font-display text-[30px] leading-[1.15] font-normal">
            Paper and Charcoal
          </h1>
          <p className="mt-1.5 text-[14px] text-muted leading-[1.45]">
            Fraunces headings, Hanken Grotesk UI copy, and IBM Plex Mono metadata.
          </p>
        </div>

        <ThemeSwitch />
      </div>
    </main>
  );
}
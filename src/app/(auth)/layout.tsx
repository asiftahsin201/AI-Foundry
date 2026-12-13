import DemoBanner from "@/components/DemoBanner";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center justify-between bg-brand px-6 text-white">
        <p className="flex items-center gap-2">
          <span className="text-2xl font-extrabold tracking-tight">LSBU</span>
          <span className="text-xs leading-tight opacity-90">London South<br />Bank University</span>
        </p>
        <p className="text-sm font-semibold">AI Foundry / H07 coursework prototype</p>
      </header>
      <DemoBanner />
      <main id="main" className="mx-auto max-w-5xl px-4 py-10">
        {children}
      </main>
    </div>
  );
}

// "Also from Brantvale" banner for Recovery Services (Specialty Sourcing),
// dropped onto every marketing page so the service is visible site-wide.
export default function RecoveryCallout({ note }) {
  return (
    <section className="px-5 py-12">
      <div className="max-w-5xl mx-auto bg-gray-900 border border-white/5 rounded-2xl p-7 sm:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center gap-6">
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-violet-600" />
        <div className="text-4xl">🔎</div>
        <div className="flex-1">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-2">Also From Brantvale · Recovery Services</p>
          <h2 className="text-xl sm:text-2xl font-black mb-2">Can&rsquo;t find it? We&rsquo;ll track it down.</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            We locate rare, discontinued, and hard-to-find items worldwide: classic auto parts, vintage marine
            components, out-of-print books, collectibles, and obsolete replacement parts.
            {note && <> {note}</>}
          </p>
        </div>
        <a href="/specialty-sourcing"
           className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
          Start a Search →
        </a>
      </div>
    </section>
  );
}

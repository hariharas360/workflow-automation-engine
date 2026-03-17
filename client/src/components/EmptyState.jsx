export default function EmptyState({ title, description }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.54),rgba(255,255,255,0.22))] px-8 py-10 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-[22px]">
      <h3 className="mb-2 text-xl font-semibold tracking-[-0.03em] text-slate-900">{title}</h3>
      <p className="max-w-md text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

export default function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-2xl font-semibold tracking-[-0.03em] text-slate-900">{title}</h2>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

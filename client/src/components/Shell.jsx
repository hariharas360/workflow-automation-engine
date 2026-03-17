export default function Shell({
  tabs,
  activeTab,
  onTabChange,
  selectedWorkflow,
  selectedStep,
  children
}) {
  return (
    <div className="relative min-h-screen overflow-hidden text-slate-900">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10rem] top-[-8rem] h-[24rem] w-[24rem] rounded-full bg-white/34 blur-3xl" />
        <div className="absolute right-[-6rem] top-[5rem] h-[20rem] w-[20rem] rounded-full bg-sky-300/18 blur-3xl" />
        <div className="absolute bottom-[-8rem] left-[20%] h-[18rem] w-[18rem] rounded-full bg-indigo-200/18 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="relative mb-8 overflow-hidden rounded-[2.4rem] border border-white/50 bg-[linear-gradient(180deg,rgba(255,255,255,0.48),rgba(255,255,255,0.2))] px-8 py-10 shadow-[0_22px_60px_rgba(45,76,135,0.12)] backdrop-blur-[26px]">
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.24),transparent_32%)]" />
          <div className="absolute right-[-4rem] top-[-3rem] h-40 w-40 rounded-full border border-white/35 bg-white/18 blur-2xl" />
          <div className="absolute bottom-[-3rem] left-[18%] h-28 w-56 rounded-full border border-white/25 bg-sky-100/18 blur-2xl" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.34em] text-sky-700/75">
                Workflow Engine Console
              </p>
              <h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.04em] text-slate-900 sm:text-5xl">
                A glass studio for designing automations that feel calm, clear, and precise.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-700 sm:text-base">
                Shape workflow paths, tune branching rules, and inspect every run inside a custom liquid interface built for this engine.
              </p>
            </div>

            <div className="grid gap-3 rounded-[1.8rem] border border-white/55 bg-white/24 p-5 text-sm text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-[18px]">
              <p>
                <span className="font-semibold text-slate-900">Selected workflow:</span>{" "}
                {selectedWorkflow?.name || "None"}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Selected step:</span>{" "}
                {selectedStep?.name || "None"}
              </p>
            </div>
          </div>
        </header>

        <nav className="mb-8 flex flex-wrap gap-3 rounded-[1.9rem] border border-white/45 bg-white/24 p-3 shadow-[0_12px_30px_rgba(59,89,152,0.08)] backdrop-blur-[18px]">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={
                  isActive
                    ? "rounded-full border border-white/70 bg-white/62 px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_8px_18px_rgba(148,163,184,0.12)] backdrop-blur-[14px]"
                    : "rounded-full border border-white/40 bg-white/14 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-white/60 hover:bg-white/26 hover:text-slate-900"
                }
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <main>{children}</main>
      </div>
    </div>
  );
}

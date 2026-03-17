export default function FeedbackBanner({ type = 'info', message }) {
  if (!message) {
    return null;
  }

  const styles = {
    info: 'border-white/60 bg-[linear-gradient(180deg,rgba(227,242,255,0.75),rgba(227,242,255,0.42))] text-sky-900',
    success: 'border-white/60 bg-[linear-gradient(180deg,rgba(221,250,236,0.82),rgba(221,250,236,0.5))] text-emerald-900',
    error: 'border-white/60 bg-[linear-gradient(180deg,rgba(255,231,235,0.82),rgba(255,231,235,0.5))] text-rose-900'
  };

  return (
    <div className={`rounded-[1.4rem] border px-4 py-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-[18px] ${styles[type] || styles.info}`}>
      {message}
    </div>
  );
}

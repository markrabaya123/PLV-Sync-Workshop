// A button described by { label, icon, onClick, title, disabled, pressed, badge },
// or by accept + onFile to open a file. onUsed runs when it is pressed (menus close with it).
export default function ActionButton({ action, className, iconClass, onUsed }) {
  const { label, icon: Icon, onClick, title, disabled, pressed, badge, accept, onFile } = action;
  const content = (
    <>
      <Icon className={iconClass} />{label}
      {badge && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs font-semibold text-white">{badge}</span>}
    </>
  );

  if (onFile) {
    return (
      <label className={`${className} cursor-pointer focus-within:outline focus-within:outline-2`}>
        {content}
        <input type="file" accept={accept} className="sr-only" onChange={(e) => { onFile(e); onUsed?.(); }} />
      </label>
    );
  }
  return (
    <button type="button" className={className} title={title} disabled={disabled} aria-pressed={pressed} onClick={() => { onUsed?.(); onClick(); }}>
      {content}
    </button>
  );
}

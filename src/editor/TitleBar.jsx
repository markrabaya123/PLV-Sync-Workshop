import { Link } from "react-router-dom";
import { ArrowLeft, ChevronLeft } from "lucide-react";
import ActionButton from "../components/ActionButton";
import PhoneMenu from "../components/PhoneMenu";
import useIsMobile from "../hooks/useIsMobile";
import PeopleHere from "../presence/PeopleHere";

// The bar on top of every editor. Each editor lists its actions once:
//   everything ActionButton takes, and:
//   onBar             stays on the bar on phones; the others go in the menu
//   phoneOnly         not shown on a computer

const titleBtn = "inline-flex items-center rounded border border-white/40 px-3 py-1 hover:bg-white/15 disabled:opacity-40";
const barBtn = "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg active:bg-white/15 disabled:opacity-40";
function PhoneTitleBar({ color, backTo, backLabel, name, status, actions }) {
  return (
    <div className="flex shrink-0 items-center px-1 text-white" style={{ background: color, paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <Link to={backTo} className={barBtn} aria-label={`Back to ${backLabel}`}><ChevronLeft className="h-6 w-6" /></Link>
      <div className="min-w-0 flex-1 py-1.5 leading-tight">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="truncate text-xs text-white/80">{status}</p>
      </div>
      <PeopleHere />
      {actions.filter((a) => a.onBar).map(({ label, icon: Icon, badge, onClick, disabled }) => (
        <button key={label} type="button" className={barBtn} aria-label={badge ? `${label}, ${badge}` : label} disabled={disabled} onClick={onClick}>
          <Icon className="h-5 w-5" />
          {badge && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border border-white bg-red-600" />}
        </button>
      ))}
      <PhoneMenu buttonClass={barBtn} actions={actions.filter((a) => !a.onBar)} />
    </div>
  );
}

export default function TitleBar({ actions = [], ...props }) {
  const mobile = useIsMobile();
  const shown = actions.filter(Boolean);
  if (mobile) return <PhoneTitleBar {...props} actions={shown} />;

  const { color, backTo, backLabel, icon: Icon, name, status } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-white" style={{ background: color }}>
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <Link to={backTo} className="inline-flex items-center gap-1 text-white/90 hover:text-white"><ArrowLeft className="h-4 w-4" />{backLabel}</Link>
        <span className="text-white/40">/</span>
        {Icon && <Icon className="h-4 w-4 shrink-0" />}
        <span className="truncate font-semibold">{name}</span>
        <span className="shrink-0 text-xs text-white/70">{status}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <PeopleHere />
        {shown.filter((a) => !a.phoneOnly).map((a) => <ActionButton key={a.label} action={a} className={titleBtn} iconClass="mr-1 h-4 w-4" />)}
      </div>
    </div>
  );
}

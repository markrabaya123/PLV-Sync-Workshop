import { TASK_ICONS } from "./taskIcons";

export default function TaskIcon({ name, className = "h-4 w-4 shrink-0" }) {
  const Icon = TASK_ICONS[name]?.Icon;
  return Icon ? <Icon aria-hidden="true" className={className} /> : null;
}

import { Ban } from "lucide-react";
import { TASK_ICONS } from "./taskIcons";

const OPTIONS = [["", { label: "No icon", Icon: Ban }], ...Object.entries(TASK_ICONS)];

// value is a key of TASK_ICONS, or "" for no icon
export default function IconPicker({ value, onChange }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">Icon <span className="font-normal text-slate-500">(optional)</span></legend>
      <div className="mt-1 flex flex-wrap gap-1 phone:flex-nowrap phone:overflow-x-auto">
        {OPTIONS.map(([key, { label, Icon }]) => (
          <button
            key={key}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border phone:h-11 phone:w-11 ${
              value === key ? "border-brand-600 bg-brand-100 text-brand-700" : "border-transparent text-slate-500 hover:bg-slate-100"
            }`}
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
    </fieldset>
  );
}

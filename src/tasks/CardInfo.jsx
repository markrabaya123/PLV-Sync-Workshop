import { Link } from "react-router-dom";
import { CalendarDays, User } from "lucide-react";
import FileIcon from "../components/FileIcon";
import { urgencyOf } from "./priority";
import { PriorityMark, UrgencyBadge } from "./TaskBadges";
import TaskIcon from "./TaskIcon";
import { taskLink } from "./taskLink";

// What a task card shows. linkProps go on the link to its file.
export default function CardInfo({ t, file, linkProps }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 gap-2 text-sm font-medium phone:text-base">
          <TaskIcon name={t.icon} className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span className="min-w-0 break-words">{t.title}</span>
        </div>
        <PriorityMark task={t} />
      </div>
      {t.description && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-xs text-slate-500 phone:text-sm">{t.description}</p>}
      {t.priority === "High" && t.status !== "Done" && <p className="mt-1 text-xs text-red-600">{t.priority_reason}</p>}
      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
        {t.assignee && <span className="flex items-center gap-1"><User className="h-3 w-3" />{t.assignee}</span>}
        {urgencyOf(t) ? <UrgencyBadge task={t} /> : t.due && <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{t.due}</span>}
      </div>
      {file && (
        <Link
          to={taskLink(file.wid, t)}
          title={t.anchor ? "Open the text this task came from" : "Open the file to change"}
          {...linkProps}
          className="mt-2 flex min-w-0 items-center gap-1 text-xs font-medium text-brand-600 hover:underline phone:mt-1 phone:min-h-11 phone:text-sm"
        >
          <FileIcon type={file.type} className="h-3 w-3 shrink-0" /><span className="truncate">{file.name}{t.part_label && ` › ${t.part_label}`}</span>
        </Link>
      )}
    </>
  );
}

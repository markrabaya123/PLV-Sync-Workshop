import { useMemo } from "react";
import { partsOf } from "./fileParts";

const PART_NAMES = { Document: "Section", Spreadsheet: "Sheet", Slides: "Slide", Diagram: "Shape", Code: "Code file" };

// a removed section and the one now in its place share a ref, so the label is needed to tell them apart
const keyOf = (p) => `${p.ref}|${p.label}`;

// Picks the file that needs changes, then which part of it.
// value is { file_id, part_ref, part_label }, with "" meaning not set.
export default function FilePartField({ files, value, onChange }) {
  const file = files.find((f) => f.id === value.file_id);
  const parts = useMemo(() => {
    const found = file ? partsOf(file) : [];
    // keep showing a saved part that is no longer in the file
    const gone = value.part_ref && !found.some((p) => p.ref === value.part_ref && p.label === value.part_label);
    return gone ? [{ ref: value.part_ref, label: value.part_label }, ...found] : found;
  }, [file, value.part_ref, value.part_label]);

  if (files.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">
        File to change <span className="font-normal text-slate-500">(optional)</span>
        <select className="input mt-1" value={value.file_id} onChange={(e) => onChange({ file_id: e.target.value, part_ref: "", part_label: "" })}>
          <option value="">No file</option>
          {files.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.type})</option>)}
        </select>
      </label>
      {file && (
        <label className="text-sm font-medium">
          {PART_NAMES[file.type] ?? "Part"}
          <select
            className="input mt-1"
            value={value.part_ref && keyOf({ ref: value.part_ref, label: value.part_label })}
            onChange={(e) => {
              const part = parts.find((p) => keyOf(p) === e.target.value);
              onChange({ ...value, part_ref: part?.ref ?? "", part_label: part?.label ?? "" });
            }}
          >
            <option value="">Whole file</option>
            {parts.map((p) => <option key={keyOf(p)} value={keyOf(p)}>{p.option ?? p.label}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Workbook } from "@fortune-sheet/react";
import "@fortune-sheet/react/dist/index.css";
import * as XLSX from "xlsx";
import {
  AlignCenter, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart,
  Bold, Download, FileSpreadsheet, Grid3x3, Italic, PaintBucket, Plus, Redo2, RemoveFormatting, Rows3, Columns3,
  Sparkles, Strikethrough, TableCellsMerge, TableCellsSplit, Underline as UnderlineIcon, Undo2, Upload, WrapText,
} from "lucide-react";
import { useStore } from "../store";
import useLinkedTask from "../tasks/useLinkedTask";
import useIsMobile from "../hooks/useIsMobile";
import { AIPanel } from "../components/AIChat";
import ExportDialog from "../exports/ExportDialog";
import { downloadText } from "../exports/download";
import EditorFrame from "../editor/EditorFrame";
import { ACCENTS, BigBtn, Check, ColorMenu, Group, RB, Ribbon, Row, StatusBar, TextBtn, selectCls } from "../editor/Ribbon";
import TitleBar from "../editor/TitleBar";
import { workArea, workMain, workRow } from "../editor/workArea";

const GREEN = ACCENTS.spreadsheet; // spreadsheet accent (Word uses blue)

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];
const TEXT_COLORS = ["#000000", "#c00000", "#ff0000", "#ffc000", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0", "#7f7f7f", "#ffffff"];
const FILL_COLORS = ["#ffff00", "#92d050", "#00b0f0", "#ff9900", "#ff7c80", "#d9d9d9", "#fff2cc", "#e2efda", "#ddebf7", "#fce4d6", "#ededed", "#ffffff"];
const NUMBER_FORMATS = [
  { k: "General", label: "General", fa: "General", t: "g" },
  { k: "number", label: "Number", fa: "#,##0.00", t: "n" },
  { k: "currency", label: "Currency (₱)", fa: '"₱"#,##0.00', t: "n" },
  { k: "percent", label: "Percent", fa: "0.00%", t: "n" },
  { k: "text", label: "Text", fa: "@", t: "s" },
];

// add or remove a decimal place in a number format; null means "nothing to change"
function shiftDecimals(fa, d) {
  if (!fa || fa === "General") return d > 0 ? "0.0" : null;
  if (fa === "@") return null;
  const m = fa.match(/\.(0+)/);
  if (m) {
    const n = Math.max(0, Math.min(10, m[1].length + d));
    return fa.replace(/\.0+/, n ? `.${"0".repeat(n)}` : "");
  }
  return d > 0 ? fa.replace(/0(?!.*0)/, "0.0") : null;
}

const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters

const blankSheets = () => [{ name: "Sheet1", celldata: [], order: 0, status: 1, row: 100, column: 26 }];

// saved content is JSON text; an empty or broken value falls back to a blank sheet
function parse(content) {
  try {
    const data = JSON.parse(content);
    if (Array.isArray(data) && data.length) return data;
  } catch { /* new or empty file */ }
  return blankSheets();
}

// FortuneSheet's own starting selection is incomplete and shows as "A1:NaN", so start every sheet on A1
const withSelection = (sheets) => sheets.map((s) => ({ ...s, luckysheet_select_save: [{ row: [0, 0], column: [0, 0] }] }));

// FortuneSheet reports a grid (data); we store only the filled cells (celldata)
function toStorable(sheets) {
  return sheets.map((s) => {
    let celldata = [];
    if (Array.isArray(s.data)) {
      s.data.forEach((row, r) => (row || []).forEach((v, c) => { if (v) celldata.push({ r, c, v }); }));
    } else if (Array.isArray(s.celldata)) {
      celldata = s.celldata;
    }
    return { name: s.name, order: s.order, status: s.status, row: s.row, column: s.column, config: s.config, celldata };
  });
}

// FortuneSheet reports a change when a file only opens, or when another sheet is viewed.
// This text stays the same in both cases, so it tells whether there is anything to save.
const fingerprint = (sheets) => JSON.stringify(toStorable(sheets).map((s) => ({ ...s, status: 0 })));

function toWorkbook(sheets) {
  const wb = XLSX.utils.book_new();
  sheets.forEach((s, i) => {
    const ws = {};
    let maxR = 0, maxC = 0;
    s.celldata.forEach(({ r, c, v: cell }) => {
      const value = cell.v ?? "";
      if (value === "" && !cell.f) return;
      const t = typeof value === "number" ? "n" : typeof value === "boolean" ? "b" : "s";
      ws[XLSX.utils.encode_cell({ r, c })] = cell.f ? { t, v: value, f: String(cell.f).replace(/^=/, "") } : { t, v: value };
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    });
    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
    const name = (s.name || `Sheet${i + 1}`).replace(/[\\/?*[\]:]/g, "").slice(0, 31) || `Sheet${i + 1}`;
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  return wb;
}

async function importXlsx(file) {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return wb.SheetNames.map((name, order) => {
    const ws = wb.Sheets[name];
    const celldata = [];
    let rows = 0, cols = 0;
    Object.keys(ws).forEach((addr) => {
      if (addr.startsWith("!")) return;
      const cell = ws[addr];
      const { r, c } = XLSX.utils.decode_cell(addr);
      const isNum = cell.t === "n";
      const value = cell.t === "n" || cell.t === "b" ? cell.v : String(cell.w ?? cell.v ?? "");
      celldata.push({
        r, c,
        v: { v: value, m: String(cell.w ?? value), ct: { fa: "General", t: isNum ? "n" : "g" }, ...(cell.f ? { f: `=${cell.f}` } : {}) },
      });
      rows = Math.max(rows, r + 1);
      cols = Math.max(cols, c + 1);
    });
    return { name, order, status: order === 0 ? 1 : 0, row: Math.max(100, rows + 20), column: Math.max(26, cols + 5), celldata };
  });
}

function Editor({ ws, file, canEdit }) {
  const { saveFile } = useStore();
  const mobile = useIsMobile();
  const saveRef = useRef(saveFile);
  saveRef.current = saveFile;
  const wb = useRef(null); // FortuneSheet's own API, used by the ribbon buttons

  const { part } = useLinkedTask(ws, file); // the sheet a task points to
  const [initial, setInitial] = useState(() => {
    const sheets = withSelection(parse(file.content));
    return part ? sheets.map((s) => ({ ...s, status: s.name === part ? 1 : 0 })) : sheets;
  });
  const [version, setVersion] = useState(0); // changing this reloads the grid (used after an import)
  const [saved, setSaved] = useState("Saved");
  const [stats, setStats] = useState(null); // Average / Count / Sum of the selected cells
  const [fmt, setFmt] = useState({}); // formatting of the active cell, so the ribbon can show what is on
  const [tab, setTab] = useState("home");
  const [showFx, setShowFx] = useState(true);
  const [showTabs, setShowTabs] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const latest = useRef(null);
  const lastSaved = useRef(null);
  lastSaved.current ??= fingerprint(initial);
  const timer = useRef(null);

  const flush = () => {
    clearTimeout(timer.current);
    timer.current = null;
    if (!latest.current) return;
    const print = fingerprint(latest.current);
    if (print === lastSaved.current) { setSaved("Saved"); return; }
    const text = JSON.stringify(toStorable(latest.current));
    if (text.length > MAX_CHARS) { setSaved("Too large to save"); return; }
    saveRef.current(ws.id, file.id, text);
    lastSaved.current = print;
    setSaved("Saved");
  };

  // save any pending change when leaving the page
  useEffect(() => () => { if (timer.current) flush(); }, []); // eslint-disable-line

  // FortuneSheet only re-measures itself on a window resize, so nudge it when the AI panel opens or closes
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
    return () => clearTimeout(t);
  }, [aiOpen]);

  const onChange = (data) => {
    if (!canEdit) return;
    latest.current = data;
    setSaved("Saving…");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };

  // read the look of the active cell (bold, color, alignment...) for the ribbon
  const readFormat = (r, c) => {
    try {
      const g = (type) => wb.current.getCellValue(r, c, { type });
      const ct = g("ct");
      const next = {
        bl: Number(g("bl")) || 0, it: Number(g("it")) || 0, un: Number(g("un")) || 0, cl: Number(g("cl")) || 0,
        fs: Number(g("fs")) || 10, fc: g("fc") || "#000000", bg: g("bg") || null,
        ht: g("ht") == null ? 1 : Number(g("ht")), vt: g("vt") == null ? 2 : Number(g("vt")),
        wrap: String(g("tb")) === "2", fa: ct?.fa || "General",
      };
      // keep the old object when nothing changed so selecting does not re-render the grid for nothing
      setFmt((old) => (Object.keys(next).every((k) => old[k] === next[k]) ? old : next));
    } catch { /* the cell is not ready yet, keep the old state */ }
  };

  // Excel-style status bar numbers for the cells the student has selected
  const onSelect = (sheetId, sel) => {
    readFormat(sel.row[0], sel.column[0]);
    try {
      const sheets = latest.current ?? initial;
      const sh = sheets.find((x) => x.id === sheetId) ?? sheets.find((x) => x.status === 1) ?? sheets[0];
      const [r1, r2] = sel.row;
      const [c1, c2] = sel.column;
      const cells = (r2 - r1 + 1) * (c2 - c1 + 1);
      if (cells < 2 || cells > 100000) { setStats(null); return; }
      const lookup = sh.data ? null : new Map((sh.celldata || []).map((x) => [`${x.r},${x.c}`, x.v]));
      let count = 0, nums = 0, sum = 0;
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          const v = (sh.data ? sh.data[r]?.[c] : lookup.get(`${r},${c}`))?.v;
          if (v === undefined || v === null || String(v).trim() === "") continue;
          count++;
          const n = typeof v === "number" ? v : Number(v);
          if (typeof v !== "boolean" && Number.isFinite(n)) { nums++; sum += n; }
        }
      }
      setStats(count ? { count, nums, sum } : null);
    } catch {
      setStats(null);
    }
  };
  // FortuneSheet re-reads `hooks` whenever it changes, so give it one stable object
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const hooks = useMemo(() => ({ afterSelectionChange: (id, sel) => onSelectRef.current(id, sel) }), []);
  const fmtNum = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 4 });
  const sheetCount = (latest.current ?? initial).length;

  const [exporting, setExporting] = useState(false);
  const toCsv = () => {
    const sheets = toStorable(latest.current ?? initial);
    const open = sheets.find((s) => s.name === wb.current?.getSheet()?.name) ?? sheets[0];
    const book = toWorkbook([open]);
    return XLSX.utils.sheet_to_csv(book.Sheets[book.SheetNames[0]]);
  };
  const formats = [
    { id: "xlsx", label: "Excel (.xlsx)", hint: "Every sheet, with the formulas. Colors and bold text are left out.", run: (name) => XLSX.writeFile(toWorkbook(toStorable(latest.current ?? initial)), `${name}.xlsx`) },
    // the first character tells Excel to read letters like ñ correctly
    { id: "csv", label: "Plain table (.csv)", hint: "Only the sheet you have open, without formulas.", run: (name) => downloadText(`\uFEFF${toCsv()}`, `${name}.csv`, "text/csv") },
  ];

  const onImport = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!confirm("Importing replaces what's in this spreadsheet. Continue?")) return;
    try {
      const sheets = await importXlsx(f);
      if (!sheets.length) return;
      setInitial(withSelection(sheets));
      setVersion((v) => v + 1);
      latest.current = sheets;
      flush();
    } catch {
      alert("Couldn't read that file. Use an .xlsx file.");
    }
  };

  // ---------- ribbon actions ----------
  const selection = () => {
    const s = wb.current?.getSelection();
    return s && s.length ? s : null;
  };
  // apply one cell setting (bold, fill color, alignment...) to every selected cell
  const apply = (attr, value, setFont = true) => {
    const s = selection();
    if (!canEdit || !s) return;
    // a styled cell with no font falls back to Times New Roman in FortuneSheet, so always give it Arial
    if (setFont) wb.current.setCellFormatByRange("ff", "Arial", s);
    wb.current.setCellFormatByRange(attr, value, s);
  };
  const toggle = (attr, key) => {
    const next = fmt[key] ? 0 : 1;
    apply(attr, next);
    setFmt((f) => ({ ...f, [key]: next }));
  };
  const setAttr = (attr, key, value) => {
    apply(attr, value);
    setFmt((f) => ({ ...f, [key]: value }));
  };
  const setSize = (n) => setAttr("fs", "fs", n);
  const stepSize = (dir) => {
    const next = dir > 0 ? SIZES.find((s) => s > fmt.fs) : [...SIZES].reverse().find((s) => s < fmt.fs);
    if (next) setSize(next);
  };
  const setNumberFormat = (fa, t) => {
    apply("ct", { fa, t });
    setFmt((f) => ({ ...f, fa }));
  };
  const changeDecimals = (d) => {
    const fa = shiftDecimals(fmt.fa, d);
    if (fa) setNumberFormat(fa, "n");
  };
  const clearFormatting = () => {
    [["bl", 0], ["it", 0], ["un", 0], ["cl", 0], ["fs", 10], ["fc", "#000000"], ["bg", null], ["ht", 1], ["vt", 2], ["tb", 1]].forEach(([a, v]) => apply(a, v, false));
    apply("ff", "Arial", false);
    setFmt((f) => ({ ...f, bl: 0, it: 0, un: 0, cl: 0, fs: 10, fc: "#000000", bg: null, ht: 1, vt: 2, wrap: false }));
  };
  const merge = (type) => {
    const s = selection();
    if (canEdit && s) wb.current.mergeCells(s, type);
  };
  const borders = () => apply("bd", { borderType: "border-all", color: "#000000", style: "1" });

  const addRowCol = (type, after) => {
    const s = selection()?.[0];
    if (!canEdit || !s) return;
    const range = type === "row" ? s.row : s.column;
    wb.current.insertRowOrColumn(type, after ? range[1] : range[0], 1, after ? "rightbottom" : "lefttop");
  };
  const removeRowCol = (type) => {
    const s = selection()?.[0];
    if (!canEdit || !s) return;
    const range = type === "row" ? s.row : s.column;
    wb.current.deleteRowOrColumn(type, range[0], range[1]);
  };
  const addSheet = () => { if (canEdit) wb.current?.addSheet(); };

  // reloading the grid is how we change settings FortuneSheet only reads at start
  const reload = () => {
    setInitial(toStorable(latest.current ?? initial));
    setVersion((v) => v + 1);
  };
  const freeze = (type) => { if (canEdit) wb.current?.freeze(type, { row: 0, column: 0 }); };

  const nf = NUMBER_FORMATS.find((x) => x.fa === fmt.fa)?.k ?? (!fmt.fa || fmt.fa === "General" ? "General" : "custom");
  const size = fmt.fs ?? 10;
  const tabs = [["home", "Home"], ["insert", "Insert"], ["view", "View"]];

  const area = workArea(mobile, canEdit);
  const actions = [
    canEdit && { label: "Import", icon: Upload, accept: ".xlsx,.xls,.csv", onFile: onImport },
    { label: "Export", icon: Download, onClick: () => setExporting(true) },
    canEdit && { label: "AI Assistant", icon: Sparkles, onClick: () => setAiOpen(!aiOpen), pressed: aiOpen },
  ];

  return (
    <EditorFrame title={<TitleBar color={GREEN} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={FileSpreadsheet} name={file.name} status={canEdit ? saved : "View only"} actions={actions} />}>
      {exporting && <ExportDialog name={file.name} formats={formats} onClose={() => setExporting(false)} />}
      {/* tabs + ribbon */}
      {canEdit && (
        <Ribbon tabs={tabs} active={tab} onChange={setTab} color={GREEN}>
          {tab === "home" && (
            <>
              <Group label="Undo">
                <Row>
                  <RB title="Undo (Ctrl+Z)" onClick={() => wb.current?.handleUndo()}><Undo2 className="h-4 w-4" /></RB>
                  <RB title="Redo (Ctrl+Y)" onClick={() => wb.current?.handleRedo()}><Redo2 className="h-4 w-4" /></RB>
                </Row>
              </Group>
              <Group label="Font">
                <Row>
                  <select className={`${selectCls} w-16`} value={SIZES.includes(size) ? size : ""} aria-label="Font size" onChange={(e) => setSize(Number(e.target.value))}>
                    {!SIZES.includes(size) && <option value="">{size}</option>}
                    {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <RB title="Increase font size" onClick={() => stepSize(1)}><span className="text-sm font-semibold">A<sup>+</sup></span></RB>
                  <RB title="Decrease font size" onClick={() => stepSize(-1)}><span className="text-xs font-semibold">A<sup>−</sup></span></RB>
                </Row>
                <Row className="phone:order-first">
                  <RB title="Bold (Ctrl+B)" accent={GREEN} active={fmt.bl} onClick={() => toggle("bl", "bl")}><Bold className="h-4 w-4" /></RB>
                  <RB title="Italic (Ctrl+I)" accent={GREEN} active={fmt.it} onClick={() => toggle("it", "it")}><Italic className="h-4 w-4" /></RB>
                  <RB title="Underline (Ctrl+U)" accent={GREEN} active={fmt.un} onClick={() => toggle("un", "un")}><UnderlineIcon className="h-4 w-4" /></RB>
                  <RB title="Strikethrough" accent={GREEN} active={fmt.cl} onClick={() => toggle("cl", "cl")}><Strikethrough className="h-4 w-4" /></RB>
                  <ColorMenu title="Fill color" colors={FILL_COLORS} noneLabel="No fill" onPick={(c) => setAttr("bg", "bg", c)}>
                    <span className="flex flex-col items-center leading-none"><PaintBucket className="h-4 w-4" /><span className="mt-0.5 h-[3px] w-4" style={{ background: fmt.bg || "#facc15" }} /></span>
                  </ColorMenu>
                  <ColorMenu title="Font color" colors={TEXT_COLORS} noneLabel="Automatic" onPick={(c) => setAttr("fc", "fc", c || "#000000")}>
                    <span className="flex flex-col items-center text-sm font-bold leading-none">A<span className="mt-0.5 h-[3px] w-4" style={{ background: fmt.fc || "#ef4444" }} /></span>
                  </ColorMenu>
                  <RB title="Clear formatting" onClick={clearFormatting}><RemoveFormatting className="h-4 w-4" /></RB>
                </Row>
              </Group>
              <Group label="Alignment">
                <Row>
                  <RB title="Align left" accent={GREEN} active={fmt.ht === 1} onClick={() => setAttr("ht", "ht", 1)}><AlignLeft className="h-4 w-4" /></RB>
                  <RB title="Center" accent={GREEN} active={fmt.ht === 0} onClick={() => setAttr("ht", "ht", 0)}><AlignCenter className="h-4 w-4" /></RB>
                  <RB title="Align right" accent={GREEN} active={fmt.ht === 2} onClick={() => setAttr("ht", "ht", 2)}><AlignRight className="h-4 w-4" /></RB>
                  <RB title="Wrap text" accent={GREEN} active={fmt.wrap} onClick={() => { const on = !fmt.wrap; apply("tb", on ? 2 : 1); setFmt((f) => ({ ...f, wrap: on })); }}><WrapText className="h-4 w-4" /></RB>
                </Row>
                <Row>
                  <RB title="Align top" accent={GREEN} active={fmt.vt === 1} onClick={() => setAttr("vt", "vt", 1)}><AlignVerticalJustifyStart className="h-4 w-4" /></RB>
                  <RB title="Align middle" accent={GREEN} active={fmt.vt === 0} onClick={() => setAttr("vt", "vt", 0)}><AlignVerticalJustifyCenter className="h-4 w-4" /></RB>
                  <RB title="Align bottom" accent={GREEN} active={fmt.vt === 2} onClick={() => setAttr("vt", "vt", 2)}><AlignVerticalJustifyEnd className="h-4 w-4" /></RB>
                  <RB title="Merge cells" onClick={() => merge("merge-all")}><TableCellsMerge className="h-4 w-4" /></RB>
                  <RB title="Unmerge cells" onClick={() => merge("merge-cancel")}><TableCellsSplit className="h-4 w-4" /></RB>
                </Row>
              </Group>
              <Group label="Number">
                <Row>
                  <select className={`${selectCls} w-36`} value={nf} aria-label="Number format"
                    onChange={(e) => { const f = NUMBER_FORMATS.find((x) => x.k === e.target.value); if (f) setNumberFormat(f.fa, f.t); }}>
                    {nf === "custom" && <option value="custom" disabled>Custom</option>}
                    {NUMBER_FORMATS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}
                  </select>
                </Row>
                <Row>
                  <RB title="Increase decimal places" onClick={() => changeDecimals(1)}><span className="text-xs font-semibold">.0→.00</span></RB>
                  <RB title="Decrease decimal places" onClick={() => changeDecimals(-1)}><span className="text-xs font-semibold">.00→.0</span></RB>
                </Row>
              </Group>
              <Group label="Cells">
                <Row>
                  <TextBtn onClick={() => addRowCol("row", true)}>Insert row</TextBtn>
                  <TextBtn onClick={() => addRowCol("column", true)}>Insert column</TextBtn>
                </Row>
                <Row>
                  <TextBtn onClick={() => removeRowCol("row")}>Delete row</TextBtn>
                  <TextBtn onClick={() => removeRowCol("column")}>Delete column</TextBtn>
                </Row>
              </Group>
            </>
          )}

          {tab === "insert" && (
            <>
              <Group label="Sheets"><BigBtn icon={Plus} label="New sheet" onClick={addSheet} /></Group>
              <Group label="Rows">
                <BigBtn icon={Rows3} label="Row above" onClick={() => addRowCol("row", false)} />
              </Group>
              <Group label="Columns">
                <BigBtn icon={Columns3} label="Column left" onClick={() => addRowCol("column", false)} />
              </Group>
              <Group label="Borders"><BigBtn icon={Grid3x3} label="All borders" onClick={borders} /></Group>
            </>
          )}

          {tab === "view" && (
            <>
              <Group label="Freeze">
                <Row>
                  <TextBtn onClick={() => freeze("row")}>Freeze top row</TextBtn>
                  <TextBtn onClick={() => freeze("column")}>Freeze first column</TextBtn>
                </Row>
                <Row><TextBtn onClick={reload}>Unfreeze</TextBtn></Row>
              </Group>
              <Group label="Show">
                <Check checked={showFx} onChange={(on) => { setShowFx(on); reload(); }}>Formula bar</Check>
                <Check checked={showTabs} onChange={(on) => { setShowTabs(on); reload(); }}>Sheet tabs</Check>
              </Group>
            </>
          )}
        </Ribbon>
      )}

      {/* grid */}
      <div className={workRow}>
        <div className={workMain} style={area}>
          <Workbook ref={wb} key={version} data={initial} onChange={onChange} allowEdit={canEdit} showToolbar={false} showFormulaBar={showFx} showSheetTabs={showTabs} hooks={hooks} />
        </div>
        {canEdit && aiOpen && <AIPanel ws={ws} file={file} height={area?.height} onClose={() => setAiOpen(false)} />}
      </div>

      <StatusBar
        onPhones={stats?.nums > 1}
        left={canEdit ? "Ready" : "View only"}
        right={(
          <>
            {stats?.nums > 0 && <span>Average: {fmtNum(stats.sum / stats.nums)}</span>}
            {stats && <span>Count: {stats.count}</span>}
            {stats?.nums > 0 && <span>Sum: {fmtNum(stats.sum)}</span>}
            <span>{sheetCount} {sheetCount === 1 ? "sheet" : "sheets"}</span>
          </>
        )}
      />
    </EditorFrame>
  );
}
export default function SpreadsheetEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";

  if (!ws || !file) {
    return <p className="text-sm text-slate-500">This file isn't available. It may have been deleted, or you're no longer a member of this workspace.</p>;
  }
  return <Editor key={fid} ws={ws} file={file} canEdit={canEdit} />;
}

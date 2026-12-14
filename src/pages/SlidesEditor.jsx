import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronDown, ChevronUp, Columns2, Copy, Download, FileText, Heading, LayoutTemplate, List, Play, Plus, Presentation, Sparkles, Trash2, Type, X } from "lucide-react";
import { useStore } from "../store";
import useLinkedTask from "../tasks/useLinkedTask";
import useIsMobile from "../hooks/useIsMobile";
import { AIPanel } from "../components/AIChat";
import { ACCENTS, BigBtn, Group, RibbonBar, RibbonTabs, Row, StatusBar, TextBtn, TitleBar, titleBtn } from "../components/Ribbon";

const ORANGE = ACCENTS.presentation; // presentation accent (Word blue, Spreadsheet green)

const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters

const THEMES = {
  light: { name: "Light", bg: "#ffffff", text: "#0f172a", accent: "#4f46e5", muted: "#475569" },
  dark:  { name: "Dark",  bg: "#0f172a", text: "#f8fafc", accent: "#818cf8", muted: "#cbd5e1" },
  green: { name: "Green", bg: "#f0fdf4", text: "#14532d", accent: "#16a34a", muted: "#3f6212" },
  warm:  { name: "Warm",  bg: "#fffbeb", text: "#451a03", accent: "#d97706", muted: "#78350f" },
};
const LAYOUTS = { title: "Title slide", content: "Title + bullets", two: "Two columns", section: "Section header" };

const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const lines = (t) => (t || "").split("\n").map((s) => s.trim()).filter(Boolean);
const hex = (c) => c.replace("#", "");
const fontFor = (layout, n) => (layout === "two" ? (n > 5 ? 22 : 26) : n > 7 ? 22 : n > 5 ? 26 : 30); // px on the 960x540 slide
const blank = (layout = "content") => ({ id: newId(), layout, title: "", body: "", body2: "", notes: "" });

function parse(content, name) {
  try {
    const d = JSON.parse(content);
    if (d && Array.isArray(d.slides) && d.slides.length) return { theme: THEMES[d.theme] ? d.theme : "light", slides: d.slides };
  } catch { /* new or empty file */ }
  return { theme: "light", slides: [{ ...blank("title"), title: name, body: "Subtitle" }] };
}

// turn a Document's HTML into slides: headings start a slide, other text becomes bullets
function docToSlides(html, name) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  doc.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  const out = [];
  let cur = null;
  const start = (title) => { cur = { ...blank("content"), title }; out.push(cur); };
  const add = (line) => {
    if (!line) return;
    if (!cur) start(name);
    if (lines(cur.body).length >= 6) start(`${cur.title} (cont.)`);
    const text = line.length > 140 ? `${line.slice(0, 137)}…` : line;
    cur.body += (cur.body ? "\n" : "") + text;
  };
  Array.from(doc.body.children).forEach((el) => {
    if (/^H[1-3]$/.test(el.tagName)) {
      const t = el.textContent.trim();
      if (t) start(t);
    } else if (el.tagName === "UL" || el.tagName === "OL") {
      el.querySelectorAll("li").forEach((li) => add(li.textContent.trim()));
    } else {
      el.textContent.split("\n").forEach((s) => add(s.trim()));
    }
  });
  if (!out.length) return [];
  return [{ ...blank("title"), title: name }, ...out].slice(0, 30);
}

// ---------- slide drawing (960 x 540 canvas) ----------
function Bullets({ text, t, size }) {
  return (
    <ul style={{ listStyle: "disc", paddingLeft: 32, margin: 0, fontSize: size, lineHeight: 1.3, color: t.text }}>
      {lines(text).map((l, i) => <li key={i} style={{ marginBottom: 8 }}>{l}</li>)}
    </ul>
  );
}

function SlideCanvas({ slide, t }) {
  const base = { width: 960, height: 540, background: t.bg, color: t.text, fontFamily: "Arial, Helvetica, sans-serif", position: "relative", overflow: "hidden" };
  const title = { fontWeight: 700, lineHeight: 1.15, wordBreak: "break-word" };

  if (slide.layout === "title") {
    return (
      <div style={{ ...base, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 72px" }}>
        <div style={{ width: 144, height: 7, background: t.accent, marginBottom: 28 }} />
        <div style={{ ...title, fontSize: 56 }}>{slide.title}</div>
        <div style={{ fontSize: 28, color: t.muted, marginTop: 20 }}>{slide.body}</div>
      </div>
    );
  }
  if (slide.layout === "section") {
    return (
      <div style={{ ...base, background: t.accent, color: t.bg, display: "flex", alignItems: "center", padding: "0 72px" }}>
        <div style={{ ...title, fontSize: 56 }}>{slide.title}</div>
      </div>
    );
  }
  const heading = (
    <>
      <div style={{ ...title, fontSize: 44, position: "absolute", left: 48, top: 38, width: 864, height: 86, display: "flex", alignItems: "center" }}>{slide.title}</div>
      <div style={{ position: "absolute", left: 48, top: 126, width: 115, height: 6, background: t.accent }} />
    </>
  );
  if (slide.layout === "two") {
    const size = fontFor("two", Math.max(lines(slide.body).length, lines(slide.body2).length));
    return (
      <div style={base}>
        {heading}
        <div style={{ position: "absolute", left: 48, top: 160, width: 400, height: 340, overflow: "hidden" }}><Bullets text={slide.body} t={t} size={size} /></div>
        <div style={{ position: "absolute", left: 500, top: 160, width: 400, height: 340, overflow: "hidden" }}><Bullets text={slide.body2} t={t} size={size} /></div>
      </div>
    );
  }
  return (
    <div style={base}>
      {heading}
      <div style={{ position: "absolute", left: 48, top: 160, width: 864, height: 340, overflow: "hidden" }}>
        <Bullets text={slide.body} t={t} size={fontFor("content", lines(slide.body).length)} />
      </div>
    </div>
  );
}

function Scaled({ width, children }) {
  return (
    <div style={{ width, height: (width * 9) / 16, overflow: "hidden", position: "relative" }}>
      <div style={{ width: 960, height: 540, transform: `scale(${width / 960})`, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
}

function useBox() {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 640, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: Math.max(200, Math.floor(el.clientWidth)), h: Math.floor(el.clientHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

// ---------- present mode ----------
function Present({ slides, t, start, onExit }) {
  const [i, setI] = useState(start);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const next = () => setI((x) => Math.min(x + 1, slides.length - 1));
  const prev = () => setI((x) => Math.max(x - 1, 0));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onExit();
      else if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); prev(); }
    };
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, []); // eslint-disable-line

  const width = Math.floor(Math.min(size.w, (size.h * 16) / 9));
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const btn = "rounded bg-white/15 px-3 py-1.5 text-sm text-white hover:bg-white/25 disabled:opacity-30";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black" onClick={next}>
      <Scaled width={width}><SlideCanvas slide={slides[i]} t={t} /></Scaled>
      <button className={`${btn} absolute right-3 top-3`} onClick={stop(onExit)} aria-label="Exit"><X className="inline h-4 w-4" /></button>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2">
        <button className={btn} onClick={stop(prev)} disabled={i === 0}>‹</button>
        <span className="text-sm text-white/80">{i + 1} / {slides.length}</span>
        <button className={btn} onClick={stop(next)} disabled={i === slides.length - 1}>›</button>
      </div>
    </div>
  );
}

// ---------- PPTX export (same layout, in inches: 10 x 5.625) ----------
async function exportPptx(deck, fileName) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const t = THEMES[deck.theme];
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  const font = "Arial";
  const bullets = (text) => lines(text).map((l) => ({ text: l, options: { bullet: true, breakLine: true } }));

  deck.slides.forEach((s) => {
    const slide = pptx.addSlide();
    slide.background = { color: hex(s.layout === "section" ? t.accent : t.bg) };
    if (s.layout === "title") {
      slide.addShape(pptx.ShapeType.rect, { x: 4.25, y: 1.45, w: 1.5, h: 0.07, fill: { color: hex(t.accent) }, line: { color: hex(t.accent) } });
      slide.addText(s.title || " ", { x: 0.75, y: 1.7, w: 8.5, h: 1.3, fontFace: font, fontSize: 42, bold: true, color: hex(t.text), align: "center", valign: "middle" });
      slide.addText(s.body || " ", { x: 0.75, y: 3.1, w: 8.5, h: 0.9, fontFace: font, fontSize: 21, color: hex(t.muted), align: "center", valign: "top" });
    } else if (s.layout === "section") {
      slide.addText(s.title || " ", { x: 0.75, y: 1.9, w: 8.5, h: 1.8, fontFace: font, fontSize: 42, bold: true, color: hex(t.bg), align: "left", valign: "middle" });
    } else {
      slide.addText(s.title || " ", { x: 0.5, y: 0.4, w: 9, h: 0.9, fontFace: font, fontSize: 33, bold: true, color: hex(t.text), valign: "middle" });
      slide.addShape(pptx.ShapeType.rect, { x: 0.5, y: 1.31, w: 1.2, h: 0.06, fill: { color: hex(t.accent) }, line: { color: hex(t.accent) } });
      if (s.layout === "two") {
        const size = fontFor("two", Math.max(lines(s.body).length, lines(s.body2).length)) * 0.75;
        const opt = { y: 1.67, w: 4.2, h: 3.5, fontFace: font, fontSize: size, color: hex(t.text), valign: "top", paraSpaceAfter: 6 };
        slide.addText(bullets(s.body).length ? bullets(s.body) : " ", { ...opt, x: 0.5 });
        slide.addText(bullets(s.body2).length ? bullets(s.body2) : " ", { ...opt, x: 5.2 });
      } else {
        const size = fontFor("content", lines(s.body).length) * 0.75;
        slide.addText(bullets(s.body).length ? bullets(s.body) : " ", { x: 0.5, y: 1.67, w: 9, h: 3.5, fontFace: font, fontSize: size, color: hex(t.text), valign: "top", paraSpaceAfter: 6 });
      }
    }
    if (s.notes && s.notes.trim()) slide.addNotes(s.notes);
  });
  await pptx.writeFile({ fileName: `${fileName}.pptx` });
}

// ---------- editor ----------
const LAYOUT_ICONS = { title: Type, content: List, two: Columns2, section: Heading };
const LAYOUT_SHORT = { title: "Title", content: "Content", two: "Two columns", section: "Section" };

function Inner({ ws, file, canEdit }) {
  const { saveFile } = useStore();
  const mobile = useIsMobile();
  const saveRef = useRef(saveFile);
  saveRef.current = saveFile;

  const [deck, setDeck] = useState(() => parse(file.content, file.name));
  const deckRef = useRef(deck);
  deckRef.current = deck;
  const { part } = useLinkedTask(ws, file); // the slide a task points to
  const [sel, setSel] = useState(() => Math.max(0, deck.slides.findIndex((s) => s.id === part)));
  const [saved, setSaved] = useState("Saved");
  const [presenting, setPresenting] = useState(false);
  const [presentFrom, setPresentFrom] = useState(0);
  const [docMenu, setDocMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("home");
  const [aiOpen, setAiOpen] = useState(false);
  const lastSaved = useRef(JSON.stringify(deck));
  const [previewRef, box] = useBox();

  const t = THEMES[deck.theme];
  const slide = deck.slides[Math.min(sel, deck.slides.length - 1)];
  const idx = deck.slides.indexOf(slide);

  // autosave
  useEffect(() => {
    if (!canEdit) return;
    const text = JSON.stringify(deck);
    if (text === lastSaved.current) return;
    setSaved("Saving…");
    const timer = setTimeout(() => {
      if (text.length > MAX_CHARS) { setSaved("Too large to save"); return; }
      saveRef.current(ws.id, file.id, text);
      lastSaved.current = text;
      setSaved("Saved");
    }, 800);
    return () => clearTimeout(timer);
  }, [deck]); // eslint-disable-line

  // save any pending change when leaving the page
  useEffect(() => () => {
    if (!canEdit) return;
    const text = JSON.stringify(deckRef.current);
    if (text !== lastSaved.current && text.length <= MAX_CHARS) saveRef.current(ws.id, file.id, text);
  }, []); // eslint-disable-line

  const setSlides = (fn) => setDeck((d) => ({ ...d, slides: fn(d.slides) }));
  const patch = (p) => setSlides((ss) => ss.map((s) => (s.id === slide.id ? { ...s, ...p } : s)));

  const addSlide = () => {
    setSlides((ss) => [...ss.slice(0, idx + 1), blank("content"), ...ss.slice(idx + 1)]);
    setSel(idx + 1);
  };
  const duplicate = () => {
    setSlides((ss) => [...ss.slice(0, idx + 1), { ...slide, id: newId() }, ...ss.slice(idx + 1)]);
    setSel(idx + 1);
  };
  const remove = () => {
    if (deck.slides.length < 2) return;
    if (!confirm("Delete this slide?")) return;
    setSlides((ss) => ss.filter((s) => s.id !== slide.id));
    setSel(Math.max(0, idx - 1));
  };
  const move = (dir) => {
    const to = idx + dir;
    if (to < 0 || to >= deck.slides.length) return;
    setSlides((ss) => {
      const c = [...ss];
      [c[idx], c[to]] = [c[to], c[idx]];
      return c;
    });
    setSel(to);
  };

  const fromDoc = (doc) => {
    setDocMenu(false);
    const made = docToSlides(doc.content, doc.name);
    if (!made.length) { alert("That document is empty."); return; }
    setSlides((ss) => [...ss, ...made]);
    setSel(deck.slides.length);
  };

  // turn an AI answer into a new slide: first line = title, the other lines = bullets
  const addSlideFromText = (text) => {
    const ls = String(text).split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
    if (!ls.length) return;
    const made = { ...blank("content"), title: ls[0].replace(/:$/, "").slice(0, 80), body: ls.slice(1, 9).join("\n") };
    setSlides((ss) => [...ss.slice(0, idx + 1), made, ...ss.slice(idx + 1)]);
    setSel(idx + 1);
  };

  const onExport = async () => {
    setBusy(true);
    try { await exportPptx(deck, file.name); }
    catch { alert("Couldn't export the presentation."); }
    setBusy(false);
  };
  const present = (from) => { setPresentFrom(from); setPresenting(true); };

  const docs = ws.files.filter((f) => f.type === "Document");
  const tag = "mb-1 block text-xs font-medium text-slate-500";
  const tabs = [["home", "Home"], ["insert", "Insert"], ["design", "Design"], ["view", "View"]];
  const last = deck.slides.length - 1;

  // the work area fills the screen under the title bar (page header and padding differ on phones)
  const areaH = mobile ? undefined : `calc(100vh - ${12.25 + (canEdit ? 8.25 : 0)}rem)`;

  const newSlideBtn = <BigBtn icon={Plus} label="New slide" onClick={addSlide} />;

  return (
    <div className="overflow-hidden rounded-lg border shadow-sm">
      {presenting && <Present slides={deck.slides} t={t} start={presentFrom} onExit={() => setPresenting(false)} />}

      <TitleBar color={ORANGE} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={Presentation} name={file.name} status={canEdit ? saved : "View only"}>
        {canEdit && <button className={titleBtn} onClick={() => setAiOpen(!aiOpen)} aria-pressed={aiOpen}><Sparkles className="mr-1 h-4 w-4" />AI Assistant</button>}
        <button className={titleBtn} onClick={() => present(0)}><Play className="mr-1 h-4 w-4" />Present</button>
        <button className={`${titleBtn} disabled:opacity-40`} onClick={onExport} disabled={busy}><Download className="mr-1 h-4 w-4" />{busy ? "Exporting…" : "Export PPTX"}</button>
      </TitleBar>

      {/* tabs + ribbon */}
      {canEdit && (
        <>
          <RibbonTabs tabs={tabs} active={tab} onChange={setTab} color={ORANGE} />
          <RibbonBar>
            {tab === "home" && (
              <>
                <Group label="Slides">
                  <Row>
                    {newSlideBtn}
                    <div className="flex flex-col">
                      <TextBtn onClick={duplicate}><Copy className="mr-1 inline h-3.5 w-3.5" />Duplicate</TextBtn>
                      <TextBtn onClick={remove} disabled={deck.slides.length < 2} className="text-red-600"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Delete</TextBtn>
                    </div>
                  </Row>
                </Group>
                <Group label="Layout">
                  <Row>
                    {Object.keys(LAYOUTS).map((k) => (
                      <BigBtn key={k} icon={LAYOUT_ICONS[k]} label={LAYOUT_SHORT[k]} title={LAYOUTS[k]} active={slide.layout === k} accent={ORANGE} onClick={() => patch({ layout: k })} />
                    ))}
                  </Row>
                </Group>
                <Group label="Order">
                  <div className="flex flex-col">
                    <TextBtn onClick={() => move(-1)} disabled={idx === 0}><ChevronUp className="mr-1 inline h-3.5 w-3.5" />Move up</TextBtn>
                    <TextBtn onClick={() => move(1)} disabled={idx === last}><ChevronDown className="mr-1 inline h-3.5 w-3.5" />Move down</TextBtn>
                  </div>
                </Group>
              </>
            )}

            {tab === "insert" && (
              <>
                <Group label="Slides">{newSlideBtn}</Group>
                <Group label="From">
                  <span className="relative">
                    <BigBtn icon={FileText} label="From document" onClick={() => setDocMenu(!docMenu)} />
                    {docMenu && (
                      <>
                        <div className="fixed inset-0 z-20" onMouseDown={() => setDocMenu(false)} />
                        <div className="absolute left-0 top-full z-30 mt-1 w-56 rounded-lg border bg-white p-1 shadow-lg">
                          {docs.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">No documents in this workspace.</p>}
                          {docs.map((d) => (
                            <button key={d.id} className="block w-full truncate rounded px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-100" onClick={() => fromDoc(d)}>{d.name}</button>
                          ))}
                        </div>
                      </>
                    )}
                  </span>
                </Group>
              </>
            )}

            {tab === "design" && (
              <Group label="Themes">
                <Row>
                  {Object.entries(THEMES).map(([k, v]) => (
                    <button key={k} type="button" aria-label={`${v.name} theme`} title={`${v.name} theme`} aria-pressed={deck.theme === k}
                      onMouseDown={(e) => { e.preventDefault(); setDeck((d) => ({ ...d, theme: k })); }}
                      className="flex flex-col items-center rounded p-1 text-[11px] hover:bg-slate-200">
                      <span className="flex h-10 w-[72px] flex-col items-center justify-center rounded border-2" style={{ background: v.bg, color: v.text, borderColor: deck.theme === k ? ORANGE : "#cbd5e1" }}>
                        <span className="mb-0.5 h-[3px] w-6" style={{ background: v.accent }} />
                        <span className="text-[11px] font-bold leading-none">Aa</span>
                      </span>
                      {v.name}
                    </button>
                  ))}
                </Row>
              </Group>
            )}

            {tab === "view" && (
              <Group label="Present">
                <Row>
                  <BigBtn icon={Play} label="From start" onClick={() => present(0)} />
                  <BigBtn icon={LayoutTemplate} label="From this slide" onClick={() => present(idx)} />
                </Row>
              </Group>
            )}
          </RibbonBar>
        </>
      )}

      {/* work area */}
      <div className="flex flex-col lg:flex-row" style={{ height: areaH, minHeight: mobile ? undefined : 420 }}>
        {/* thumbnails */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b bg-slate-100 p-2 lg:w-48 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:border-b-0 lg:border-r">
          {deck.slides.map((s, i) => (
            <button key={s.id} onClick={() => setSel(i)} className="shrink-0 text-left" aria-label={`Slide ${i + 1}`}>
              <div className="flex items-start gap-1">
                <span className="w-4 pt-1 text-xs text-slate-500">{i + 1}</span>
                <div className="overflow-hidden rounded border-2 border-slate-300 bg-white" style={i === idx ? { borderColor: ORANGE } : undefined}>
                  <Scaled width={136}><SlideCanvas slide={s} t={t} /></Scaled>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* slide, sized to fit the space */}
        <div ref={previewRef} className="flex min-w-0 flex-1 items-center justify-center overflow-auto bg-slate-200 p-4">
          <div className="overflow-hidden shadow-lg">
            <Scaled width={Math.max(200, Math.min(900, box.w - 32, mobile ? 900 : ((box.h - 32) * 16) / 9))}><SlideCanvas slide={slide} t={t} /></Scaled>
          </div>
        </div>

        {/* edit panel */}
        {canEdit ? (
          <aside className="w-full shrink-0 space-y-3 overflow-y-auto border-t bg-white p-3 lg:w-80 lg:border-l lg:border-t-0">
            <div>
              <label className={tag}>Title</label>
              <input className="input" value={slide.title} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            {slide.layout === "title" && (
              <div>
                <label className={tag}>Subtitle</label>
                <input className="input" value={slide.body} onChange={(e) => patch({ body: e.target.value })} />
              </div>
            )}
            {(slide.layout === "content" || slide.layout === "two") && (
              <>
                <div>
                  <label className={tag}>{slide.layout === "two" ? "Left column" : "Bullets"} (one per line)</label>
                  <textarea className="input" rows={5} value={slide.body} onChange={(e) => patch({ body: e.target.value })} />
                </div>
                {slide.layout === "two" && (
                  <div>
                    <label className={tag}>Right column (one per line)</label>
                    <textarea className="input" rows={5} value={slide.body2} onChange={(e) => patch({ body2: e.target.value })} />
                  </div>
                )}
              </>
            )}
            <div>
              <label className={tag}>Speaker notes</label>
              <textarea className="input" rows={4} value={slide.notes} onChange={(e) => patch({ notes: e.target.value })} />
            </div>
          </aside>
        ) : (
          slide.notes && (
            <aside className="w-full shrink-0 overflow-y-auto border-t bg-white p-3 text-sm lg:w-80 lg:border-l lg:border-t-0">
              <p className={tag}>Speaker notes</p>{slide.notes}
            </aside>
          )
        )}

        {canEdit && aiOpen && <AIPanel ws={ws} file={file} height={areaH} onClose={() => setAiOpen(false)} insert={{ label: "Add as slide", onInsert: addSlideFromText }} />}
      </div>

      <StatusBar
        left={`Slide ${idx + 1} of ${deck.slides.length}`}
        right={<><span>{LAYOUTS[slide.layout]}</span><span>{t.name} theme</span></>}
      />
    </div>
  );
}

export default function SlidesEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";

  if (!ws || !file) {
    return <p className="text-sm text-slate-500">This file isn't available. It may have been deleted, or you're no longer a member of this workspace.</p>;
  }
  return <Inner key={fid} ws={ws} file={file} canEdit={canEdit} />;
}

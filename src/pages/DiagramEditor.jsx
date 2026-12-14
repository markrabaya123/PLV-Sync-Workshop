import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Handle, Position, NodeResizer,
  ConnectionMode, MarkerType, addEdge, applyNodeChanges, applyEdgeChanges, useReactFlow, useViewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng } from "html-to-image";
import { Circle, Diamond, Download, Maximize, Redo2, RectangleHorizontal, Sparkles, Square, StickyNote, Trash2, Undo2, Workflow, ZoomIn, ZoomOut } from "lucide-react";
import { useStore } from "../store";
import useLinkedTask from "../tasks/useLinkedTask";
import useIsMobile from "../hooks/useIsMobile";
import { AIPanel } from "../components/AIChat";
import { ACCENTS, BigBtn, Group, RB, RibbonBar, RibbonTabs, Row, StatusBar, TextBtn, TitleBar, selectCls, titleBtn } from "../components/Ribbon";

const TEAL = ACCENTS.diagram; // diagram accent (Word blue, Spreadsheet green, Presentation orange)
const SHAPE_ICONS = { rect: Square, round: RectangleHorizontal, diamond: Diamond, ellipse: Circle, note: StickyNote };

const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters
const EditCtx = createContext(false);

const SHAPES = {
  rect:    { label: "Process",  w: 140, h: 70, color: "#dbeafe", name: "Rectangle" },
  round:   { label: "Start",    w: 130, h: 56, color: "#dcfce7", name: "Rounded" },
  diamond: { label: "Decision", w: 150, h: 100, color: "#fef9c3", name: "Diamond" },
  ellipse: { label: "Concept",  w: 140, h: 80, color: "#ede9fe", name: "Ellipse" },
  note:    { label: "Note",     w: 150, h: 90, color: "#fef9c3", name: "Note" },
};
const COLORS = ["#ffffff", "#dbeafe", "#dcfce7", "#fef9c3", "#fee2e2", "#ede9fe"];
const ARROW = { type: MarkerType.ArrowClosed };

// ---------- node ----------
function ShapeNode({ data, selected }) {
  const canEdit = useContext(EditCtx);
  const { shape = "rect", label = "", color = "#ffffff" } = data;
  const stroke = "#475569";
  const box = { position: "absolute", inset: 0, background: color, border: `2px solid ${stroke}` };
  const radius = { rect: 6, round: 999, ellipse: "50%", note: 2 }[shape];

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <NodeResizer minWidth={60} minHeight={40} isVisible={selected && canEdit} />
      {shape === "diamond" ? (
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0 }}>
          <polygon points="50,2 98,50 50,98 2,50" fill={color} stroke={stroke} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : (
        <div style={{ ...box, borderRadius: radius, boxShadow: shape === "note" ? "2px 3px 6px rgba(0,0,0,.18)" : "none" }} />
      )}
      <div
        className="text-sm"
        style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
          padding: shape === "diamond" ? "22%" : 8, textAlign: "center", color: "#0f172a",
          whiteSpace: "pre-wrap", wordBreak: "break-word", overflow: "hidden",
        }}
      >
        {label}
      </div>
      <Handle type="source" position={Position.Top} id="t" />
      <Handle type="source" position={Position.Right} id="r" />
      <Handle type="source" position={Position.Bottom} id="b" />
      <Handle type="source" position={Position.Left} id="l" />
    </div>
  );
}
const nodeTypes = { shape: ShapeNode };

// ---------- helpers ----------
const strip = (arr) =>
  JSON.parse(JSON.stringify(arr.map(({ selected, dragging, measured, resizing, ...rest }) => rest)));

function parse(content) {
  try {
    const d = JSON.parse(content);
    if (d && Array.isArray(d.nodes) && Array.isArray(d.edges)) return d;
  } catch { /* new or empty file */ }
  return { nodes: [], edges: [] };
}

// ---------- editor ----------
function Inner({ ws, file, canEdit }) {
  const { saveFile } = useStore();
  const saveRef = useRef(saveFile);
  saveRef.current = saveFile;
  const rf = useReactFlow();
  const { zoom } = useViewport();
  const mobile = useIsMobile();
  const [tab, setTab] = useState("home");
  const [showMap, setShowMap] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);

  const [init] = useState(() => parse(file.content));
  const { part } = useLinkedTask(ws, file); // the shape a task points to
  const [nodes, setNodes] = useState(() => (part ? init.nodes.map((n) => ({ ...n, selected: n.id === part })) : init.nodes));
  const [edges, setEdges] = useState(init.edges);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  const wrapRef = useRef(null);
  const [saved, setSaved] = useState("Saved");
  const lastSaved = useRef(JSON.stringify({ nodes: strip(init.nodes), edges: strip(init.edges) }));

  // ----- undo / redo -----
  const past = useRef([]);
  const future = useRef([]);
  const lastCommit = useRef(0);
  const [hist, setHist] = useState({ u: 0, r: 0 });
  const snapshot = () => ({ nodes: strip(nodesRef.current), edges: strip(edgesRef.current) });
  const syncHist = () => setHist({ u: past.current.length, r: future.current.length });

  const commit = () => {
    const now = Date.now();
    if (now - lastCommit.current < 50) return; // one step for a delete that also removes connectors
    lastCommit.current = now;
    past.current.push(snapshot());
    if (past.current.length > 100) past.current.shift();
    future.current = [];
    syncHist();
  };
  const undo = () => {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(snapshot());
    setNodes(p.nodes);
    setEdges(p.edges);
    syncHist();
  };
  const redo = () => {
    const n = future.current.pop();
    if (!n) return;
    past.current.push(snapshot());
    setNodes(n.nodes);
    setEdges(n.edges);
    syncHist();
  };

  useEffect(() => {
    const onKey = (e) => {
      if (!canEdit || ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ----- autosave -----
  useEffect(() => {
    if (!canEdit) return;
    const text = JSON.stringify({ nodes: strip(nodes), edges: strip(edges) });
    if (text === lastSaved.current) return;
    setSaved("Saving…");
    const t = setTimeout(() => {
      if (text.length > MAX_CHARS) { setSaved("Too large to save"); return; }
      saveRef.current(ws.id, file.id, text);
      lastSaved.current = text;
      setSaved("Saved");
    }, 800);
    return () => clearTimeout(t);
  }, [nodes, edges]); // eslint-disable-line

  // save any pending change when leaving the page
  useEffect(() => () => {
    if (!canEdit) return;
    const text = JSON.stringify({ nodes: strip(nodesRef.current), edges: strip(edgesRef.current) });
    if (text !== lastSaved.current && text.length <= MAX_CHARS) saveRef.current(ws.id, file.id, text);
  }, []); // eslint-disable-line

  // ----- canvas events -----
  const onNodesChange = (changes) => {
    if (!canEdit) changes = changes.filter((c) => c.type === "select");
    if (changes.some((c) => c.type === "remove")) commit();
    setNodes((ns) => applyNodeChanges(changes, ns));
  };
  const onEdgesChange = (changes) => {
    if (!canEdit) changes = changes.filter((c) => c.type === "select");
    if (changes.some((c) => c.type === "remove")) commit();
    setEdges((es) => applyEdgeChanges(changes, es));
  };
  const onConnect = (conn) => {
    commit();
    setEdges((es) => addEdge({ ...conn, type: "smoothstep", markerEnd: ARROW }, es));
  };

  // ----- actions -----
  const addShape = (shape) => {
    commit();
    const def = SHAPES[shape];
    const r = wrapRef.current.getBoundingClientRect();
    const p = rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const jitter = (nodesRef.current.length % 5) * 20;
    const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    setNodes((ns) => [
      ...ns.map((n) => ({ ...n, selected: false })),
      {
        id, type: "shape", selected: true, width: def.w, height: def.h,
        position: { x: p.x - def.w / 2 + jitter, y: p.y - def.h / 2 + jitter },
        data: { shape, label: def.label, color: def.color },
      },
    ]);
  };
  const updateNode = (id, patch) =>
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  const updateEdge = (id, patch) =>
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const deleteSelected = () => {
    commit();
    const gone = new Set(nodesRef.current.filter((n) => n.selected).map((n) => n.id));
    setNodes((ns) => ns.filter((n) => !n.selected));
    setEdges((es) => es.filter((e) => !e.selected && !gone.has(e.source) && !gone.has(e.target)));
  };

  const onExport = async () => {
    if (!wrapRef.current) return;
    setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
    setEdges((es) => es.map((e) => ({ ...e, selected: false })));
    await new Promise((r) => setTimeout(r, 80));
    try {
      const url = await toPng(wrapRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
        filter: (n) => !(n.classList && ["react-flow__minimap", "react-flow__controls", "react-flow__panel"].some((c) => n.classList.contains(c))),
      });
      const a = document.createElement("a");
      a.download = `${file.name}.png`;
      a.href = url;
      a.click();
    } catch {
      alert("Couldn't export the image.");
    }
  };

  // ----- what is selected (the ribbon shows the matching options) -----
  const selNodes = nodes.filter((n) => n.selected);
  const selEdges = edges.filter((e) => e.selected);
  const node = selNodes.length === 1 && selEdges.length === 0 ? selNodes[0] : null;
  const edge = selEdges.length === 1 && selNodes.length === 0 ? selEdges[0] : null;
  const many = selNodes.length + selEdges.length > 1;
  const anySel = selNodes.length + selEdges.length > 0;

  const field = "rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900";
  const tabs = [["home", "Home"], ["insert", "Insert"], ["view", "View"]];
  const shapeButtons = Object.entries(SHAPES).map(([k, sh]) => (
    <BigBtn key={k} icon={SHAPE_ICONS[k]} label={sh.name} title={`Add ${sh.name.toLowerCase()}`} onClick={() => addShape(k)} />
  ));

  // the canvas fills the screen under the title bar (page header and padding differ on phones)
  const areaH = `calc(100vh - ${(mobile ? 10.25 : 12.25) + (canEdit && !mobile ? 8.25 : 0)}rem)`;

  return (
    <div className="overflow-hidden rounded-lg border shadow-sm">
      <TitleBar color={TEAL} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={Workflow} name={file.name} status={canEdit ? saved : "View only"}>
        <button className={titleBtn} onClick={onExport}><Download className="mr-1 h-4 w-4" />Export PNG</button>
        {canEdit && <button className={titleBtn} onClick={() => setAiOpen(!aiOpen)} aria-pressed={aiOpen}><Sparkles className="mr-1 h-4 w-4" />AI Assistant</button>}
      </TitleBar>

      {/* tabs + ribbon */}
      {canEdit && (
        <>
          <RibbonTabs tabs={tabs} active={tab} onChange={setTab} color={TEAL} />
          <RibbonBar>
            {tab === "home" && (
              <>
                <Group label="Undo">
                  <Row>
                    <RB title="Undo (Ctrl+Z)" onClick={undo} disabled={!hist.u}><Undo2 className="h-4 w-4" /></RB>
                    <RB title="Redo (Ctrl+Y)" onClick={redo} disabled={!hist.r}><Redo2 className="h-4 w-4" /></RB>
                  </Row>
                </Group>
                <Group label="Shapes"><Row>{shapeButtons}</Row></Group>

                {!anySel && (
                  <div className="flex items-center px-4 text-sm text-slate-500">Select a shape or a connector to edit it. Drag from a dot on a shape to connect it.</div>
                )}

                {node && (
                  <>
                    <Group label="Text">
                      <textarea className={`${field} w-48`} rows={3} aria-label="Shape text" value={node.data.label}
                        onFocus={() => commit()} onChange={(e) => updateNode(node.id, { label: e.target.value })} />
                    </Group>
                    <Group label="Shape">
                      <select className={`${selectCls} w-32`} aria-label="Shape" value={node.data.shape}
                        onChange={(e) => { commit(); updateNode(node.id, { shape: e.target.value }); }}>
                        {Object.entries(SHAPES).map(([k, sh]) => <option key={k} value={k}>{sh.name}</option>)}
                      </select>
                      <Row>
                        {COLORS.map((c) => (
                          <button key={c} type="button" aria-label={`Color ${c}`} title="Fill color"
                            onMouseDown={(e) => { e.preventDefault(); commit(); updateNode(node.id, { color: c }); }}
                            className="m-0.5 h-5 w-5 rounded-full border-2" style={{ background: c, borderColor: node.data.color === c ? TEAL : "#cbd5e1" }} />
                        ))}
                      </Row>
                    </Group>
                  </>
                )}

                {edge && (
                  <>
                    <Group label="Label">
                      <input className={`${field} w-44`} aria-label="Connector label" value={typeof edge.label === "string" ? edge.label : ""}
                        onFocus={() => commit()} onChange={(e) => updateEdge(edge.id, { label: e.target.value })} />
                    </Group>
                    <Group label="Line">
                      <select className={`${selectCls} w-28`} aria-label="Line style" value={edge.type || "smoothstep"}
                        onChange={(e) => { commit(); updateEdge(edge.id, { type: e.target.value }); }}>
                        <option value="smoothstep">Elbow</option>
                        <option value="straight">Straight</option>
                        <option value="default">Curved</option>
                      </select>
                      <label className="flex items-center gap-2 px-1 text-sm">
                        <input type="checkbox" checked={!!edge.markerEnd} onChange={(e) => { commit(); updateEdge(edge.id, { markerEnd: e.target.checked ? ARROW : undefined }); }} />
                        Arrow at end
                      </label>
                    </Group>
                  </>
                )}

                {many && <div className="flex items-center px-4 text-sm text-slate-500">{selNodes.length + selEdges.length} items selected</div>}

                {anySel && (
                  <Group label="Delete">
                    <TextBtn onClick={deleteSelected} className="text-red-600"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Delete</TextBtn>
                  </Group>
                )}
              </>
            )}

            {tab === "insert" && <Group label="Shapes"><Row>{shapeButtons}</Row></Group>}

            {tab === "view" && (
              <>
                <Group label="Zoom">
                  <Row>
                    <BigBtn icon={ZoomIn} label="Zoom in" onClick={() => rf.zoomIn()} />
                    <BigBtn icon={ZoomOut} label="Zoom out" onClick={() => rf.zoomOut()} />
                    <BigBtn icon={Maximize} label="Fit" onClick={() => rf.fitView({ padding: 0.2, maxZoom: 1 })} />
                  </Row>
                </Group>
                <Group label="Show">
                  <label className="flex items-center gap-2 px-1 text-sm"><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />Grid</label>
                  <label className="flex items-center gap-2 px-1 text-sm"><input type="checkbox" checked={showMap} onChange={(e) => setShowMap(e.target.checked)} />Mini-map</label>
                </Group>
              </>
            )}
          </RibbonBar>
        </>
      )}

      {/* canvas */}
      <div className="flex flex-col lg:flex-row">
      <div ref={wrapRef} className="min-w-0 w-full bg-white lg:flex-1" style={{ height: areaH, minHeight: 420 }}>
        <EditCtx.Provider value={canEdit}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={() => commit()}
            connectionMode={ConnectionMode.Loose}
            defaultEdgeOptions={{ type: "smoothstep", markerEnd: ARROW }}
            deleteKeyCode={canEdit ? ["Backspace", "Delete"] : null}
            nodesDraggable={canEdit}
            nodesConnectable={canEdit}
            minZoom={0.2}
            maxZoom={2}
            fitView
            fitViewOptions={{ padding: 0.2, maxZoom: 1, ...(part ? { nodes: [{ id: part }] } : {}) }}
          >
            {showGrid && <Background />}
            <Controls showInteractive={false} />
            {showMap && <MiniMap pannable zoomable />}
          </ReactFlow>
        </EditCtx.Provider>
      </div>
      {canEdit && aiOpen && <AIPanel ws={ws} file={file} height={areaH} onClose={() => setAiOpen(false)} />}
      </div>

      <StatusBar
        left={`${nodes.length} ${nodes.length === 1 ? "shape" : "shapes"} · ${edges.length} ${edges.length === 1 ? "connector" : "connectors"}`}
        right={<span>{Math.round(zoom * 100)}%</span>}
      />
    </div>
  );
}

export default function DiagramEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";

  if (!ws || !file) {
    return <p className="text-sm text-slate-500">This file isn't available. It may have been deleted, or you're no longer a member of this workspace.</p>;
  }
  return (
    <ReactFlowProvider>
      <Inner key={fid} ws={ws} file={file} canEdit={canEdit} />
    </ReactFlowProvider>
  );
}

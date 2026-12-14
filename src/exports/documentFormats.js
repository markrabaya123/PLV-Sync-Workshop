import { downloadText } from "./download";

const wordFile = (html) => `<html><head><meta charset="utf-8"></head><body>${html}</body></html>`;

// the ways to export a document; getHtml returns its content
export const documentFormats = (getHtml) => [
  {
    id: "doc",
    label: "Word (.doc)",
    hint: "To edit or submit in Microsoft Word.",
    run: (name) => downloadText(wordFile(getHtml()), `${name}.doc`, "application/msword"),
  },
  {
    id: "pdf",
    label: "PDF, or print it",
    hint: "Opens the print window. Pick “Save as PDF” there.",
    action: "Continue",
    run: (name) => print(getHtml(), name),
  },
];

const PAPER = `
  @page { margin: 1in }
  body { background: #fff; print-color-adjust: exact; -webkit-print-color-adjust: exact }
  .editor { min-height: 0 }
  img, tr { break-inside: avoid }
  h1, h2, h3 { break-after: avoid }`;

// Prints only the document, in a hidden frame that uses the same styles as the editor.
// The sandbox leaves out scripts, so nothing in a document can run.
async function print(html, name) {
  document.getElementById("print-frame")?.remove(); // not removed earlier: a phone may still be printing from it
  const frame = document.createElement("iframe");
  frame.id = "print-frame";
  frame.title = "Printing";
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";

  const styles = Array.from(document.querySelectorAll("style, link[rel=stylesheet]"), (el) => (el.href ? `<link rel="stylesheet" href="${el.href}">` : el.outerHTML));
  const title = document.createElement("title");
  title.textContent = name; // browsers suggest it as the PDF's name
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8">${title.outerHTML}${styles.join("")}<style>${PAPER}</style></head><body><div class="editor">${html}</div></body></html>`;

  await new Promise((loaded) => {
    frame.onload = loaded;
    document.body.append(frame);
  });
  frame.contentWindow.print();
}

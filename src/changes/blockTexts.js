const LINES = "p, li, tr, h1, h2, h3, h4, h5, h6";

// The text of each top-level block (paragraph, heading, list, table, picture) of a document's HTML, in order.
export function blockTexts(html) {
  const body = new DOMParser().parseFromString(html || "", "text/html").body;
  body.querySelectorAll("img").forEach((img) => img.replaceWith("[Picture]"));
  body.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  body.querySelectorAll(LINES).forEach((el) => el.append("\n"));
  return Array.from(body.childNodes).map((node) => node.textContent.replace(/[^\S\n]+/g, " ").replace(/\s*\n\s*/g, "\n").trim());
}

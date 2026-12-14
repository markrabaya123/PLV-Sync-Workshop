// Shortens text without splitting an emoji in half. The server refuses a request that contains half an emoji.
export const cut = (text, max) => Array.from(text).slice(0, max).join("");

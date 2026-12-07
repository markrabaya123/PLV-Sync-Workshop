// A small, safe math evaluator for the calculator (no eval).
// Supports + - × ÷ ^ ( ) ! %, constants (pi, e, ans) and functions (sin, cos, tan, ln, log, sqrt...).

const CONSTANTS = { pi: Math.PI, e: Math.E };

const fact = (n) => {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error("Factorial needs a whole number from 0 to 170");
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

const tokenize = (src) => {
  const text = String(src)
    .replace(/×/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-")
    .replace(/π/g, "pi").replace(/√/g, "sqrt").replace(/\s+/g, "").toLowerCase();
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(text.slice(i));
      if (!m) throw new Error("Bad number");
      tokens.push({ t: "num", v: parseFloat(m[0]) });
      i += m[0].length;
    } else if (/[a-z]/.test(ch)) {
      const m = /^[a-z]+/.exec(text.slice(i));
      tokens.push({ t: "id", v: m[0] });
      i += m[0].length;
    } else if ("+-*/^()!%".includes(ch)) {
      tokens.push({ t: ch });
      i += 1;
    } else {
      throw new Error(`Unexpected "${ch}"`);
    }
  }
  return tokens;
};

export function evaluate(src, { deg = true, ans = 0 } = {}) {
  const tokens = tokenize(src);
  if (!tokens.length) throw new Error("Empty");
  let p = 0;
  const peek = () => tokens[p];
  const next = () => tokens[p++];

  const toRad = (x) => (deg ? (x * Math.PI) / 180 : x);
  const fromRad = (x) => (deg ? (x * 180) / Math.PI : x);
  const tidy = (x) => (Math.abs(x) < 1e-14 ? 0 : x); // sin(180°) should be 0, not 1e-16
  const FUNCS = {
    sin: (x) => tidy(Math.sin(toRad(x))),
    cos: (x) => tidy(Math.cos(toRad(x))),
    tan: (x) => {
      if (deg && Math.abs(x % 180) === 90) throw new Error("tan is undefined here");
      return tidy(Math.tan(toRad(x)));
    },
    asin: (x) => fromRad(Math.asin(x)),
    acos: (x) => fromRad(Math.acos(x)),
    atan: (x) => fromRad(Math.atan(x)),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    ln: Math.log, log: Math.log10, sqrt: Math.sqrt, cbrt: Math.cbrt,
    abs: Math.abs, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  };

  function expr() {
    let v = term();
    while (peek() && (peek().t === "+" || peek().t === "-")) {
      const op = next().t;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function term() {
    let v = unary();
    for (;;) {
      const k = peek();
      if (!k) break;
      if (k.t === "*") { next(); v *= unary(); }
      else if (k.t === "/") { next(); v /= unary(); }
      else if (k.t === "num" || k.t === "id" || k.t === "(") v *= unary(); // 2π, 3(4+1), 2sin(30)
      else break;
    }
    return v;
  }
  function unary() {
    const k = peek();
    if (k && k.t === "-") { next(); return -unary(); }
    if (k && k.t === "+") { next(); return unary(); }
    return power();
  }
  function power() {
    const base = postfix();
    if (peek() && peek().t === "^") { next(); return base ** unary(); }
    return base;
  }
  function postfix() {
    let v = primary();
    while (peek() && (peek().t === "!" || peek().t === "%")) {
      v = next().t === "!" ? fact(v) : v / 100;
    }
    return v;
  }
  function primary() {
    const k = next();
    if (!k) throw new Error("Incomplete expression");
    if (k.t === "num") return k.v;
    if (k.t === "(") {
      const v = expr();
      if (peek() && peek().t === ")") next(); // a missing ")" at the very end is fine
      else if (peek()) throw new Error("Missing )");
      return v;
    }
    if (k.t === "id") {
      if (k.v === "ans") return ans;
      if (k.v in CONSTANTS) return CONSTANTS[k.v];
      if (k.v in FUNCS) {
        if (!peek() || peek().t !== "(") throw new Error(`${k.v} needs ( )`);
        next();
        const v = expr();
        if (peek() && peek().t === ")") next();
        else if (peek()) throw new Error("Missing )");
        return FUNCS[k.v](v);
      }
      throw new Error(`Unknown "${k.v}"`);
    }
    throw new Error(`Unexpected "${k.t}"`);
  }

  const result = expr();
  if (p < tokens.length) throw new Error("Unexpected input");
  if (!Number.isFinite(result)) throw new Error("Math error (cannot divide by zero or out of range)");
  const clean = Number(result.toPrecision(12));
  return Object.is(clean, -0) ? 0 : clean;
}

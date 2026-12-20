// SNBT reader/writer for FTB Quests files.
// The writer mirrors FTB Library's SNBT.writeLines (1.21.1 branch): sorted keys, tab indent,
// `{ }` / `[ ]` for empty values, one-element lists inline (`[elem]`), longer lists one item per line.
// Typed numbers are represented as { $type: "d"|"L"|"b"|"f"|"s", value } so they round-trip.

export const double = (value) => ({ $type: "d", value });
export const singleLine = (obj) => Object.defineProperty(obj, "$singleLine", { value: true });

const isTyped = (v) => v !== null && typeof v === "object" && "$type" in v;

// ---------- writer ----------

const SIMPLE = /^[\p{L}\p{N}._\-+∞]+$/u;

export function quote(s) {
  return '"' + s.replace(/[\\"\t\b\n\r\f]/g, (c) => ({
    "\\": "\\\\", '"': '\\"', "\t": "\\t", "\b": "\\b", "\n": "\\n", "\r": "\\r", "\f": "\\f",
  })[c]) + '"';
}

function formatDouble(v) {
  // Java Double.toString for the small values we use: always has a decimal point.
  return Number.isInteger(v) ? v.toFixed(1) : String(v);
}

function writeValue(v, indent, single) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return String(v);
  if (typeof v === "number") return String(Math.trunc(v)); // plain numbers are ints
  if (typeof v === "string") return quote(v);
  if (isTyped(v)) return v.$type === "d" ? formatDouble(v.value) + "d" : `${v.value}${v.$type}`;
  if (Array.isArray(v)) return writeList(v, indent, single);
  return writeCompound(v, indent, single);
}

function writeCompound(obj, indent, single) {
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  if (keys.length === 0) return "{ }";
  single = single || obj.$singleLine === true;
  const key = (k) => (k === "" ? '""' : SIMPLE.test(k) ? k : quote(k));
  if (single) {
    return "{ " + keys.map((k) => `${key(k)}: ${writeValue(obj[k], indent, true)}`).join(", ") + " }";
  }
  const inner = indent + "\t";
  return "{\n" + keys.map((k) => `${inner}${key(k)}: ${writeValue(obj[k], inner, false)}\n`).join("") + indent + "}";
}

function writeList(list, indent, single) {
  if (list.length === 0) return "[ ]";
  if (list.length === 1) return "[" + writeValue(list[0], indent, single) + "]";
  if (single) return "[ " + list.map((v) => writeValue(v, indent, true)).join(", ") + " ]";
  const inner = indent + "\t";
  return "[\n" + list.map((v) => `${inner}${writeValue(v, inner, false)}\n`).join("") + indent + "]";
}

export function stringify(root) {
  return writeCompound(root, "", false) + "\n";
}

// ---------- reader ----------

export function parse(text, name = "<snbt>") {
  let i = 0;
  const err = (msg) => {
    const line = text.slice(0, i).split("\n").length;
    throw new Error(`${name}:${line}: ${msg}`);
  };
  const ws = () => {
    for (;;) {
      while (i < text.length && /[\s,]/.test(text[i])) i++;
      if (text[i] === "#") { while (i < text.length && text[i] !== "\n") i++; continue; }
      break;
    }
  };
  const str = () => {
    const q = text[i++];
    let out = "";
    while (i < text.length && text[i] !== q) {
      if (text[i] === "\\") {
        const c = text[++i];
        out += { t: "\t", b: "\b", n: "\n", r: "\r", f: "\f" }[c] ?? c;
        i++;
      } else out += text[i++];
    }
    if (text[i] !== q) err("unterminated string");
    i++;
    return out;
  };
  const bare = () => {
    const start = i;
    while (i < text.length && /[^\s,:{}\[\]"']/.test(text[i])) i++;
    if (i === start) err(`unexpected character ${JSON.stringify(text[i])}`);
    return text.slice(start, i);
  };
  const scalar = (s) => {
    if (s === "true") return true;
    if (s === "false") return false;
    if (s === "null") return null;
    if (/^[+-]?\d+$/.test(s)) return Number(s);
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([dDfFlLbBsS])$/.exec(s);
    if (m) return { $type: m[2].toLowerCase() === "l" ? "L" : m[2].toLowerCase(), value: Number(m[1]) };
    if (/^[+-]?(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) return { $type: "d", value: Number(s) };
    return s;
  };
  const value = () => {
    ws();
    const c = text[i];
    if (c === "{") {
      i++;
      const obj = {};
      for (;;) {
        ws();
        if (text[i] === "}") { i++; return obj; }
        if (i >= text.length) err("unterminated compound");
        const k = text[i] === '"' || text[i] === "'" ? str() : bare();
        ws();
        if (text[i] !== ":") err(`expected ':' after key ${k}`);
        i++;
        obj[k] = value();
      }
    }
    if (c === "[") {
      i++;
      ws();
      const m = /^([BIL]);/.exec(text.slice(i, i + 2));
      if (m) i += 2;
      const list = [];
      for (;;) {
        ws();
        if (text[i] === "]") { i++; return list; }
        if (i >= text.length) err("unterminated list");
        list.push(value());
      }
    }
    if (c === '"' || c === "'") return str();
    return scalar(bare());
  };
  const result = value();
  ws();
  if (i < text.length) err("trailing content");
  return result;
}

export const num = (v) => (isTyped(v) ? v.value : v);

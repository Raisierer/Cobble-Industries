// Minimal read-only zip reader (stored + deflate), enough for mod jars. No ZIP64.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

export class Zip {
  constructor(buf, name = "") {
    this.buf = buf;
    this.name = name;
    this.entries = new Map(); // name -> { method, compSize, size, offset }
    this.#readCentralDirectory();
  }

  static open(path) {
    return new Zip(readFileSync(path), path);
  }

  #readCentralDirectory() {
    const b = this.buf;
    const min = Math.max(0, b.length - 65557);
    let eocd = -1;
    for (let i = b.length - 22; i >= min; i--) {
      if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error(`not a zip file: ${this.name}`);
    const count = b.readUInt16LE(eocd + 10);
    let p = b.readUInt32LE(eocd + 16);
    for (let n = 0; n < count; n++) {
      if (b.readUInt32LE(p) !== 0x02014b50) throw new Error(`bad central directory in ${this.name}`);
      const method = b.readUInt16LE(p + 10);
      const compSize = b.readUInt32LE(p + 20);
      const size = b.readUInt32LE(p + 24);
      const nameLen = b.readUInt16LE(p + 28);
      const extraLen = b.readUInt16LE(p + 30);
      const commentLen = b.readUInt16LE(p + 32);
      const offset = b.readUInt32LE(p + 42);
      const name = b.toString("utf8", p + 46, p + 46 + nameLen);
      if (!name.endsWith("/")) this.entries.set(name, { method, compSize, size, offset });
      p += 46 + nameLen + extraLen + commentLen;
    }
  }

  names() {
    return [...this.entries.keys()];
  }

  read(name) {
    const e = this.entries.get(name);
    if (!e) return null;
    const b = this.buf;
    const nameLen = b.readUInt16LE(e.offset + 26);
    const extraLen = b.readUInt16LE(e.offset + 28);
    const start = e.offset + 30 + nameLen + extraLen;
    const data = b.subarray(start, start + e.compSize);
    if (e.method === 0) return Buffer.from(data);
    if (e.method === 8) return inflateRawSync(data);
    throw new Error(`unsupported compression ${e.method} for ${name} in ${this.name}`);
  }

  readText(name) {
    const buf = this.read(name);
    return buf === null ? null : buf.toString("utf8").replace(/^﻿/, "");
  }
}

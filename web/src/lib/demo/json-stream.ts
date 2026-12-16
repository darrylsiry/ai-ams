// Finds each object in a JSON reply the moment it is complete, while the reply is still being written.
// That is what lets the live panel show a check or a coverage as soon as Claude has finished it.

export type Found = { path: string; index: number; value: Record<string, unknown> };
type Frame = { kind: "{" | "["; start: number; key: string; count: number };

export class JsonObjects {
  private text = "";
  private at = 0;
  private stack: Frame[] = [];
  private inString = false;
  private escaped = false;
  private stringStart = 0;
  private lastString = "";
  private key = "";

  /** Add the next piece of the reply; returns the objects it completed. `path` names the arrays and keys that lead to one ("quotes.coverages"), `index` its place in its own array. */
  push(chunk: string): Found[] {
    this.text += chunk;
    const found: Found[] = [];
    for (; this.at < this.text.length; this.at++) {
      const ch = this.text[this.at];
      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (ch === "\\") this.escaped = true;
        else if (ch === '"') { this.inString = false; this.lastString = this.text.slice(this.stringStart, this.at); }
        continue;
      }
      if (ch === '"') { this.inString = true; this.stringStart = this.at + 1; }
      else if (ch === ":") this.key = this.lastString;
      else if (ch === "{" || ch === "[") { this.stack.push({ kind: ch, start: this.at, key: this.top()?.kind === "[" ? "" : this.key, count: 0 }); this.key = ""; }
      else if (ch === "}" || ch === "]") {
        const f = this.stack.pop();
        if (!f) continue;
        const parent = this.top();
        if (ch === "}") {
          const path = [...this.stack, f].map((x) => x.key).filter(Boolean).join(".");
          try { found.push({ path, index: parent?.count ?? 0, value: JSON.parse(this.text.slice(f.start, this.at + 1)) }); } catch { /* not an object after all: the whole reply is parsed again at the end */ }
        }
        if (parent?.kind === "[") parent.count++;
      }
    }
    return found;
  }
  /** How many items of the array at `path` are finished, so a nested object can say which parent it is in. */
  done(path: string): number {
    const i = this.stack.findIndex((_, n) => this.stack.slice(0, n + 1).map((x) => x.key).filter(Boolean).join(".") === path);
    return i < 0 ? 0 : this.stack[i].count;
  }
  private top() { return this.stack[this.stack.length - 1]; }
}

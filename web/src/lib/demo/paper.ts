import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import type { Style } from "./carriers";

// A small page-layout kit for the demo documents: flowing text, tables that wrap and break across
// pages, and a running header and footer. Each carrier's Style changes the look.

const CHARS: Record<string, string> = { "—": "-", "–": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "→": "->", "•": "*", "·": "-", "…": "...", " ": " ", "×": "x", "≥": ">=", "≤": "<=" };
export const clean = (s: unknown) => String(s ?? "").replace(/[^\x20-\x7E\n]/g, (ch) => CHARS[ch] ?? ch.normalize("NFD").replace(/[^\x20-\x7E]/g, ""));

const FONTS = {
  sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique],
  serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic],
  mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique],
} as const;

const INK = rgb(0.1, 0.11, 0.14), SOFT = rgb(0.38, 0.41, 0.46), LINE = rgb(0.72, 0.74, 0.78);
export type Cell = string | { t: string; bold?: boolean; lead?: boolean; color?: RGB };
type Text = { size?: number; bold?: boolean; italic?: boolean; color?: RGB; x?: number; width?: number; after?: number; align?: "left" | "center" };

export class Paper {
  pdf!: PDFDocument; page!: PDFPage; reg!: PDFFont; bold!: PDFFont; ital!: PDFFont;
  y = 0; left = 50; w = 612; h = 792;
  accent: RGB; tint: RGB;
  readonly style: Pick<Style, "font" | "color" | "layout">; readonly running: (p: Paper) => void;
  private scale: number;
  private constructor(style: Pick<Style, "font" | "color" | "layout">, running: (p: Paper) => void) {
    this.style = style; this.running = running;
    this.accent = rgb(...style.color);
    this.tint = rgb(...(style.color.map((c) => 0.92 + c * 0.06) as [number, number, number]));
    this.scale = style.font === "mono" ? 0.84 : style.font === "serif" ? 1.06 : 1;   // the three faces set at very different widths
  }
  static async create(style: Pick<Style, "font" | "color" | "layout">, o: { running?: (p: Paper) => void; landscape?: boolean; title: string; author: string }) {
    const p = new Paper(style, o.running ?? (() => {}));
    if (o.landscape) { p.w = 792; p.h = 612; }
    p.pdf = await PDFDocument.create();
    p.pdf.setTitle(clean(o.title)); p.pdf.setAuthor(clean(o.author)); p.pdf.setSubject("Synthetic document for demonstration"); p.pdf.setProducer("siryous AMS demo");
    [p.reg, p.bold, p.ital] = await Promise.all(FONTS[style.font].map((f) => p.pdf.embedFont(f)));
    return p;
  }
  get width() { return this.w - this.left * 2; }
  newPage() { this.page = this.pdf.addPage([this.w, this.h]); this.y = this.h - 50; this.running(this); }
  ensure(height: number) { if (!this.page || this.y - height < 54) this.newPage(); }
  gap(n: number) { this.y -= n; }

  /** Lines no wider than `width`; a word is only split when it is wider than the line itself. */
  lines(t: string, width: number, size: number, font: PDFFont): string[] {
    const out: string[] = [];
    for (const para of clean(t).split("\n")) {
      let line = "";
      for (let w of para.split(" ")) {
        const next = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
        if (line) out.push(line);
        while (font.widthOfTextAtSize(w, size) > width && w.length > 1) { let n = w.length - 1; while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > width) n--; out.push(w.slice(0, n)); w = w.slice(n); }
        line = w;
      }
      out.push(line);
    }
    return out;
  }
  text(t: string, o: Text = {}) {
    const size = (o.size ?? 10) * this.scale, font = o.bold ? this.bold : o.italic ? this.ital : this.reg, lead = size * 1.36;
    const x = o.x ?? this.left, width = o.width ?? this.w - this.left - x;
    for (const line of this.lines(t, width, size, font)) {
      this.ensure(lead);
      this.page.drawText(line, { x: o.align === "center" ? x + (width - font.widthOfTextAtSize(line, size)) / 2 : x, y: this.y - size, size, font, color: o.color ?? INK });
      this.y -= lead;
    }
    this.y -= o.after ?? 4;
  }
  soft(t: string, o: Text = {}) { this.text(t, { size: 8.5, color: SOFT, ...o }); }
  bullet(t: string, size = 10) { this.ensure(size * 1.4); this.page.drawText("-", { x: this.left + 4, y: this.y - size * this.scale, size: size * this.scale, font: this.bold, color: this.accent }); this.text(t, { x: this.left + 16, size, after: 2 }); }

  heading(t: string, keep = 60) {
    this.gap(8); this.ensure(keep);
    const size = 11.5 * this.scale;
    if (this.style.layout === "banded") {
      this.page.drawRectangle({ x: this.left, y: this.y - 17, width: this.width, height: 18, color: this.accent });
      this.page.drawText(clean(t), { x: this.left + 7, y: this.y - 12.5, size, font: this.bold, color: rgb(1, 1, 1) }); this.y -= 24;
    } else if (this.style.layout === "boxed") {
      const label = clean(t).toUpperCase(), s = size * 0.92;
      this.page.drawText(label, { x: this.left, y: this.y - s, size: s, font: this.bold, color: this.accent }); this.y -= s + 8;
    } else {
      this.page.drawText(clean(t), { x: this.left, y: this.y - size, size, font: this.bold, color: this.accent }); this.y -= size + 4;
      this.page.drawLine({ start: { x: this.left, y: this.y }, end: { x: this.left + this.width, y: this.y }, thickness: 1, color: this.accent }); this.y -= 7;
    }
  }

  /** A table whose cells wrap. A row never splits across pages, and the head repeats on each page. */
  table(widths: number[], rows: Cell[][], o: { head?: string[]; size?: number; boldFirst?: boolean; fills?: (row: number, col: number) => RGB | undefined } = {}) {
    const size = (o.size ?? 9.5) * this.scale, lead = size * 1.3, pad = 4, boxed = this.style.layout === "boxed";
    const total = widths.reduce((a, b) => a + b, 0);
    const draw = (cells: Cell[], i: number, head = false) => {
      const set = cells.map((c, k) => { const v = typeof c === "string" ? { t: c } : c; const font = head || v.bold || (o.boldFirst && k === 0) ? this.bold : this.reg; const width = widths[k] - pad * 2, [first, ...more] = v.lead ? v.t.split("\n") : [];
        const title = v.lead ? this.lines(first, width, size, this.bold) : [];   // a cell whose first line is a title
        return { font, color: v.color, titles: title.length, lines: v.lead ? [...title, ...(more.length ? this.lines(more.join("\n"), width, size, this.reg) : [])] : this.lines(v.t, width, size, font) }; });
      const height = Math.max(...set.map((s) => s.lines.length)) * lead + pad * 2 - 1;
      if (!this.page || this.y - height < 54) { this.newPage(); if (!head && o.head) draw(o.head, -1, true); }
      if (head) this.page.drawRectangle({ x: this.left, y: this.y - height, width: total, height, color: this.tint });
      else if (this.style.layout === "banded" && i % 2 === 1 && !o.fills) this.page.drawRectangle({ x: this.left, y: this.y - height, width: total, height, color: rgb(0.965, 0.968, 0.975) });
      let x = this.left;
      set.forEach((s, k) => {
        const fill = head ? undefined : o.fills?.(i, k);
        if (fill) this.page.drawRectangle({ x, y: this.y - height, width: widths[k], height, color: fill });
        if (boxed) this.page.drawRectangle({ x, y: this.y - height, width: widths[k], height, borderColor: LINE, borderWidth: 0.6 });
        s.lines.forEach((l, j) => this.page.drawText(l, { x: x + pad, y: this.y - pad - size - j * lead + 1, size, font: j < s.titles ? this.bold : s.font, color: s.color ?? (head ? this.accent : INK) }));
        x += widths[k];
      });
      if (!boxed) this.page.drawLine({ start: { x: this.left, y: this.y - height }, end: { x: this.left + total, y: this.y - height }, thickness: 0.4, color: LINE });
      this.y -= height;
    };
    if (o.head) draw(o.head, -1, true);
    rows.forEach((r, i) => draw(r, i));
    this.y -= 8;
  }

  async finish(footer: (page: number, pages: number) => string): Promise<Buffer> {
    const pages = this.pdf.getPages();
    pages.forEach((p, i) => p.drawText(clean(footer(i + 1, pages.length)), { x: this.left, y: 30, size: 7.5, font: this.reg, color: SOFT }));
    return Buffer.from(await this.pdf.save());
  }
}
export { INK, SOFT, LINE };

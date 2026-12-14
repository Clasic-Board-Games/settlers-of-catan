/**
 * A tiny template renderer for the table markup in tpl.ts (the same markup as the design mockup).
 * Supports {{dotted.path}} holes in text and attributes, <sc-if value>, <sc-for list as>, and onClick="{{handler}}".
 * Each render builds a light virtual tree and patches the live DOM in place, so running CSS animations
 * (hopping pawns, a tumbling die) and camera <video> elements inside data-keep boxes are left alone.
 * sc-if / sc-for stay in the DOM as display:contents wrappers, so positions never shift between renders.
 */

type Scope = Record<string, any>;
interface VEl { k: 'el'; tag: string; ns: string | null; attrs: [string, string][]; kids: VNode[]; keep: boolean }
interface VText { k: 'text'; text: string }
interface VStatic { k: 'static'; node: Node }
type VNode = VEl | VText | VStatic;

const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
const hasHole = (s: string) => s.includes('{{');
const SRC = Symbol('src');

function lookup(scope: Scope, path: string): any {
  let v: any = scope;
  for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
  return v;
}
const str = (v: any) => (v == null || v === false ? '' : String(v));

export class Template {
  private root: DocumentFragment;
  private dyn = new WeakSet<Node>();
  private handlers: ((e: Event) => void)[] = [];

  constructor(html: string, private host: HTMLElement) {
    const t = document.createElement('template');
    t.innerHTML = html;
    this.root = t.content;
    this.mark(this.root);
    host.addEventListener('click', e => {
      const el = (e.target as Element).closest?.('[data-h]');
      if (!el || !host.contains(el)) return;
      const f = this.handlers[Number(el.getAttribute('data-h'))];
      if (f) { e.preventDefault(); f(e); }
    });
  }

  /** Marks every node that has a hole or a control tag somewhere inside it. */
  private mark(n: Node): boolean {
    let d = false;
    if (n.nodeType === 3) d = hasHole(n.nodeValue ?? '');
    else if (n.nodeType === 1) {
      const el = n as Element, tag = el.localName;
      d = tag === 'sc-if' || tag === 'sc-for' || [...el.attributes].some(a => hasHole(a.value));
    }
    for (const c of [...n.childNodes]) if (this.mark(c)) d = true;
    if (d) this.dyn.add(n);
    return d;
  }

  render(scope: Scope) {
    this.handlers = [];
    const kids = this.kids(this.root, scope);
    patchKids(this.host, kids);
  }

  private kids(n: Node, scope: Scope): VNode[] {
    const out: VNode[] = [];
    for (const c of n.childNodes) out.push(this.node(c, scope));
    return out;
  }

  private node(n: Node, scope: Scope): VNode {
    if (!this.dyn.has(n)) return { k: 'static', node: n };
    if (n.nodeType === 3) return { k: 'text', text: (n.nodeValue ?? '').replace(HOLE, (_, p) => str(lookup(scope, p))) };
    const el = n as Element, tag = el.localName;
    if (tag === 'sc-if') {
      const on = !!lookup(scope, (el.getAttribute('value') ?? '').replace(/[{}\s]/g, ''));
      return { k: 'el', tag: 'sc-if', ns: null, attrs: [], kids: on ? this.kids(el, scope) : [], keep: false };
    }
    if (tag === 'sc-for') {
      const list = lookup(scope, (el.getAttribute('list') ?? '').replace(/[{}\s]/g, '')) ?? [];
      const as = el.getAttribute('as') ?? 'item';
      const items: VNode[] = (Array.isArray(list) ? list : []).map((item: any, i: number) => {
        const s = Object.create(scope); s[as] = item; s.$index = i;
        return { k: 'el', tag: 'sc-i', ns: null, attrs: [], kids: this.kids(el, s), keep: false };
      });
      return { k: 'el', tag: 'sc-for', ns: null, attrs: [], kids: items, keep: false };
    }
    const attrs: [string, string][] = [];
    let keep = false;
    for (const a of el.attributes) {
      if (a.name.startsWith('hint-')) continue;
      if (a.name.toLowerCase() === 'onclick') {
        const f = lookup(scope, a.value.replace(/[{}\s]/g, ''));
        if (typeof f === 'function') { attrs.push(['data-h', String(this.handlers.length)]); this.handlers.push(f); }
        continue;
      }
      if (a.name === 'data-keep') keep = true;
      attrs.push([a.name, hasHole(a.value) ? a.value.replace(HOLE, (_, p) => str(lookup(scope, p))) : a.value]);
    }
    return { k: 'el', tag: el.tagName, ns: el.namespaceURI, attrs, kids: keep ? [] : this.kids(el, scope), keep };
  }
}

function create(v: VNode): Node {
  if (v.k === 'static') { const c = v.node.cloneNode(true); (c as any)[SRC] = v.node; return c; }
  if (v.k === 'text') return document.createTextNode(v.text);
  const el = v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
  if (v.tag === 'sc-if' || v.tag === 'sc-for' || v.tag === 'sc-i') (el as HTMLElement).style.display = 'contents';
  for (const [k, val] of v.attrs) el.setAttribute(k, val);
  for (const c of v.kids) el.appendChild(create(c));
  return el;
}

function sameEl(live: Node, v: VEl) {
  return live.nodeType === 1 && !(live as any)[SRC] && (live as Element).tagName === (v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? v.tag : v.tag.toUpperCase());
}

function patch(live: Node, v: VEl) {
  const el = live as Element;
  const want = new Map(v.attrs);
  for (const a of [...el.attributes]) if (!want.has(a.name) && !(a.name === 'style' && (v.tag === 'sc-if' || v.tag === 'sc-for' || v.tag === 'sc-i'))) el.removeAttribute(a.name);
  for (const [k, val] of v.attrs) if (el.getAttribute(k) !== val) el.setAttribute(k, val);
  if (!v.keep) patchKids(el, v.kids);
}

function patchKids(parent: Node, kids: VNode[]) {
  for (let i = 0; i < kids.length; i++) {
    const v = kids[i], live = parent.childNodes[i] as Node | undefined;
    if (!live) { parent.appendChild(create(v)); continue; }
    if (v.k === 'static') { if ((live as any)[SRC] !== v.node) parent.replaceChild(create(v), live); continue; }
    if (v.k === 'text') { if (live.nodeType === 3 && !(live as any)[SRC]) { if (live.nodeValue !== v.text) live.nodeValue = v.text; } else parent.replaceChild(create(v), live); continue; }
    if (sameEl(live, v)) patch(live, v);
    else parent.replaceChild(create(v), live);
  }
  while (parent.childNodes.length > kids.length) parent.removeChild(parent.lastChild!);
}

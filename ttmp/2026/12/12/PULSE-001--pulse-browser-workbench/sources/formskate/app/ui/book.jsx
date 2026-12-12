// book.jsx — the textbook: contents by part, one chapter at a time with its presets and shelf docs, search across
// the whole book, and an Export menu (one HTML page, Markdown, EPUB, or this chapter as Markdown).
const { useState, useEffect, useRef, useMemo } = React;
import { useHost, useFocus, Menu, saveFile } from './common.jsx';
import { store } from '../host.js';
import { slug } from '../markdown.js';
import { Doc } from './notes.jsx';
import { chapterLabel, bookHTML, bookMarkdown, chapterMarkdown, bookEPUB, dateStamp } from '../bookexport.js';

const short = c => /^\d+$/.test(c.n) ? c.n : c.n === 'P' ? '·' : c.n;
const partName = p => p.id === 'App' ? 'Appendices' : p.id === 'Front' ? p.title : `Part ${p.id} · ${p.title}`;
const plain = md => md.replace(/```[\s\S]*?```/g, ' ').replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#*_`>|$\\]/g, '').replace(/\s+/g, ' ');

// search: chapters whose text contains every word of the query, with the first hit's section and a snippet
function searchBook(book, q) {
  const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 1); if (!words.length) return [];
  const out = [];
  for (const c of book.chapters) {
    const low = c.body.toLowerCase(); if (!words.every(w => low.includes(w))) continue;
    const at = low.indexOf(words[0]), hits = words.reduce((a, w) => a + low.split(w).length - 1, 0);
    const before = c.body.slice(0, at), h2 = [...before.matchAll(/^## (.*)$/gm)].pop();
    const text = plain(c.body.slice(Math.max(0, at - 160), at + 200)), k = text.toLowerCase().indexOf(words[0]);
    out.push({ c, hits, section: h2 ? h2[1] : null, anchor: h2 ? slug(h2[1]) : null, snip: (k > 60 ? '…' + text.slice(k - 60) : text).slice(0, 170) + '…' });
  }
  return out.sort((a, b) => b.hits - a.hits);
}

export function BookView({ host }) {
  useHost(host, 1);
  const book = host.book;
  const [ch, setChRaw] = useState(() => { const s = store.get('bookCh', null); return book && book.chapters.some(c => c.n === s) ? s : book && book.chapters[0] && book.chapters[0].n; });
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [busy, setBusy] = useState(null), [nav, setNav] = useState(0);
  const sc = useRef(null), pending = useRef(null);
  const setCh = (n, anchor) => { pending.current = anchor || null; setChRaw(String(n)); setNav(k => k + 1); store.set('bookCh', String(n)); setOpen(false); };
  useFocus(host, 'book', r => { if (r.ch) setCh(r.ch, r.anchor); });
  useEffect(() => {
    if (!sc.current) return;
    if (pending.current) { const el = sc.current.querySelector('#' + CSS.escape('b-' + pending.current)); pending.current = null; if (el) { el.scrollIntoView({ block: 'start' }); return; } }
    sc.current.scrollTop = 0;
  }, [ch, nav]);
  const results = useMemo(() => q.trim() ? searchBook(book, q.trim()) : null, [q, book]);
  if (!book) return <div className="tabbody"><p className="empty padded">This build has no book.</p></div>;
  const i = Math.max(0, book.chapters.findIndex(c => c.n === ch)), c = book.chapters[i], prev = book.chapters[i - 1], next = book.chapters[i + 1];
  const part = book.parts.find(p => p.id === c.part);
  const firstOfPart = !prev || prev.part !== c.part;
  const written = book.chapters.filter(x => !x.draft).length;

  const doExport = async (kind) => {
    setBusy(kind);
    try {
      await new Promise(r => setTimeout(r, 30));
      const base = 'kickflips-from-first-principles';
      if (kind === 'html') await saveFile(host, `${base}.html`, bookHTML(book));
      else if (kind === 'md') await saveFile(host, `${base}.md`, bookMarkdown(book));
      else if (kind === 'epub') await saveFile(host, `${base}.epub`, await bookEPUB(book));
      else if (kind === 'chapter') await saveFile(host, `${base}-${c.n.toLowerCase().padStart(2, '0')}-${c.slug}.md`, chapterMarkdown(book, c));
    } catch (e) { host.toast('Export failed: ' + e.message, true); console.error(e); }
    setBusy(null);
  };

  return <div className="tabbody bookview">
    <nav className={'bcontents' + (open ? ' open' : '')} aria-label="Contents of the book">
      <div className="btitle"><b>{book.title}</b><small>{written < book.chapters.length ? `${written} of ${book.chapters.length} chapters written` : `${book.chapters.length} chapters`}</small></div>
      <input className="filter" placeholder="search the book" value={q} onChange={e => setQ(e.target.value)} aria-label="Search the book" />
      {results ? <div className="bresults">
        {results.length ? results.map(r => <button key={r.c.n} onClick={() => setCh(r.c.n, r.anchor)}><span className="bn">{short(r.c)}</span><span><b>{r.c.title}</b>{r.section && <em>{r.section}</em>}<small>{r.snip}</small></span></button>) : <p className="empty">No chapter mentions that.</p>}
      </div> : book.parts.map(p => {
        const chs = book.chapters.filter(x => x.part === p.id); if (!chs.length) return null;
        return <div key={p.id} className="bpart"><div className="grp">{partName(p)}</div>
          {chs.map(x => <button key={x.n} className={(x.n === c.n ? 'on' : '') + (x.draft ? ' draft' : '')} onClick={() => setCh(x.n)} title={x.about}><span className="bn">{short(x)}</span><span className="bt">{x.title}</span></button>)}
        </div>;
      })}
    </nav>
    {open && <div className="bscrim" onClick={() => setOpen(false)} />}
    <div className="bmain">
      <div className="toolbar">
        <button className="btn sm bcbtn" onClick={() => setOpen(!open)} aria-expanded={open}>Contents</button>
        <span className="ntitle"><span className="pcode">{chapterLabel(c)}</span> <b>{c.title}</b></span>
        <span className="sp" />
        <button className="ibtn" disabled={!prev} onClick={() => prev && setCh(prev.n)} title={prev ? `${chapterLabel(prev)}: ${prev.title}` : ''} aria-label="Previous chapter">‹</button>
        <button className="ibtn" disabled={!next} onClick={() => next && setCh(next.n)} title={next ? `${chapterLabel(next)}: ${next.title}` : ''} aria-label="Next chapter">›</button>
        <Menu label={<span>{busy ? 'Exporting…' : 'Export'} <span className="caret">▾</span></span>} align="right" className="bexport" btnClass="btn sm" title="Save the book as a file">
          <button onClick={() => doExport('html')}><span className="t">The whole book as one web page</span><small>.html with maths, figures and contents; open it in a browser and print it for a PDF</small></button>
          <button onClick={() => doExport('epub')}><span className="t">The whole book as an e-book</span><small>.epub for Apple Books, Kobo, Calibre and other readers</small></button>
          <button onClick={() => doExport('md')}><span className="t">The whole book as Markdown</span><small>one .md file; figures as inline SVG</small></button>
          <hr />
          <button onClick={() => doExport('chapter')}><span className="t">This chapter as Markdown</span><small>{chapterLabel(c)}: {c.title}</small></button>
          <p className="note">Links that drive the workbench become plain text outside it. Exported {dateStamp()}.</p>
        </Menu>
      </div>
      <div className="scroll" ref={sc}>
        {firstOfPart && part && part.id !== 'Front' && <div className="doc bpartopen"><div className="lbl">{part.id === 'App' ? 'Appendices' : `Part ${part.id}`}</div><h2>{part.title}</h2><p>{part.about}</p></div>}
        <div className="doc bchlabel"><span>{chapterLabel(c)}</span>{c.draft && <em> · not written yet</em>}</div>
        <Doc host={host} md={c.body} prefix="b-" scrollRef={sc} />
        {(c.presets.length > 0 || c.docs.length > 0) && <div className="doc related bpairs">
          {c.presets.length > 0 && <><h4>In the workbench</h4><ul>{c.presets.map(id => { const p = host.presetById(id); return p ? <li key={id}><a href="#" className="lablink" onClick={e => { e.preventDefault(); host.loadPreset(id); }}>{id} {p.title}</a> <span className="dim">— {p.about}</span></li> : null; })}</ul></>}
          {c.docs.length > 0 && <><h4>On the shelf</h4><ul>{c.docs.map(id => { const d = host.docs.find(x => x.id === id); return d ? <li key={id}><a href="#" className="lablink" onClick={e => { e.preventDefault(); host.link('lab:doc?id=' + id); }}>{d.title}</a> <span className="dim">— {d.about}</span></li> : null; })}</ul></>}
        </div>}
        <div className="doc bnav">
          {prev ? <button onClick={() => setCh(prev.n)}><small>‹ {chapterLabel(prev)}</small><b>{prev.title}</b></button> : <span />}
          {next ? <button className="nx" onClick={() => setCh(next.n)}><small>{chapterLabel(next)} ›</small><b>{next.title}</b></button> : <span />}
        </div>
      </div>
    </div>
  </div>;
}

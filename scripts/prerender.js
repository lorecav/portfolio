/* Writes the rendered content into the HTML files, so the site can be read
   without JavaScript (link previews, filters, restricted browsers).
   js/app.js still renders the page normally in a browser.
   Run after every change to content/data.js:  node scripts/prerender.js */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(root, f), "utf8");

function render(page, search) {
  const els = {}, el = id => els[id] || (els[id] = { id, innerHTML: "", style: {}, focus() {}, scrollIntoView() {}, querySelectorAll: () => [], classList: { toggle() {} } });
  const metas = {};
  const document = {
    title: "", documentElement: { lang: "en" }, body: { dataset: { page } },
    getElementById: el, querySelector: s => metas[s] || (metas[s] = { setAttribute(k, v) { this[k] = v; } }),
    querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ addEventListener() {}, setAttribute() {} })
  };
  const window = {};
  const ctx = { window, document, location: { search: search || "", hash: "" }, URLSearchParams, addEventListener() {}, scrollTo() {}, console };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read("content/data.js"), ctx);
  ctx.window.PORTFOLIO = ctx.window.PORTFOLIO;
  Object.assign(ctx, ctx.window);
  vm.runInContext(read("js/app.js").replace("window.PORTFOLIO", "(window.PORTFOLIO)"), ctx);
  return { hdr: el("hdr").innerHTML, main: el("main").innerHTML, ftr: el("ftr").innerHTML, title: document.title, metas, data: ctx.window.PORTFOLIO };
}

function inject(file, r) {
  let h = read(file);
  const put = (tag, id, html) => {
    const re = new RegExp(`(<${tag}[^>]*id="${id}"[^>]*>)[\\s\\S]*?(</${tag}>)`);
    if (!re.test(h)) throw new Error(`${file}: #${id} not found`);
    h = h.replace(re, (m, a, b) => a + html + b);
  };
  put("header", "hdr", r.hdr); put("main", "main", r.main); put("footer", "ftr", r.ftr);
  if (r.title) h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${r.title}</title>`);
  fs.writeFileSync(path.join(root, file), h);
  console.log("prerendered", file);
}

inject("index.html", render("home"));
inject("work.html", render("work"));
inject("about.html", render("about"));

/* project.html serves every case study from ?p=; without JavaScript it shows
   each case study's summary and "At a glance" box, with a link to it. */
const r = render("work"), D = r.data;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const t = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const list = D.projects.filter(p => p.visible !== false).sort((a, b) => (a.order || 99) - (b.order || 99)).map(p => {
  const g = p.glance || {};
  return `<article style="margin-top:48px"><h2><a href="project.html?p=${encodeURIComponent(p.slug)}">${t(p.title)}</a></h2><p class="lead">${t(p.summary)}</p>
    <dl class="dec"><div><dt>Problem</dt><dd>${t(p.problem)}</dd></div><div><dt>My role</dt><dd>${t(p.role)}</dd></div>
    ${(g.decisions || []).length ? `<div><dt>Key decisions</dt><dd><ul>${g.decisions.map(d => `<li>${t(d)}</li>`).join("")}</ul></dd></div>` : ""}
    <div><dt>Outcome</dt><dd>${t(p.outcome)}</dd></div>${g.metrics ? `<div><dt>Why no metrics</dt><dd>${t(g.metrics)}</dd></div>` : ""}</dl></article>`;
}).join("");
inject("project.html", { hdr: r.hdr, ftr: r.ftr, title: "", main: `<div class="wrap" style="padding-top:40px;padding-bottom:80px"><h1 style="margin-bottom:24px">Case studies</h1>${list}</div>` });

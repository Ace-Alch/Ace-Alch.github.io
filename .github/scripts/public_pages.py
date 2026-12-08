"""Apply the shared portfolio shell and compose the public project pages."""
from html import escape, unescape
import json
from pathlib import Path
import re

SECTION = re.compile(r'<section(?P<attrs>[^>]*\bclass="[^"]*\bstory-section\b[^"]*"[^>]*)>')
LABELS = {
    "What this project explores.": "Project overview",
    "The parts that connect.": "System design",
    "Look a little closer.": "Engineering notes",
    "Scope.Evidence. Next.": "Evidence and next steps",
    "Scope. Evidence. Next.": "Evidence and next steps",
}
INTERACTIVE = {
    "automated-sorting-conveyor": "Sorting line",
    "CAD_FPV_Drone": "3D assembly",
    "Inertia-Control-Studio": "Control studio",
    "GPU-Accelerated-Satellite-Sim": "Orbital simulation",
    "smart-hospital-bed": "Bed controls",
    "Sounder": "Signal generator",
    "LED-Matrix-Game": "LED matrix game",
    "shiftfolio": "Roster editor",
}


def portfolio_header():
    links = (
        ("/", "Home"), ("/#about", "About"), ("/#projects", "Projects"),
        ("/skills/", "Skills"), ("/certificates/", "Certificates"), ("/#contact", "Contact"),
    )
    nav = "".join(f'<a href="{href}">{label}</a>' for href, label in links)
    return f"""<header class="portfolio-header">
  <div class="portfolio-bar">
    <a class="portfolio-mark" href="/" aria-label="Mehdi Moallemkolaei, home"><span>m<span>.</span></span><strong>MEHDI<br>MOALLEMKOLAEI</strong></a>
    <nav class="portfolio-nav" aria-label="Main navigation">{nav}</nav>
    <div class="portfolio-tools">
      <details class="portfolio-menu"><summary aria-label="Open navigation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg></summary><nav aria-label="Mobile navigation">{nav}</nav></details>
      <details class="portfolio-settings"><summary aria-label="Appearance settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 17H5m14-10h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg></summary>
        <div class="portfolio-preferences"><strong>Appearance</strong><label>Theme <select data-portfolio-theme><option value="dark">Dark</option><option value="light">Light</option></select></label><label><input type="checkbox" data-portfolio-motion> Reduce motion</label></div>
      </details>
    </div>
  </div>
</header>"""


CLIENT_UPDATES = {"/assets/portfolio-data-CJxOzTH3.js":"/assets/portfolio-data-5a1ddfabf5fa.js","/assets/resume-view-BfNm5tR4.js":"/assets/resume-view-4d6cdd38a582.js","/assets/profile-sections-CWgXZz_G.js":"/assets/profile-timeline-e352621c0a88.js"}


def update_imports(html):
    current = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
    values = json.loads(current.group(1)) if current else {}
    values.setdefault("imports", {}).update(CLIENT_UPDATES)
    entry = '<script type="importmap">' + json.dumps(values, separators=(",", ":")) + '</script>'
    if current:
        return html[:current.start()] + entry + html[current.end():]
    return html.replace("<head>", "<head>" + entry, 1)


def add_shell(html, path):
    if '<html lang="en" data-theme="dark" data-studio-static>' in html:
        return html
    if "__VINEXT_RSC_" in html:
        html = update_imports(html)
    shared = '<!-- portfolio-shared:start --><link rel="icon" href="/derafsh-favicon.svg"><link rel="stylesheet" href="/assets/portfolio-slate-497f473cbe7c.css"><script defer src="/assets/portfolio-ui-381a9b5d361b.js"></script><script type="module" src="/assets/portfolio-lens-c4e29b320621.mjs"></script><!-- portfolio-shared:end -->'
    if path == "profile/index.html":
        shared = shared.replace("<!-- portfolio-shared:end -->", '<link rel="modulepreload" href="/assets/education-route-94420c57d192.mjs"><!-- portfolio-shared:end -->')
    if "<!-- portfolio-shared:start -->" in html:
        return re.sub(r'<!-- portfolio-shared:start -->[\s\S]*?<!-- portfolio-shared:end -->', lambda _: shared, html, count=1)
    html = re.sub(r'</head\s*>', lambda tag: shared + tag.group(0), html, count=1, flags=re.I)
    if 'class="header-wrap"' in html:
        return html
    if "__VINEXT_RSC_" in html:
        return html.replace("</head>", '<meta name="portfolio-mount" content="' + escape(portfolio_header(), quote=True) + '"></head>', 1)
    html = re.sub(r'<header class="site-nav">.*?</header>', "", html, count=1, flags=re.S)
    if path == "apps/conveyor/index.html":
        html = re.sub(r'<header class="masthead">.*?</header>', "", html, count=1, flags=re.S)
    return re.sub(r'<body\b[^>]*>', lambda tag: tag.group(0) + portfolio_header(),
                  html, count=1, flags=re.I)


def project_page(html, record, conveyor):
    slug = record["slug"]
    title = escape(record["title"])
    html = re.sub(
        r'<section id="interactive" class="project-experience section".*?</section>\s*',
        "", html, count=1, flags=re.S,
    )
    html = re.sub(r'<script defer src="/work/project-experience\.js"></script>|<link rel="stylesheet" href="/work/project-experience\.css">', "", html)
    hero = re.search(r'<section class="story-hero"[^>]*>[\s\S]*?</section>', html)
    if not hero:
        raise ValueError(f"Missing project hero: {slug}")

    header = hero.group(0)
    if "data-static-story" not in header:
        header = header.replace('<section class="story-hero"', '<section class="story-hero" data-static-story', 1)
    repo = escape(record["repo"], quote=True)
    links = '<div class="story-links"><a class="pill project-repo" href="' + repo + '">Repository ↗</a></div>'
    header, count = re.subn(r'<div class="story-links">.*?</div>', lambda _: links, header, flags=re.S)
    if count != 1:
        raise ValueError(f"Unexpected project actions: {slug}")

    sections = []
    interactive = ""
    if record.get("demo"):
        name = INTERACTIVE[slug]
        sections.append(("interactive", name))
        if slug == "automated-sorting-conveyor":
            body = conveyor
            html = html.replace("</head>", '<link rel="stylesheet" href="/work/conveyor-inline.css"><script type="module" src="/apps/conveyor/station-inline.mjs"></script></head>', 1)
            html = re.sub(r'<div class="story-visual">\s*<a href="/apps/conveyor/">.*?</a>\s*</div>', "", html, count=1, flags=re.S)
        else:
            url = escape(record["demo"], quote=True)
            body = f'<iframe src="{url}" title="{title} interactive view" loading="lazy" allow="fullscreen"></iframe>'
        interactive = f'<section class="project-live section" id="interactive" data-project-chapter><h2>{name}</h2>{body}</section>'

    def mark(match):
        attrs = match["attrs"].replace("story-section reveal", "story-section")
        ident = re.search(r'\bid="([^"]+)"', attrs)
        name = ident.group(1) if ident else f"chapter-{len(sections)+1}"
        heading = re.search(r"<h2\b[^>]*>(.*?)</h2>", html[match.end():], re.S)
        if heading:
            plain = unescape(re.sub(r"<[^>]+>", " ", heading.group(1)))
            plain = " ".join(plain.split())
            label = LABELS.get(plain, plain.rstrip("."))
            sections.append((name, label))
        if not ident:
            attrs += f' id="{name}"'
        return f'<section{attrs} data-project-chapter>'

    html = SECTION.sub(mark, html)
    html = html.replace(hero.group(0), header, 1)
    if sections:
        jumps = "".join(f'<a href="#{escape(key)}">{escape(label)}</a>' for key, label in sections)
        nav = f'<nav class="project-chapters" aria-label="On this page">{jumps}</nav>'
        html = html.replace(header, header + nav + interactive, 1)
    return html.replace('<main id="main">', '<main id="main" class="project-flow">', 1)


def prepare_public_pages(output, deployed_paths):
    records = json.loads((output / "archive/projects.json").read_text(encoding="utf-8"))
    by_page = {f'work/{project["slug"]}/index.html': project for project in records}
    home = (output / "index.html").read_text(encoding="utf-8")
    match = re.search(r'<div class="circuit-backdrop"[^>]*>(<svg[\s\S]*?</svg>)</div>', home)
    if not match:
        raise ValueError("Missing homepage circuit artwork")
    circuit = match.group(1).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="#426d91" ', 1)
    (output / "assets/site-circuit.svg").write_text(circuit, encoding="utf-8")

    original = (output / "apps/conveyor/index.html").read_text(encoding="utf-8")
    workspace = original.split('<div class="workspace">', 1)[1].split("</main>", 1)[0].strip()
    conveyor = '<div class="conveyor-live" data-conveyor><div class="workspace">' + workspace.replace('src="./overview.webp"', 'src="/apps/conveyor/overview.webp"').replace("Scroll to zoom.", "Use + and − to zoom.") + '</div>'

    for name in deployed_paths:
        if not name.endswith(".html"):
            continue
        page = output / name
        html = page.read_text(encoding="utf-8")
        if re.search(r'http-equiv=["\']?refresh', html, re.I):
            continue
        if name == "404.html" and "<head" not in html:
            html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title></head><body><main class="portfolio-error"><h1>Page not found</h1><a href="/#projects">Browse projects</a></main></body></html>'
        if name.startswith("work/"):
            html = re.sub(r'<div class="story-next"[^>]*>[\s\S]*?</div>', "", html)
        if name in by_page and 'data-static-story' not in html:
            html = project_page(html, by_page[name], conveyor)
        page.write_text(add_shell(html, name), encoding="utf-8")

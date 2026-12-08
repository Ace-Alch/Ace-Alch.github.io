"""Verify the standalone pages and their build-time C++ output."""
from html.parser import HTMLParser
from pathlib import Path
import os
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

class StandalonePage(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = set()
        self.ids = set()
        self.fragments = set()
        self.headings = 0

    def handle_starttag(self, tag, fields):
        attrs = dict(fields)
        if tag == 'h1':
            self.headings += 1
        if 'id' in attrs:
            if attrs['id'] in self.ids:
                raise ValueError(f"Duplicate ID: {attrs['id']}")
            self.ids.add(attrs['id'])
        if any(name.startswith('on') for name in attrs):
            raise ValueError('Inline event handler in standalone HTML')
        if tag == 'script' and not attrs.get('src'):
            raise ValueError('Inline script in standalone HTML')
        for field in ('href','src','poster','data-city-demo'):
            value = attrs.get(field)
            if not value:
                continue
            url = urlsplit(value)
            if value.startswith('#') and url.fragment:
                self.fragments.add(unquote(url.fragment))
            if value.startswith('/') and not url.netloc:
                self.refs.add(unquote(url.path))
            if url.scheme.lower() == 'javascript':
                raise ValueError('Script URL in standalone HTML')

def audit_pages(output):
    count = 0
    for page in [output / 'index.html', output / 'certificates/index.html',
                 output / 'profile/index.html', output / 'resume/index.html',
                 output / 'work/MasterThesis2026/index.html']:
        parser = StandalonePage()
        parser.feed(page.read_text(encoding='utf-8'))
        if parser.headings != 1 or parser.fragments - parser.ids:
            raise ValueError(f'Invalid headings or fragments in {page}: {parser.fragments - parser.ids}')
        for url in parser.refs:
            target = output / url.lstrip('/')
            if not (target.is_file() or (target / 'index.html').is_file()):
                raise ValueError(f'Unresolved site URL {url} in {page}')
        count += 1
    print(f'Checked links, headings and inline code on {count} standalone pages.')

def verify_motion(root):
    if os.name == 'nt':
        return
    with TemporaryDirectory() as temporary:
        exe = Path(temporary) / 'motion'
        subprocess.run([os.environ.get('CXX', 'c++'), '-std=c++23', '-O2', '-Wall',
                        '-Wextra', '-Werror', str(root / '.github/scripts/motion.cpp'),
                        '-o', str(exe)], check=True)
        result = subprocess.run([str(exe)], check=True, capture_output=True, text=True)
    if result.stdout != (root / 'assets/studio-motion.css').read_text(encoding='utf-8'):
        raise ValueError('C++ motion output differs from assets/studio-motion.css')

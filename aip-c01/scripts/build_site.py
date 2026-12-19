"""Build a static study catalog from the repository's HTML documents."""
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
import argparse
import shutil

ROOT = Path(__file__).resolve().parents[1]
SKIP = {'.git', '.github', '_site', 'node_modules', 'scripts', 'tests', '__pycache__', 'backup', '백업자료'}
ASSETS = {'.html', '.htm', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.pdf', '.mp3', '.mp4'}


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_title = False
        self.title = ''
        self.kind = ''

    def handle_starttag(self, tag, attrs):
        if tag == 'title':
            self.in_title = True
        if tag == 'meta':
            values = dict(attrs)
            if values.get('name') == 'study-kind':
                self.kind = values.get('content', '')

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data


def documents(root):
    result = []
    for path in root.rglob('*'):
        relative = path.relative_to(root)
        if not path.is_file() or any(part in SKIP or part.startswith('.') for part in relative.parts):
            continue
        if path.suffix.lower() not in {'.html', '.htm'} or path.stem.lower() == 'index':
            continue
        meta = Metadata()
        meta.feed(path.read_text(encoding='utf-8-sig'))
        title = ' '.join(meta.title.split()) or path.stem
        hint = (relative.as_posix() + ' ' + title).lower()
        kind = meta.kind if meta.kind in {'exam', 'notes'} else ('exam' if any(word in hint for word in ['모의고사', 'mock-exam', 'quiz', 'practice exam']) else 'notes')
        result.append({'path': relative.as_posix(), 'title': title, 'kind': kind})
    return sorted(result, key=lambda item: (item['kind'] != 'exam', item['path']))


def make_index(items):
    cards = []
    for item in items:
        category = '모의고사' if item['kind'] == 'exam' else '학습노트'
        cards.append(f'''<a class="card" data-kind="{item['kind']}" href="{quote(item['path'], safe='/')}">
<span class="tag">{category}</span><h2>{escape(item['title'])}</h2>
<p class="filename">{escape(item['path'])}</p><span class="open">학습 시작 <span aria-hidden="true">↗</span></span></a>''')
    exams = sum(item['kind'] == 'exam' for item in items)
    template = (ROOT / 'scripts' / 'index.template.html').read_text(encoding='utf-8')
    return template.replace('__CARDS__', '\n'.join(cards)).replace('__TOTAL__', str(len(items))).replace('__EXAMS__', str(exams)).replace('__NOTES__', str(len(items) - exams))


def build(output):
    items = documents(ROOT)
    if not items:
        raise SystemExit('No study HTML files found.')
    output.mkdir(parents=True, exist_ok=True)
    for path in ROOT.rglob('*'):
        relative = path.relative_to(ROOT)
        if not path.is_file() or any(part in SKIP or part.startswith('.') for part in relative.parts):
            continue
        if path.suffix.lower() not in ASSETS or path == ROOT / 'index.html':
            continue
        target = output / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
    if any(item['path']=='aws-genai-dev-pro-quiz-148.html' for item in items):
        from study import publish
        index = publish(output, items)
    else:
        index = make_index(items)
    (output / 'index.html').write_text(index, encoding='utf-8', newline='\n')
    (output / '.nojekyll').touch()
    print(f'Built {len(items)} documents: {sum(i["kind"] == "exam" for i in items)} exams, {sum(i["kind"] == "notes" for i in items)} notes')
    for item in items:
        print(item['path'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=ROOT / '_site')
    args = parser.parse_args()
    output = args.output.resolve()
    if output not in {ROOT / '_site', ROOT.parent / '_site' / ROOT.name}:
        raise SystemExit('Choose the standalone or combined Pages build directory.')
    build(output)

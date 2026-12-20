"""Cross-check the standalone Pages output against the original source documents."""
import json
from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT.parent / '_site' / 'aip-c01'


class StaticQuestions(HTMLParser):
    """Read the original 40-question forms independently of the site builder."""
    def __init__(self, source):
        super().__init__()
        self.rows = []
        self.field = None
        self.feed(source)

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if 'data-answer' in attrs:
            self.rows.append(dict(choices=[], answers=[attrs['data-answer']]))
        if tag == 'input':
            self.rows[-1]['choices'].append({'label': attrs['value'], 'text': ''})
            self.field = 'choice'
        if attrs.get('class') in ('q-text','explain'):
            self.field = 'question' if attrs['class'] == 'q-text' else 'explanation'
            self.rows[-1][self.field] = ''

    def handle_data(self, text):
        if self.field == 'choice':
            self.rows[-1]['choices'][-1]['text'] += text
        elif self.field:
            self.rows[-1][self.field] += text

    def handle_endtag(self, tag):
        if tag == 'label':
            item = self.rows[-1]['choices'][-1]
            item['text'] = item['text'].strip().removeprefix(item['label'] + '. ')
        if tag in ('div','label'):
            self.field = None


counts, multi, table_count = {}, 0, 0
for file in sorted(SITE.rglob('*.html')):
    if file.name == 'index.html':
        continue
    page = file.read_text(encoding='utf8')
    source = (ROOT / file.relative_to(SITE)).read_text(encoding='utf8')
    match = re.search(r'<script type="application/json" id="config">(.*?)</script>', page, re.S)
    if not match:  # Additional independently authored HTML files
        continue
    cfg = json.loads(match[1])
    if cfg.get('namespace') != 'exam-kit.v1.cert-aip-c01':
        continue
    kind, raw = cfg['page'], cfg['raw']
    counts[kind] = len(raw)
    if kind in ('first', 'second'):
        assert StaticQuestions(source).rows == [q['ko'] for q in raw], kind
    elif kind == 'bank':
        assert raw == json.loads(source.split('id="quiz-data"',1)[1].split('>',1)[1].split('</script>',1)[0])
        for n, q in enumerate(raw, 1):
            assert q['num'] == n and q['ko']['answers'] == q['en']['answers']
            assert [a['label'] for a in q['ko']['choices']] == [a['label'] for a in q['en']['choices']]
            multi += len(q['ko']['answers']) > 1
    else:
        tables = re.findall(r'<table\b.*?</table>',source,re.S)
        assert tables == re.findall(r'<table\b.*?</table>',page,re.S)
        table_count += len(tables)
        assert re.findall(r'href="(https://[^"]+)"', source) == re.findall(r'href="(https://[^"]+)"',page)
        if kind != 'quick':
            original = json.JSONDecoder().raw_decode(re.split(r'const QUESTIONS\s*=\s*',source)[1])[0]
            assert raw == original, kind
            for q in raw:
                multi += len(q.get('a',q.get('answer'))) > 1
                chapter = q.get('link') or 'task-' + q['task'].replace('.','-')
                assert f'id="{chapter}"' in page, chapter
    print(kind, len(raw))
assert counts == dict(quick=0,foundation=50,full=120,first=40,second=40,bank=148), counts
assert multi == 43 and table_count == 41, (multi,table_count)
print(f'PASS {sum(counts.values())} questions, {multi} multi-select, {table_count} tables')

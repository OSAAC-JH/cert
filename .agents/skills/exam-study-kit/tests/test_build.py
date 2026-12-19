"""Run from the repository root with python -m unittest discover -s tests."""
import copy
from html.parser import HTMLParser
import json
from pathlib import Path
import tempfile
import unittest

from scripts.build import build, read_course, validate

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / 'examples' / 'course.json'


class Inventory(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids, self.links, self.cards = [], [], []
        self.config, self.reading = '', False
        self.feed(html)
        self.config = json.loads(self.config)

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a' and 'href' in attrs:
            self.links.append(attrs['href'])
        if attrs.get('class') == 'q-card':
            self.cards.append(json.loads(attrs['data-answer']))
        if attrs.get('id') == 'config':
            self.reading = True

    def handle_data(self, data):
        if self.reading:
            self.config += data

    def handle_endtag(self, tag):
        if tag == 'script':
            self.reading = False


class KitTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.out = self.folder / 'site'
        self.data = read_course(DEMO)

    def compile(self):
        p = self.folder / 'course.json'
        p.write_text(json.dumps(self.data, ensure_ascii=False), encoding='utf-8')
        return build(p, self.out)

    def test_links_and_answers(self):
        files = build(DEMO, self.out)
        self.assertEqual(files, self.compile())
        pages = {name: Inventory(html) for name, html in files.items()}
        self.assertEqual(len(pages), 4)
        for name, page in pages.items():
            self.assertEqual(len(page.ids), len(set(page.ids)), name)
            links = page.links + [q['link'] for q in page.config.get('questions', []) if 'link' in q]
            for link in links:
                file, _, anchor = link.partition('#')
                target = pages[file.removeprefix('./') or name]
                if anchor and anchor != 'top':
                    self.assertIn(anchor, target.ids, link)
        for note in self.data['notes']:
            answers = [q['answer']-1 for group in note['sets'] for q in group['questions']]
            self.assertEqual(pages['note-'+note['id']+'.html'].cards, answers)
        for mock in self.data['mocks']:
            qs = pages['mock-'+mock['id']+'.html'].config['questions']
            self.assertEqual([q['answer']+1 for q in qs], [q['answer'] for q in mock['questions']])

    def test_multiple_answers_and_aws_theme(self):
        self.data['theme'] = 'aws'
        self.data['notes'][0]['sets'][0]['questions'][0]['answer'] = [1, 2]
        self.data['mocks'][0]['questions'][0]['answer'] = [2, 1]
        files = self.compile()
        self.assertEqual(Inventory(files['note-summary.html']).cards[0], [0, 1])
        mock = Inventory(files['mock-first.html']).config
        self.assertEqual(mock['questions'][0]['answer'], [1, 0])
        for html in files.values():
            self.assertIn('--orange:#ff9900', html)
        self.data['theme'] = 'unknown'
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_standalone_note_and_revision(self):
        self.data.pop('mocks')
        note = self.data['notes'][0]
        note.pop('sets')
        name = 'note-summary.html'
        before = Inventory(self.compile()[name])
        self.assertEqual(before.cards, [])
        self.assertNotIn('nav1', before.ids)
        note['revision'] += 1
        self.assertNotEqual(before.config['key'], Inventory(self.compile()[name]).config['key'])

    def test_standalone_mock_and_escaping(self):
        self.data.pop('notes')
        for q in self.data['mocks'][0]['questions']:
            q.pop('ref')
        value = '</script><img id="injected" src="x"> & @@UNKNOWN@@'
        self.data['title'] = value
        files = self.compile()
        self.assertEqual(len(files), 2)
        for body in files.values():
            inv = Inventory(body)
            self.assertNotIn('injected', inv.ids)
            self.assertEqual(inv.config['course'], value)

    def test_rejects_invalid_content(self):
        for prop, value in [('choices', ['same','same']), ('answer', 0), ('answer', 5),
                            ('answer', True), ('answer', [1, 1]), ('answer', [1]),
                            ('answer', [0, 2]), ('answer', [1, False]),
                            ('ref','missing'), ('explanation',' ')]:
            bad = copy.deepcopy(self.data)
            bad['notes'][0]['sets'][0]['questions'][0][prop] = value
            with self.subTest(prop=prop, value=value), self.assertRaises(ValueError):
                validate(bad)
        self.data['notes'][0]['sections'][0]['concepts'][0]['blocks'] = [
            {'table': {'caption':'test', 'headers':['x','y'], 'rows':[['only one']]}}]
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_duplicate_ids_and_invalid_paths(self):
        self.data['notes'].append(self.data['notes'][0])
        with self.assertRaises(ValueError):
            validate(self.data)
        self.data['notes'] = ['../other.json']
        with self.assertRaises(ValueError):
            self.compile()

    def test_protects_unmanaged_output(self):
        self.out.mkdir()
        p = self.out / 'index.html'
        p.write_text('keep',encoding='utf-8')
        with self.assertRaises(ValueError):
            self.compile()
        self.assertEqual(p.read_text(encoding='utf-8'), 'keep')


if __name__ == '__main__':
    unittest.main()

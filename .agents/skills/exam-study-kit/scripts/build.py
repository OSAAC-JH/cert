"""Build a standalone exam website from UTF-8 JSON with Python 3.10+."""
import argparse
import json
import re
from html import escape
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
TOKEN = re.compile(r'@@([A-Z_]+)@@')
MARKER = '<!-- exam-study-kit v1 -->'
SYMBOLS = '①②③④⑤⑥⑦⑧⑨⑩'


def check(condition, where, message):
    if not condition:
        raise ValueError(f'{where} · {message}')


def require(obj, keys, where, optional=''):
    check(isinstance(obj, dict), where, '객체가 필요합니다')
    for k in keys.split():
        check(k in obj, where, f'{k} 필드가 없습니다')
    extra = set(obj) - set((keys + ' ' + optional).split())
    check(not extra, where, f'알 수 없는 필드 {sorted(extra)}')


def nonempty(value, where):
    check(isinstance(value, str) and value.strip(), where, '빈 문자열은 사용할 수 없습니다')
    return value


def array(value, where, minimum=1):
    check(isinstance(value, list) and len(value) >= minimum, where, f'원소가 {minimum}개 이상인 배열이 필요합니다')
    return value


def strings(value, where, minimum=1):
    for i, s in enumerate(array(value, where, minimum)):
        nonempty(s, f'{where}[{i}]')


def slug(value, where, seen):
    check(isinstance(value, str) and re.fullmatch('[a-z][a-z0-9-]{0,62}', value), where, 'id는 영문 소문자로 시작하는 1~63자 소문자·숫자·하이픈 조합입니다')
    check(value not in seen, where, f'id 중복 {value}')
    seen.add(value)


def integer(v, lo, hi, where):
    check(type(v) is int and lo <= v <= hi, where, f'{lo}~{hi} 범위의 정수가 필요합니다')


def fields(obj, keys, where):
    for k in keys.split():
        if k in obj:
            nonempty(obj[k], f'{where}.{k}')


def validate_block(b, where):
    if isinstance(b, str):
        nonempty(b, where)
        return
    check(isinstance(b, dict) and len(b) == 1, where, '한 블록에 한 종류만 허용합니다')
    kind, value = next(iter(b.items()))
    if kind in ('tip', 'caution', 'heading'):
        nonempty(value, where)
    elif kind == 'list':
        strings(value, where)
    elif kind == 'formula':
        require(value, 'name', where, 'expression numerator denominator terms')
        fields(value, 'name expression numerator denominator terms', where)
        keys = set(value) - {'name', 'terms'}
        check(keys in ({'expression'}, {'numerator', 'denominator'}), where, '일반식 또는 분자와 분모를 지정하세요')
    elif kind == 'table':
        require(value, 'caption headers rows', where)
        nonempty(value['caption'], where)
        strings(value['headers'], where, 2)
        for row in array(value['rows'], where):
            strings(row, where)
            check(len(row) == len(value['headers']), where, '표의 열 수를 확인하세요')
    else:
        raise ValueError(f'{where} · 지원하지 않는 블록 {kind}')


def questions(qs, where, concepts):
    ids = set()
    for i, q in enumerate(array(qs, where), 1):
        loc = f'{where} Q{i}'
        require(q, 'id prompt choices answer explanation', loc, 'ref')
        slug(q['id'], loc, ids)
        fields(q, 'prompt explanation ref', loc)
        strings(q['choices'], loc, 2)
        check(len(q['choices']) <= len(SYMBOLS), loc, '선지는 최대 10개입니다')
        check(len({x.strip() for x in q['choices']}) == len(q['choices']), loc, '중복된 선지입니다')
        answers = q['answer']
        if isinstance(answers, list):
            array(answers, loc + '.answer', 2)
            for answer in answers:
                integer(answer, 1, len(q['choices']), loc + '.answer')
            check(len(answers) == len(set(answers)), loc, '정답 번호가 중복됩니다')
        else:
            integer(answers, 1, len(q['choices']), loc + '.answer')
        if 'ref' in q:
            check(q['ref'] in concepts, loc, '잘못된 개념 참조 ' + q['ref'])


def validate(data):
    require(data, 'id title', 'course', 'intro notes mocks theme')
    check(data.get('theme', 'default') in ('aws', 'default'), 'course.theme', '지원하지 않는 테마입니다')
    slug(data['id'], 'course', set())
    fields(data, 'title intro', 'course')
    refs = set()
    check(data.get('notes') or data.get('mocks'), 'course', '학습노트 또는 모의고사가 필요합니다')
    for kind in ('notes', 'mocks'):
        ids = set()
        for i, page in enumerate(array(data.get(kind, []), kind, 0), 1):
            where = f'{kind}[{i}]'
            note = kind == 'notes'
            require(page, 'id title ' + ('sections' if note else 'questions'), where,
                    'revision subject sources description ' + ('sets' if note else 'minutes passPercent'))
            slug(page['id'], where, ids)
            where = kind + '/' + page['id']
            fields(page, 'title subject description', where)
            integer(page.get('revision', 1), 1, 999999, where + '.revision')
            strings(page.get('sources', []), where + '.sources', 0)
            if not note:
                for k, hi in [('minutes', 1440), ('passPercent', 100)]:
                    if k in page:
                        integer(page[k], 1, hi, where + '.' + k)
                questions(page['questions'], where, refs)
                continue
            concepts, section_ids, sets = set(), set(), set()
            for sec in array(page['sections'], where + '.sections'):
                require(sec, 'id title summary concepts', where, 'weight')
                slug(sec['id'], where, section_ids)
                fields(sec, 'title summary weight', where)
                for c in array(sec['concepts'], where + '/' + sec['id']):
                    require(c, 'id title blocks', where, 'importance')
                    slug(c['id'], where, concepts)
                    fields(c, 'title', where)
                    integer(c.get('importance', 0), 0, 3, where + '.importance')
                    refs.add(page['id'] + '/' + c['id'])
                    for j, b in enumerate(array(c['blocks'], where + '/' + c['id']), 1):
                        validate_block(b, where + '/' + c['id'] + f'[{j}]')
            for group in array(page.get('sets', []), where + '.sets', 0):
                require(group, 'id title questions', where)
                slug(group['id'], where, sets)
                fields(group, 'title', where)
                questions(group['questions'], where + '/' + group['id'], concepts)
    return data


def unique_object(pairs):
    obj = {}
    for k, v in pairs:
        check(k not in obj, 'JSON', f'키 중복 {k}')
        obj[k] = v
    return obj


def read_course(source):
    def read(path):
        return json.loads(path.read_text(encoding='utf-8-sig'), object_pairs_hook=unique_object)
    data = read(source)
    check(isinstance(data, dict), source, '최상위 객체를 확인하세요')
    root = source.resolve().parent
    for kind in ('notes', 'mocks'):
        pages = array(data.get(kind, []), kind, 0)
        for i, value in enumerate(pages):
            if isinstance(value, str):
                ref = (root / value).resolve()
                check(not Path(value).is_absolute() and ref.is_relative_to(root) and ref.suffix == '.json', value, '과정 폴더의 상대 JSON 경로가 필요합니다')
                pages[i] = read(ref)
    return validate(data)


def asset(name):
    return (ASSETS / name).read_text(encoding='utf-8')


def template(name, **values):
    return TOKEN.sub(lambda m: values[m[1]], asset(name + '.html'))


def txt(s):
    return escape(s).replace('\n', '<br>')


def icon(name):
    return f'<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-{name}"/></svg>'


def render_block(b):
    if isinstance(b, str):
        return '<p>' + txt(b) + '</p>'
    k, v = next(iter(b.items()))
    if k == 'heading':
        return '<h4>' + txt(v) + '</h4>'
    if k == 'list':
        return '<ul class="concept-list">' + ''.join('<li>' + txt(item) + '</li>' for item in v) + '</ul>'
    if k in ('tip', 'caution'):
        label = '암기 팁' if k == 'tip' else '주의'
        return f'<div class="{k}"><strong class="{k}-label">{label}</strong>{txt(v)}</div>'
    if k == 'formula':
        expr = txt(v['expression']) if 'expression' in v else (
            f'<span class="frac"><span class="num">{txt(v["numerator"])}</span>'
            f'<span class="den">{txt(v["denominator"])}</span></span>')
        terms = '<p>' + txt(v['terms']) + '</p>' if 'terms' in v else ''
        return (f'<div class="formula"><div class="equation"><span class="eq-name">{txt(v["name"])}</span>'
                f'<span>=</span>{expr}</div>{terms}</div>')
    head = ''.join(f'<th scope="col">{txt(col)}</th>' for col in v['headers'])
    rows = ''.join(f'<tr><th scope="row">{txt(row[0])}</th>' + ''.join(f'<td>{txt(x)}</td>' for x in row[1:]) + '</tr>' for row in v['rows'])
    return (f'<div class="table-wrap"><table><caption>{txt(v["caption"])}</caption>'
            f'<thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>')


def zero_based(answer):
    return [a - 1 for a in answer] if isinstance(answer, list) else answer - 1


def render_question(q, i, group):
    ref = 'c-' + q['ref'] if 'ref' in q else ''
    options = ''.join(f'<button class="q-option">{SYMBOLS[j]} {txt(t)}</button>' for j, t in enumerate(q['choices']))
    return (f'<article class="q-card" id="q-{len(group)}-{group}-{q["id"]}" data-answer="{json.dumps(zero_based(q["answer"]))}" data-concept="{ref}">'
            f'<div class="q-meta"><span class="q-num">Q{i:02}</span></div>'
            f'<h3 class="q-text">{txt(q["prompt"])}</h3><div class="q-options">{options}</div>'
            f'<div class="explain">{txt(q["explanation"])}</div></article>')


def count(page):
    return len(page['questions']) if 'questions' in page else sum(len(g['questions']) for g in page.get('sets', []))


def note(page, cfg):
    sections, groups = page['sections'], page.get('sets', [])
    start = len(sections) + 1
    wrong = start + len(groups)
    cfg.update(names=['장 요약'] + [p['title'] for p in sections + groups] + ['오답 노트', '북마크'],
               lessons=list(range(1, start)), sets=list(range(start, wrong)))
    nav = ''
    for i, (symbol, name, dest) in enumerate([('book', '개념 학습', 0), ('pencil', '문제 풀이', start),
                                               ('retry', '오답 노트', wrong), ('mark', '북마크', wrong+1)]):
        if not groups and i in (1, 2):
            continue
        badge = '<small hidden></small>' if i >= 2 else ''
        nav += f'<a id="nav{i}" href="#tab{dest}">{icon(symbol)}{name}{badge}</a>'
    n, summaries, panels = 0, [], []
    for i, s in enumerate(sections, 1):
        j = (i-1) % 6
        glyph = icon(['book', 'papers', 'chart', 'clock', 'trend', 'pencil'][j])
        summaries.append(f'<a class="summary" href="#tab{i}"><h3><span class="tile color{j}">{glyph}</span>'
                         f'{txt(s["title"])}{icon("chev")}</h3><p>{txt(s["summary"])}</p></a>')
        extra = f'<span class="pct">{txt(s["weight"])}</span>' if 'weight' in s else ''
        panels.append(f'<section id="tab{i}" class="pane" hidden><div class="lesson-heading">'
                      f'<div class="eyebrow">{txt(page["title"])} <span>/</span> 제{i}절</div><h2>{txt(s["title"])}</h2>{extra}</div>')
        for c in s['concepts']:
            n += 1
            stars = '★' * c.get('importance', 0)
            panels.append(f'<article class="card" id="c-{c["id"]}"><h3><span class="no">{n:02}</span>'
                          f'<span class="ct">{txt(c["title"])}</span><span class="stars">{stars}</span></h3>')
            panels.extend(render_block(b) for b in c['blocks'])
            panels.append('</article>')
        panels.append('</section>')
    sets = []
    for i, group in enumerate(groups, start):
        sets.append(f'<section id="tab{i}" class="pane" hidden><div class="practice"></div>')
        sets.extend(render_question(q, j, group['id']) for j, q in enumerate(group['questions'], 1))
        sets.append('</section>')
    sources = ''
    if page.get('sources'):
        sources = '<div class="resources"><h2>출처</h2>' + ''.join(f'<p>{txt(t)}</p>' for t in page['sources']) + '</div>'
    body = template('note', SUBJECT=txt(page.get('subject', cfg['course'])), NAME=txt(page['title']),
                    COUNTS=f'{len(sections)}개 절 · 핵심 개념 {n}개' + (f' · 연습문제 {count(page)}개' if groups else ''),
                    ARROW=icon('right'), ART=asset('workbook.svg'), SEARCH=icon('search'), UP=icon('up'),
                    SOURCES=sources, SUMMARY='\n'.join(summaries), SECTIONS='\n'.join(panels), SETS='\n'.join(sets),
                    WRONG=str(wrong), SAVED=str(wrong+1))
    return body, nav


def mock(page, cfg):
    cfg.update(minutes=page.get('minutes'), passPercent=page.get('passPercent'), questions=[], sources=page.get('sources', []))
    for q in page['questions']:
        row = dict(q, answer=zero_based(q['answer']))
        if 'ref' in q:
            note_id, concept = q['ref'].split('/')
            row['link'] = f'./note-{note_id}.html#c-{concept}'
        cfg['questions'].append(row)
    rules = [f'총 {count(page)}문항', f'{page["minutes"]}분' if 'minutes' in page else '시간 제한 없음', '문항별 동일 배점']
    if 'passPercent' in page:
        rules.append(f'목표 {page["passPercent"]}%')
    nav = f'<a href="./index.html">{icon("grid")}전체 목차</a><a href="#content" aria-current="page">{icon("pencil")}모의고사</a>'
    return template('mock', SUBJECT=txt(page.get('subject', cfg['course'])), NAME=txt(page['title']),
                    RULES=' · '.join(rules), UP=icon('up')), nav


def config(course, page=None, kind='index'):
    ns = 'exam-kit.v1.' + course['id']
    storage = ns + '.index' if not page else f'{ns}.{kind}.{page["id"]}.r{page.get("revision", 1)}'
    return dict(key=storage, namespace=ns, course=course['title'], title=(page or course)['title'])


def index(course, cfg):
    cfg['items'] = []
    nav, first, sections = '', '', {}
    for kind, heading, symbol in [('note', '학습노트', 'book'), ('mock', '모의고사', 'pencil')]:
        pages = course.get(kind+'s', [])
        sections[kind] = ''
        if not pages:
            continue
        nav += f'<a href="#{kind}s">{icon(symbol)}{heading}</a>'
        cards = []
        for page in pages:
            slug_id = kind + '-' + page['id']
            path = './' + slug_id + '.html'
            first = first or path
            n = len(page.get('sections', []))
            size = count(page)
            cfg['items'].append(dict(id=slug_id, kind=kind, sections=n, count=size, key=config(course, page, kind)['key']))
            desc = f'<p>{txt(page["description"])}</p>' if 'description' in page else ''
            subject = f'<span class="tag">{txt(page["subject"])}</span>' if page.get('subject') else ''
            cards.append(f'<a class="summary" href="{path}" id="{slug_id}">'
                         f'{subject}<h3>{txt(page["title"])}{icon("chev")}</h3>{desc}'
                         f'<p class="meta">{size}문항</p><progress aria-label="{escape(page["title"])} 진도" value="0" max="{size+n}"></progress></a>')
        sections[kind] = f'<section id="{kind}s"><h2>{heading}</h2><div class="summary-grid">' + '\n'.join(cards) + '</div></section>'
    counts = [f'{label} {len(course[k])}개' for k, label in [('notes','학습노트'),('mocks','모의고사')] if course.get(k)]
    return template('index', NOTES=sections['note'], MOCKS=sections['mock'], FIRST=first, COUNTS=' · '.join(counts),
                    INTRO=txt(course.get('intro', '')), COURSE=txt(course['title']), UP=icon('up'), ARROW=icon('right'), ART=asset('workbook.svg')), nav


def styles(theme):
    return asset('theme.css') + ('\n' + asset('aws.css') if theme == 'aws' else '')


def render(course, page, kind):
    cfg = config(course, page, kind)
    body, nav = dict(index=index, note=note, mock=mock)[kind](page or course, cfg)
    js_data = json.dumps(cfg, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')
    menu = ('<button id="menu" class="icon" aria-label="학습 목차 열기" aria-haspopup="dialog">' + icon('menu') + '</button>') if kind == 'note' else ''
    title = ((page['title'] + ' | ') if page else '') + course['title']
    return template('layout', TITLE=escape(title), NS=cfg['namespace'], CSS=styles(course.get('theme')), ICONS=asset('icons.svg'),
                    COURSE=escape(course['title']), MENU=menu, NAV=nav, BODY=body, CLOSE=icon('x'), CONFIG=js_data,
                    COMMON_JS=asset('common.js') + '\n' + asset('selection.js'), PAGE_JS=asset(kind+'.js')).replace('<!DOCTYPE html>', '<!DOCTYPE html>\n'+MARKER, 1)


def build(source, out):
    course = read_course(source)
    files = {'index.html': render(course, None, 'index')}
    for kind in ('note', 'mock'):
        for page in course.get(kind+'s', []):
            files[f'{kind}-{page["id"]}.html'] = render(course, page, kind)
    check(not out.is_symlink(), out, '출력 폴더가 심볼릭 링크입니다')
    out.mkdir(parents=True, exist_ok=True)
    for existing in out.iterdir():
        check(existing.name in files and existing.is_file() and not existing.is_symlink(), existing, '새 빈 출력 폴더를 지정하세요')
        with existing.open(encoding='utf-8') as f:
            check(MARKER in f.read(100), existing, '사용자가 만든 파일을 덮어쓸 수 없습니다')
    for name, html in files.items():
        (out/name).write_text(html, encoding='utf-8', newline='\n')
    return files


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('course', type=Path)
    parser.add_argument('--out', type=Path, default=Path('dist'))
    args = parser.parse_args()
    try:
        result = build(args.course, args.out)
    except (OSError, ValueError) as e:
        parser.error(str(e))
    print(f'{args.out} ({len(result)} HTML)')
    print('\n'.join(result))

"""Use the shared exam kit with the original AIP documents as immutable inputs."""
from html import escape, unescape
from pathlib import Path
from urllib.parse import quote
import json
import re
import runpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
KIT = runpy.run_path(str(ROOT.parent / '.agents/skills/exam-study-kit/scripts/build.py'))
ASSET, ICON = KIT['asset'], KIT['icon']
NS = 'exam-kit.v1.cert-aip-c01'
PAGES = {
    'foundation': ('AIP-C01_기초학습노트.html', '기초 학습노트', 'AWS 서비스의 큰 그림', 50, 7),
    'full': ('AIP-C01_전체학습노트_2026-11-09.html', '전체 학습노트', '5개 도메인과 20개 실무 과제', 120, 7),
    'quick': ('aip-c01-study/study-notes.html', '도메인별 핵심 요약', '5개 도메인과 서비스 선택표', 0, 6),
    'first': ('aip-c01-study/mock-exam-1.html', '모의고사 1', '도메인별 기본 문제', 40, 0),
    'second': ('aip-c01-study/mock-exam-2.html', '모의고사 2', '시나리오 중심 심화 문제', 40, 0),
    'bank': ('aws-genai-dev-pro-quiz-148.html', '한영 모의고사', '한국어·English, 단일·복수 정답', 148, 0),
}
CHAPTERS = {
    'foundation': ['map','aws','models','compute','data','agents','ops','reference','basic','advanced'],
    'full': ['tab'+str(i) for i in range(9)],
    'quick': ['d1','d2','d3','d4','d5','services'],
}
TITLES = {
    'foundation': ['전체 구조','AWS 기초','모델과 Bedrock','실행 환경','데이터와 RAG','통합과 에이전트','보안과 운영·평가','서비스·용어 사전','기초문항','심화문항'],
    'full': ['공식 목차','모델 통합·데이터','구현 및 통합','안전·보안·거버넌스','운영 효율과 비용','테스트와 검증','AWS 선택표','개념문제','심화문제'],
    'quick': ['모델과 데이터','구현 및 통합','AI 안전과 보안','운영 최적화','검증과 문제 해결','핵심 서비스와 체크리스트'],
}


def asset(name):
    return (HERE / name).read_text(encoding='utf8')


def match(pattern, text):
    found = re.search(pattern, text, re.S)
    if not found:
        raise ValueError('Unexpected source markup: ' + pattern)
    return found[1]


def questions(page, source):
    if page == 'quick':
        return []
    if page in CHAPTERS:
        raw = re.split(r'const QUESTIONS\s*=\s*', source, 1)[1]
        return json.JSONDecoder().raw_decode(raw)[0]
    if page == 'bank':
        return json.loads(match(r'<script [^>]*id="quiz-data"[^>]*>(.*?)</script>', source))
    rows = []
    for ans, label, text, choices, why in re.findall(
            r'<div class="q" data-answer="(\w)"[^>]*>\s*<div class="q-num">(.*?)</div>\s*'
            r'<div class="q-text">(.*?)</div>(.*?)<div class="explain">(.*?)</div>', source, re.S):
        opts = re.findall(r'<input [^>]*value="([A-D])"[^>]*>\s*([A-D])\.\s*(.*?)</label>', choices, re.S)
        if [a+b for a,b,_ in opts] != ['AA','BB','CC','DD']:
            raise ValueError(label)
        rows.append(dict(num=len(rows)+1, topic=label.split('·')[-1].strip(),
                         ko=dict(question=unescape(text), choices=[dict(label=a,text=unescape(t)) for a,_,t in opts],
                                 answers=[ans], explanation=unescape(why))))
    return rows


def lessons(page, source):
    if page == 'quick':
        parts = re.findall(r'<section id="([^"]+)">(.*?)</section>', source, re.S)
        if [name for name,_ in parts] != CHAPTERS[page]:
            raise ValueError('Check summary sections')
        bodies = [body for _,body in parts]
        bodies[-1] += match(r'</section>\s*(<div class="card"[^>]*>.*?</div>\s*<p .*?</p>)', source)
    else:
        main = match(r'<main[^>]*>(.*?)</main>', source)
        parts = re.split(r'<section class="panel[^"]*" id="([^"]+)"[^>]*>', main)[1:]
        bodies = []
        for name, part in zip(parts[::2],parts[1::2]):
            if name.removeprefix('panel-') != CHAPTERS[page][len(bodies)]:
                raise ValueError('Check panel order: ' + name)
            body = part.rsplit('</section>',1)[0]
            if len(bodies) >= len(CHAPTERS[page])-2:
                # Preserve the set description. Its questions come from the source JSON.
                end = '<div class="stats">' if page == 'foundation' else '<div class="progress">'
                if page == 'foundation':
                    body = body.split(end)[0]
                else:
                    body = (match(r'<div class="quiz-head"><div>(.*?)</div>',body)
                            + match(r'(<div class="quiz-note">.*?</div>)',body))
            bodies.append(body)
    if len(bodies) != len(CHAPTERS[page]):
        raise ValueError('Missing chapters')
    html = []
    for name, body in zip(CHAPTERS[page], bodies):
        body = body.replace('class="hero"', 'class="unit-title"')
        body = body.replace('퀴즈 결과는 페이지를 새로고침하면 초기화되며 다크모드만 저장됩니다.',
                            '문제 풀이와 학습 진도는 이 브라우저에 저장됩니다.')
        body = body.replace('<aside ', '<div ').replace('</aside>', '</div>')
        if page == 'quick':
            body = body.replace('<table>', '<div class="table-wrap"><table>').replace('</table>', '</table></div>')
            body = body.replace('style="color:var(--aws-orange);', 'style="color:var(--accent);')
        html.append(f'<section class="unit" id="{name}" hidden>{body}</section>')
    if page != 'quick':
        intro = match(r'<header.*?(<p[^>]*>.*?</p>)',source)
        html[0] = html[0].replace('hidden>', 'hidden><div class="note-intro">'+intro+'</div>', 1)
    tail = match(r'<footer[^>]*>(.*?)</footer>', source) if page == 'foundation' else ''
    return ('<div class="layout bounds"><aside id="side" aria-label="학습 목차"></aside>'
            '<main id="content"><div id="mobileProgress" class="mobile"></div>'
            '<div class="reading-head"><div><div class="eyebrow">AIP-C01</div>'
            f'<h1>{PAGES[page][1]}</h1></div>'
            '<button class="outline" id="find">'+ICON("search")+'검색</button></div>'
            + ''.join(html) + '<section id="collection" hidden></section><div class="footnote">'+tail+'</div></main></div>')


def render(page, source, items):
    home = page == 'home'
    note = page in CHAPTERS
    prefix = '../' if not home and '/' in PAGES[page][0] else './'
    cfg = dict(key=NS+'.'+page, namespace=NS, page=page, prefix=prefix,
               catalog={name:dict(path=quote(path), title=title, intro=intro, count=count, lessons=n)
                        for name,(path,title,intro,count,n) in PAGES.items()})
    menu = ''
    nav = [('grid','전체 목차',''),('book','학습노트','#notes'),('pencil','모의고사','#mocks')]
    if home:
        cfg['extras'] = [dict(path=quote(row['path']),title=row['title'],kind=row['kind']) for row in items
                         if row['path'] not in {v[0] for v in PAGES.values()}]
        title = 'AIP-C01 학습실'
        body = asset('home.html').replace('{{ART}}',asset('cloud.svg'))
        scripts = ['home.js']
    else:
        title = match(r'<title>(.*?)</title>',source)
        cfg['raw'] = questions(page, source)
        if len(cfg['raw']) != PAGES[page][3]:
            raise ValueError('Unexpected question count: '+page)
        if note:
            cfg.update(units=CHAPTERS[page], labels=TITLES[page])
            menu = '<button id="menu" class="icon" aria-haspopup="dialog" aria-label="학습 목차 열기">'+ICON('menu')+'</button>'
            nav = [('book','개념 학습','#'+CHAPTERS[page][0])]
            if cfg['raw']:
                nav += [('pencil','문제 풀이','#'+CHAPTERS[page][-2]),('retry','오답 노트','#wrong')]
            nav += [('mark','북마크','#saved')]
            body = lessons(page, source)
            scripts = ['questions.js','notes.js']
        else:
            body = '<main id="content" class="bounds assessment"></main>'
            scripts = ['questions.js','exam.js']
    links = ''.join('<a href="'+('' if note else prefix+'index.html')+dest+'">'+ICON(k)+label+'</a>'
                    for k,label,dest in nav)
    data = json.dumps(cfg,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
    body += '<footer class="bounds"><a href="'+prefix+'index.html">'+ICON('grid')+'AIP-C01 학습실</a><button id="backup">기록 백업·복원</button><a href="#content">맨 위로 '+ICON('up')+'</a></footer>'
    result = KIT['template']('layout',TITLE=title,NS=NS,COURSE='AIP-C01 학습실',ICONS=ASSET('icons.svg'),
        CSS=KIT['styles']('aws')+'\n'+asset('aip.css'),MENU=menu,NAV=links,BODY=body,CLOSE=ICON('x'),CONFIG=data,
        COMMON_JS=ASSET('common.js')+'\n'+ASSET('selection.js')+'\n'+asset('records.js'),
        PAGE_JS='\n'.join(asset(f) for f in scripts))
    return (result.replace('class="brand" href="./index.html"',f'class="brand" href="{prefix}index.html"')
            .replace('<body>',f'<body class="aip page-{page}">').replace('<!DOCTYPE html>','<!DOCTYPE html>\n<!-- exam-study-kit v1 · AIP-C01 -->'))


def publish(output, items):
    for page, (path,*_) in PAGES.items():
        source = (ROOT / path).read_text(encoding='utf-8-sig')
        (output / path).write_text(render(page, source, items), encoding='utf-8', newline='\n')
    return render('home', '', items)

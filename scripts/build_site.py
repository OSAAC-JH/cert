"""Publish the exam folders under /cert/ and check their local links."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import unquote, urljoin, urlsplit

from new_exam import BASE, course_id

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"
STATIC = ("zqzx", "fund", "adsp")
KIT = ROOT / ".agents/skills/exam-study-kit"
ASSETS = {
    ".html", ".htm", ".js", ".css", ".json", ".xml", ".jpg", ".jpeg", ".png",
    ".gif", ".svg", ".webp", ".ico", ".woff", ".woff2", ".mp3", ".mp4",
}
SKIP = {"scripts", "tests", "node_modules", "docs", "backup", "백업자료", "_site",
        "package.json", "package-lock.json"}
# The original PDFs are offline references. Keep the embedded figures and captions.
PDF_BUTTON = re.compile(
    r'<a href="\.\./해커스2026/[^"]+\.pdf#page=\d+" target="_blank">PDF에서 보기 ↗</a>'
)


def copy_static(exam):
    source = ROOT / exam
    for path in source.rglob("*"):
        rel = path.relative_to(source)
        if any(part.startswith(".") or part in SKIP for part in rel.parts):
            continue
        if path.suffix.lower() not in ASSETS or not path.is_file():
            continue
        dest = SITE / exam / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if exam == "fund" and rel.parent == Path("해커스") and path.suffix == ".html":
            text = PDF_BUTTON.sub("", path.read_text(encoding="utf-8"))
            dest.write_text(text, encoding="utf-8", newline="\n")
        else:
            shutil.copyfile(path, dest)


class Links(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.url = BASE + page.relative_to(SITE).as_posix()
        self.count = 0

    def handle_starttag(self, tag, attrs):
        for attr, value in attrs:
            if attr not in {"href", "src", "poster"} or not value or value.startswith(("#", "data:")):
                continue
            link = urlsplit(urljoin(self.url, value))
            if link.hostname != urlsplit(BASE).hostname:
                continue
            prefix = urlsplit(BASE).path
            path = unquote(link.path)
            if not path.startswith(prefix):
                raise ValueError(f"{self.url} links outside {prefix}: {value}")
            target = SITE / path[len(prefix):]
            if target.is_dir():
                target = target / "index.html"
            if not target.is_file():
                raise FileNotFoundError(f"{self.url} -> {value}")
            self.count += 1


def build_courses(root, site):
    """Render registered courses, without copying JSON or the skill to Pages."""
    exams = []
    readme = (root / "README.md").read_text(encoding="utf-8")
    for source in sorted(root.glob("*/course/course.json")):
        folder = source.parents[1]
        if folder.name.startswith((".", "_")):
            continue
        code = folder.name
        if code in (*STATIC, "aip-c01") or (folder / "index.html").exists():
            raise ValueError(f"{code} already has an HTML site. Keep its existing build method.")
        if any(p.is_symlink() for p in (folder, source.parent, source)):
            raise ValueError(f"Use a regular course folder: {source}")
        expected = course_id(code)
        data = json.loads(source.read_text(encoding="utf-8-sig"))
        if not isinstance(data, dict) or data.get("id") != expected:
            raise ValueError(f"{source} requires id {expected!r}")
        if f"]({BASE}{code}/)" not in readme:
            raise ValueError(f"Add the {code} link to README.md before publishing.")
        subprocess.run([sys.executable, KIT / "scripts/build.py", source,
                        "--out", site / code], check=True)
        exams.append(code)
    return exams


def main():
    if SITE.exists():
        shutil.rmtree(SITE)
    for exam in STATIC:
        copy_static(exam)
    # AIP-C01 builds its catalog from its own HTML titles.
    subprocess.run([sys.executable, ROOT / "aip-c01/scripts/build_site.py",
                    "--output", SITE / "aip-c01"], check=True)
    courses = build_courses(ROOT, SITE)
    # The README is the only cross-exam directory.
    (SITE / "index.html").write_text(
        '<!doctype html><html lang="ko"><meta charset="utf-8">'
        '<title>자격증 학습 자료</title>'
        '<meta http-equiv="refresh" content="0;url=https://github.com/OSAAC-JH/cert#readme">'
        '<a href="https://github.com/OSAAC-JH/cert#readme">시험별 바로가기</a></html>\n',
        encoding="utf-8",
    )
    for exam in (*STATIC, "aip-c01", *courses):
        folder = SITE / exam
        if not (folder / "index.html").is_file():
            raise FileNotFoundError(f"Missing {exam}/index.html")
        pages = list(folder.rglob("*.html"))
        total = 0
        for page in pages:
            parser = Links(page)
            parser.feed(page.read_text(encoding="utf-8-sig"))
            parser.close()
            total += parser.count
        print(f"{exam}: {len(pages)} pages, {total} local links checked")


if __name__ == "__main__":
    main()

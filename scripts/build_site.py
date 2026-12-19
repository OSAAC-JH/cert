"""Publish the exam folders under /cert/ and check their local links."""
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"
BASE = "https://osaac-jh.github.io/cert/"
STATIC = ("zqzx", "fund", "adsp")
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


def main():
    if SITE.exists():
        shutil.rmtree(SITE)
    for exam in STATIC:
        copy_static(exam)
    # AIP-C01 builds its catalog from its own HTML titles.
    subprocess.run([sys.executable, ROOT / "aip-c01/scripts/build_site.py",
                    "--output", SITE / "aip-c01"], check=True)
    # The README is the only cross-exam directory.
    (SITE / "index.html").write_text(
        '<!doctype html><html lang="ko"><meta charset="utf-8">'
        '<title>자격증 학습 자료</title>'
        '<meta http-equiv="refresh" content="0;url=https://github.com/OSAAC-JH/cert#readme">'
        '<a href="https://github.com/OSAAC-JH/cert#readme">시험별 바로가기</a></html>\n',
        encoding="utf-8",
    )
    for exam in (*STATIC, "aip-c01"):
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

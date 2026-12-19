"""Create a course folder and its entry in the cert README."""
import argparse
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://osaac-jh.github.io/cert/"
END = "<!-- end-exams -->"


def course_id(code):
    # The skill accepts 63 characters, including the cert- prefix.
    if (not re.fullmatch(r"[a-z][a-z0-9-]{0,57}", code)
            or Path(code).is_reserved() or code in {"scripts", "tests", "assets", "docs"}):
        raise ValueError(f"사용할 수 없는 시험 코드입니다. {code!r}")
    return f"cert-{code}"


def create_exam(root, code, title):
    identifier = course_id(code)
    title = title.strip()
    if not title or len(title.splitlines()) != 1:
        raise ValueError("시험명을 한 줄로 입력하세요.")
    folder = root / code
    if any(p.name.casefold() == code for p in root.iterdir()):
        raise FileExistsError(f"{code} 폴더가 이미 있습니다. 해당 시험의 자료를 편집하세요.")
    readme = root / "README.md"
    text = readme.read_text(encoding="utf-8")
    url = BASE + code + "/"
    if text.count(END) != 1 or f"]({url})" in text:
        raise ValueError("README의 시험 목록 또는 중복 링크를 확인하세요.")
    label = re.sub(r"([\\|\[\]<>*_\x60])", r"\\\1", title)
    row = f"| [{label}]({url}) | [{code}](./{code}/) |"
    data = {"id": identifier, "title": title, "notes": [], "mocks": []}
    with TemporaryDirectory(dir=root, prefix=".new-exam-") as stage:
        draft = Path(stage) / code
        for kind in ("notes", "mocks"):
            (draft / "course" / kind).mkdir(parents=True)
        (draft / "course/course.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
        )
        updated = Path(stage) / "README.md"
        updated.write_text(text.replace(END, row + "\n" + END), encoding="utf-8", newline="\n")
        draft.rename(folder)
        updated.replace(readme)
    return folder / "course/course.json"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("code", help="시험 코드 (예: sqld)")
    parser.add_argument("title", help="시험명")
    args = parser.parse_args()
    try:
        created = create_exam(ROOT, args.code, args.title)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(f"{created.relative_to(ROOT)} 및 README 링크 추가 완료")
    print("노트나 모의고사를 하나 이상 작성한 뒤 python scripts/build_site.py 를 실행하세요.")

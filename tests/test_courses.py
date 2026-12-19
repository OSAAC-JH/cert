"""Exercise the real CLI and Pages build in a small, disposable cert checkout."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
KIT = Path(".agents/skills/exam-study-kit")


class Courses(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.site = self.root / "_site"
        self.readme = self.root / "README.md"
        shutil.copyfile(ROOT / "README.md", self.readme)
        for path in ("scripts", "aip-c01/scripts", KIT):
            shutil.copytree(ROOT / path, self.root / path,
                            ignore=shutil.ignore_patterns("dist", "__pycache__", "node_modules"))
        for code in ("fund", "adsp", "zqzx"):
            (self.root / code).mkdir()
            (self.root / code / "index.html").write_text(code, encoding="utf-8")
        (self.root / "aip-c01/note.html").write_text("<title>AWS</title>", encoding="utf-8")

    def cli(self, script, *args, success=True):
        result = subprocess.run([sys.executable, f"scripts/{script}.py", *args],
                                cwd=self.root, capture_output=True, encoding="utf-8",
                                errors="replace")
        self.assertEqual(result.returncode == 0, success, result.stdout + result.stderr)

    def add(self, code):
        self.cli("new_exam", code, f"학습 {code}")
        course = self.root / code / "course"
        source = course / "course.json"
        data = json.loads(source.read_bytes())
        self.assertEqual(data["id"], "cert-" + code)
        self.assertEqual(data["title"], f"학습 {code}")
        examples = self.root / KIT / "examples"
        for kind in ("notes", "mocks"):
            for file in sorted((examples / kind).glob("*.json")):
                data[kind].append(f"{kind}/{file.name}")
                shutil.copyfile(file, course / kind / file.name)
        source.write_text(json.dumps(data), encoding="utf-8")
        return source

    def test_two_courses_with_identical_lesson_names(self):
        for code in ("abc", "xyz-1"):
            self.add(code)
            self.assertIn(f"/cert/{code}/)", self.readme.read_text(encoding="utf-8"))
        self.cli("build_site")
        for code in ("abc", "xyz-1"):
            files = {p.name for p in (self.site / code).iterdir()}
            self.assertEqual(files, {"index.html", "note-summary.html", "note-rates.html", "mock-first.html"})
            html = (self.site / code / "mock-first.html").read_text(encoding="utf-8")
            self.assertIn(f"exam-kit.v1.cert-{code}.mock.first.", html)
            self.assertIn("./note-summary.html#c-", html)
        self.assertEqual((self.site / "adsp/index.html").read_text(), "adsp")
        self.assertFalse((self.site / ".agents").exists())
        self.assertFalse((self.site / "examples").exists())
        self.assertEqual(list(self.site.rglob("*.json")), [])

    def test_existing_folder_and_invalid_codes_leave_sources_intact(self):
        source = self.add("abc")
        before = self.readme.read_bytes(), source.read_bytes()
        for code in ("abc", "adsp", "aip-c01", "scripts", "../other", "Bad", "x/y"):
            with self.subTest(code=code):
                self.cli("new_exam", code, "시험", success=False)
                self.assertEqual(before, (self.readme.read_bytes(), source.read_bytes()))

    def test_draft_and_shared_storage_id_cannot_publish(self):
        self.cli("new_exam", "abc", "미작성")
        self.cli("build_site", success=False)
        source = self.root / "abc/course/course.json"
        data = json.loads(self.add("xyz").read_bytes())
        data["notes"] = [{"id":"demo", "title":"test", "sections":[
            {"id":"one", "title":"title", "summary":"text",
             "concepts":[{"id":"c", "title":"test", "blocks":["hello"]}]}]}]
        data["mocks"] = []
        source.write_text(json.dumps(data), encoding="utf-8")
        self.cli("build_site", success=False)
        data["id"] = "cert-abc"
        source.write_text(json.dumps(data), encoding="utf-8")
        self.cli("build_site")
        self.assertTrue((self.site / "abc/note-demo.html").is_file())


if __name__ == "__main__":
    unittest.main()

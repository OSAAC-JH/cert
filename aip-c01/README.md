# AIP-C01 학습실

AWS Generative AI Developer – Professional 모의고사와 학습노트를 모은 개인 학습 사이트입니다.

- 학습실: https://osaac-jh.github.io/cert/aip-c01/
- 모의고사 제작 기준: [모의고사 ReadMe.md](./모의고사%20ReadMe.md)

## 학습과 기록 관리

학습노트 3종의 읽기 진도와 연습문제 170문항, 모의고사 3종 228문항을 첫 화면에서 확인할 수 있습니다. 모의고사 진도는 학습과 실전 중 어느 한쪽에서 답을 완성한 문항을 한 번씩 셉니다.

- 노트에서 개념과 문제를 검색하고 북마크하거나 오답만 다시 풀 수 있습니다. 재풀이 후에도 첫 점수가 유지됩니다.
- 모의고사에서 **학습 모드**는 문항별로 채점합니다. **실전 모드**는 답안과 검토 표시를 별도로 저장하고 최종 제출 후 해설을 엽니다. 시간 제한 없이 각 문항에 동일한 배점을 적용합니다. 점수는 학습용 정답률입니다.
- 한영 148문항은 언어를 바꿔도 같은 문항에 답안이 연결됩니다. 오답 필터에서는 원본 파일명과 문제 번호를 복사할 수 있습니다.
- 기존 기초 노트의 `aip-c01-foundation-v1`, 한영 모의고사의 `aws-aip-c01-mock-148-v1`, 전체 노트의 `aip-c01-study-theme`을 계속 읽습니다. 추가 기록은 `exam-kit.v1.cert-aip-c01.*`에 분리합니다. 이전에 저장 기능이 없던 문제는 개편 후부터 기록합니다.
- 같은 브라우저 프로필에서 같은 사이트 주소를 사용하세요. 페이지 아래 **기록 백업·복원**에서 JSON 파일을 내려받아 다른 기기에도 옮길 수 있습니다. 기존 기록이 발견되면 첫 사본을 브라우저 안에 따로 저장합니다. 사이트 데이터를 지우면 이 사본도 지워지므로 백업 파일은 개인 공간에 보관하세요.

## 원자료와 배포본

기존 6개 HTML 파일은 학습 내용과 문제의 원본입니다. [전용 빌더](./scripts/study.py)가 [exam-study-kit](../.agents/skills/exam-study-kit/SKILL.md)의 레이아웃·아이콘·AWS 테마·채점 함수를 사용해 같은 경로에 배포할 독립형 HTML을 생성합니다. 학습실 목차는 [home.html](./scripts/home.html)과 [home.js](./scripts/home.js)에서 관리합니다. 소스 폴더의 `index.html`은 초기 미리보기입니다.

기존 자료를 갱신할 때는 문항 ID와 선지 순서, 저장 키를 유지하세요. 문항·표 수가 달라지면 원문을 확인한 뒤 빌더와 [대조 테스트](./tests/inventory.py)의 기대값도 검토하세요.

## 새 자료 추가 및 자동 배포

1. HTML 파일과 필요한 이미지·CSS·JS 등을 `aip-c01/` 아래에 추가하고 `main` 브랜치에 커밋합니다.
2. GitHub Actions의 `Deploy certification sites`가 이 폴더 안에서 HTML을 찾아 목록 페이지를 다시 생성합니다.
3. 생성한 목록과 자료를 GitHub Pages에 배포합니다. HTML을 추가·수정·삭제할 때마다 배포가 실행됩니다.

추가 HTML은 목록에 자동으로 연결됩니다. 새 자료에도 공통 화면과 진도 집계를 적용하려면 `scripts/study.py`에 자료 구조와 문항 수를 등록하고 검증을 추가하세요.

- 파일의 `<title>`이 목록 제목이 됩니다.
- 제목·경로에 `모의고사`, `mock-exam`, `quiz`, `practice exam`이 있으면 모의고사로 분류하고, 나머지는 학습노트로 분류합니다.
- 필요하면 HTML의 head에 `<meta name="study-kind" content="exam">` 또는 `content="notes"`를 넣어 분류를 지정합니다.
- `index.html`, 숨김 폴더, `scripts`, `tests`, `backup`, `백업자료`, `_site` 등은 목록에서 제외합니다.
- 문서 내부 링크는 상대 경로로 작성합니다. 이름이 바뀌면 그 파일을 가리키는 링크도 갱신하세요.
- 이 저장소에 커밋한 공개 웹 자료가 배포 대상입니다. 백업·개인 자료는 업로드하지 마세요.

## 로컬 미리보기

`cert` 최상위 폴더에서 다음 명령을 실행합니다. 전체 배포 절차는 [공통 안내](../README.md)를 따릅니다.

```bash
python scripts/build_site.py
python aip-c01/tests/inventory.py
python -m http.server 8000 --bind 127.0.0.1 --directory _site/aip-c01
```

브라우저에서 `http://127.0.0.1:8000/`을 엽니다. 외부 Python 패키지는 필요하지 않습니다.

Node.js와 Playwright Chromium이 설치된 환경에서는 아래 검사도 실행할 수 있습니다. 매번 별도의 브라우저 프로필로 테스트합니다.

```bash
node aip-c01/tests/preview.cjs
node aip-c01/tests/flows.cjs
node aip-c01/tests/grading.cjs
```

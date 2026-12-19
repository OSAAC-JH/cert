# AIP-C01 학습실

AWS Generative AI Developer – Professional 모의고사와 학습노트를 모은 개인 학습 사이트입니다.

- 학습실: https://osaac-jh.github.io/cert-aip-c01/
- 모의고사 제작 기준: [모의고사 ReadMe.md](./모의고사%20ReadMe.md)

## 새 자료 추가 및 자동 배포

1. HTML 파일과 필요한 이미지·CSS·JS 등을 이 저장소에 올리고 `main` 브랜치에 커밋합니다.
2. GitHub Actions의 `Deploy study site to GitHub Pages`가 HTML을 찾아 목록 페이지를 다시 생성합니다.
3. 생성한 목록과 자료를 GitHub Pages에 배포합니다. HTML을 추가·수정·삭제할 때마다 배포가 실행됩니다.

목록은 배포 과정에서 자동 생성되므로 `index.html`에 링크를 직접 추가할 필요가 없습니다. 소스의 `index.html`은 첫 배포 시점의 미리보기이며, 실제 배포본은 매번 최신 파일 목록으로 재생성됩니다. 목록 디자인을 바꾸려면 `scripts/index.template.html`을 수정하세요.

- 파일의 `<title>`이 목록 제목이 됩니다.
- 제목·경로에 `모의고사`, `mock-exam`, `quiz`, `practice exam`이 있으면 모의고사로 분류하고, 나머지는 학습노트로 분류합니다.
- 필요하면 HTML의 head에 `<meta name="study-kind" content="exam">` 또는 `content="notes"`를 넣어 분류를 지정합니다.
- `index.html`, 숨김 폴더, `scripts`, `tests`, `backup`, `백업자료`, `_site` 등은 목록에서 제외합니다.
- 문서 내부 링크는 상대 경로로 작성합니다. 이름이 바뀌면 그 파일을 가리키는 링크도 갱신하세요.
- 이 저장소에 커밋한 공개 웹 자료가 배포 대상입니다. 백업·개인 자료는 업로드하지 마세요.

## 로컬 미리보기

```bash
python scripts/build_site.py
python -m http.server 8000 --directory _site
```

브라우저에서 `http://localhost:8000/`을 엽니다. 외부 Python 패키지는 필요하지 않습니다.

## 최초 Pages 설정

저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다. 설정 후 워크플로가 성공하면 위 학습실 주소에서 열 수 있습니다. 실패 시 Actions의 실행 로그를 확인하세요.

풀이 기록은 사용한 브라우저의 localStorage에 저장됩니다. 로컬 파일에서 풀던 기록은 GitHub Pages 주소로 자동 이전되지 않습니다.

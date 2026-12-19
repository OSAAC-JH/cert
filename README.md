# 자격증 학습 자료

시험 이름을 누르면 해당 학습실에서 노트와 모의고사를 열 수 있습니다.

| 시험 | 저장소 폴더 |
| --- | --- |
| [증권투자권유자문인력](https://osaac-jh.github.io/cert/zqzx/) | [zqzx](./zqzx/) |
| [펀드투자권유자문인력](https://osaac-jh.github.io/cert/fund/) | [fund](./fund/) |
| [데이터분석 준전문가(ADsP)](https://osaac-jh.github.io/cert/adsp/) | [adsp](./adsp/) |
| [AWS Certified Generative AI Developer – Professional (AIP-C01)](https://osaac-jh.github.io/cert/aip-c01/) | [aip-c01](./aip-c01/) |
<!-- end-exams -->

풀이와 진도 기록은 사용하는 기기의 브라우저에 저장됩니다. 기존 학습실에서 이어 풀 때는 같은 브라우저와 프로필을 사용하세요.

## 새 시험 추가

Codex에서 이 저장소를 열고 [`$exam-study-kit`](./.agents/skills/exam-study-kit/SKILL.md)을 호출하세요. 예를 들어 다음과 같이 요청할 수 있습니다.

> $exam-study-kit으로 SQLD를 sqld 폴더에 추가해 줘. 첨부 자료로 첫 장의 학습노트와 확인문제를 만들고, 우선 로컬에서 검증해 줘.

직접 시작할 때는 저장소 최상위에서 다음 명령을 실행합니다. 아래 시험은 사용 예시입니다.

```sh
python scripts/new_exam.py sqld "SQL 개발자(SQLD)"
```

이 명령은 시험 폴더와 위 표의 링크를 추가합니다. [과정 JSON 형식](./.agents/skills/exam-study-kit/references/course-format.md)에 따라 `sqld/course/course.json`에 노트나 모의고사를 하나 이상 넣으세요. 자료가 여러 개면 `notes/`와 `mocks/`에 나누고 목차에서 연결하세요. 공통 빌드가 새 과정을 찾아 `_site/sqld/`에 학습실을 만듭니다.

**이 저장소는 공개입니다.** 커밋한 JSON과 정답도 공개됩니다. 개인 자료, 원본 교재와 비공개 초안은 저장소 밖에서 관리하세요.

## 기존 자료 관리

- 각 시험 폴더에 학습 자료와 목차가 있습니다. 폴더 안에서 상대 경로로 연결하세요.
- 증권자문, 펀드자문, ADsP는 각 폴더의 `index.html`을 편집합니다. AIP-C01의 [목차](./aip-c01/README.md)는 배포할 때 자동으로 생성됩니다.
- 새 과정의 공통 화면과 생성기는 [exam-study-kit](./.agents/skills/exam-study-kit/)에서 관리합니다. 기존 HTML 학습실은 현재의 화면과 진도 저장 방식을 유지합니다.

## 미리보기와 배포

저장소 최상위에서 Python 3.12로 실행합니다.

```sh
python scripts/build_site.py
python -m http.server 8000 --bind 127.0.0.1 --directory _site
```

브라우저에서 [증권자문](http://127.0.0.1:8000/zqzx/), [펀드자문](http://127.0.0.1:8000/fund/), [ADsP](http://127.0.0.1:8000/adsp/), [AIP-C01](http://127.0.0.1:8000/aip-c01/)을 각각 열 수 있습니다.

`main`에 변경 사항을 올리면 [GitHub Actions](https://github.com/OSAAC-JH/cert/actions/workflows/pages.yml)가 스킬과 내부 링크를 검사하고 모든 학습실을 함께 배포합니다. `/cert/`는 이 README로 연결됩니다. 기존 개별 저장소와 자동으로 동기화되지는 않습니다.

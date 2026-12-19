# 과정 JSON 형식

UTF-8 JSON을 사용한다. `cert`의 새 시험에는 `<시험코드>/course/course.json`에 `cert-<시험코드>`를 과정 ID로 저장한다. 다음은 `math-basics` 폴더에서 별도 파일 없이 빌드되는 최소 과정이다.

```json
{
  "id": "cert-math-basics",
  "title": "수학 기초",
  "notes": [{
    "id": "average",
    "title": "평균",
    "sections": [{
      "id": "intro",
      "title": "산술평균",
      "summary": "전체 합을 관측값의 개수로 나눕니다.",
      "concepts": [{
        "id": "mean",
        "title": "평균 구하기",
        "blocks": ["2와 4의 평균은 3입니다."]
      }]
    }]
  }]
}
```

## 목차와 파일

| 항목 | 필수 내용 | 선택 항목 |
|---|---|---|
| 과정 | `id`, `title`, 하나 이상의 노트 또는 모의고사 | `intro`, `notes`, `mocks`, `theme` |
| 노트 | `id`, `title`, `sections` | `subject`, `description`, `revision`, `sources`, `sets` |
| 절 | `id`, `title`, `summary`, `concepts` | `weight`는 제공된 표시 문구 |
| 개념 | `id`, `title`, `blocks` | `importance`는 별 개수 0~3 |
| 연습 세트 | `id`, `title`, `questions` | 세트명과 난이도는 자유 |
| 모의고사 | `id`, `title`, `questions` | `subject`, `description`, `revision`, `sources`, `minutes`, `passPercent` |
| 문항 | `id`, `prompt`, `choices`, `answer`, `explanation` | `ref`는 복습할 개념 |

- `notes`와 `mocks`의 각 원소는 직접 넣은 객체 또는 목차 파일 기준 하위 폴더의 상대 JSON 경로다. [파일 분리 예제](../examples/course.json)를 참고한다. 개별 파일은 단일 노트 또는 회차 객체다.
- ID는 영문 소문자로 시작하며 소문자, 숫자, 하이픈을 쓴다. 최대 63자다. 노트·회차 ID는 종류별로, 개념·절·세트 ID는 노트별로, 문항 ID는 세트나 회차별로 고유해야 한다.
- `subject`는 과목이나 분류, `description`은 목차 카드 설명, `sources`는 출처를 적은 문자열 배열이다. HTML을 입력하면 텍스트로 표시된다. 줄바꿈은 JSON의 `\n`을 사용한다.
- `theme`은 `default`가 기본이다. `aws`를 지정하면 해당 과정의 목차, 학습노트, 모의고사에만 네이비와 오렌지 색상을 적용한다.
- `minutes`는 1~1440분, `passPercent`는 1~100의 정수다. 생략하면 시간 제한 또는 기준 판정이 없다. 각 문제는 보기 2~10개, 동일 배점이다. 미응답과 불완전한 답안은 0점이다.
- 문항의 `answer`는 **1부터 시작하는 보기 번호**다. 단일 정답은 정수로, 복수 정답은 서로 다른 정수 두 개 이상의 배열로 준다. 예를 들어 `"answer": [1, 3]`이면 ③, ① 순서로 선택해도 정답이다. 일부만 맞히면 점수가 없다.
- 보기 배열에는 자동 생성할 ① 등의 번호를 넣지 않는다. 노트의 `ref`는 `mean`, 모의고사의 `ref`는 `average/mean`과 같이 노트와 개념 ID를 함께 쓴다. 없는 연결은 생략한다.

## 개념 블록

`blocks`의 원소 하나에 아래 유형 하나를 넣는다. 순서대로 표시된다.

```json
[
  "본문 한 단락",
  {"heading": "계산 순서"},
  {"list": ["합계를 구합니다.", "개수로 나눕니다."]},
  {"formula": {"name": "평균", "numerator": "합계", "denominator": "개수", "terms": "개수는 1 이상입니다."}},
  {"formula": {"name": "범위", "expression": "최댓값 − 최솟값"}},
  {"table": {"caption": "대표값 비교", "headers": ["종류", "기준"], "rows": [["평균", "전체 합과 개수"], ["중앙값", "순서와 위치"]]}},
  {"tip": "평균과 개수로 합계를 복원해 보세요."},
  {"caution": "단위가 같은지 먼저 확인하세요."}
]
```

표는 첫 열이 행 제목이며 모든 셀을 문자열로 쓴다. 일반식과 세로 분수를 한 객체에 섞지 않는다. 별도 도표·이미지나 수식 구조가 필요하면 원문의 정보를 보존할 수 있게 빌더와 검증 코드를 함께 확장한다.

## 저장과 개정

- 출력 파일은 `index.html`, `note-{id}.html`, `mock-{id}.html`이다. 개념 주소는 `note-average.html#c-mean` 형태다.
- 기록 키는 과정 ID, 종류, 페이지 ID와 `revision`으로 구분한다. 나란히 운영하는 시험에는 다른 과정 ID를 쓴다.
- `revision`은 기본 1이다. 오탈자만 수정하면 유지한다. 절·세트 순서, 문항 구성, 정답, 보기 순서, 채점 조건을 바꿀 때는 해당 페이지의 값을 올린다. 기존 기록은 이전 키에 남고 새 버전의 점수로 사용되지 않는다.
- 자료에 실명, 연락처, 로컬 경로, 인증 정보가 들어가지 않도록 한다. 정적 HTML에 문제와 정답이 들어가므로 연습과 자가평가에 사용한다.

# cert 학습실 게시

[공통 배포 워크플로](../../../../.github/workflows/pages.yml)는 `main` 푸시 시 시험 폴더를 함께 빌드하고 게시한다. 배포 주소는 `https://osaac-jh.github.io/cert/<시험코드>/`다. 루트 주소는 저장소 README로 연결된다.

## 로컬에서 확인하기

1. 저장소 루트에서 `git status --short`와 `git remote -v`로 변경 사항과 대상을 확인한다. 새 시험에는 `<시험코드>/course/course.json`과 README의 시험 링크가 필요하다. 과정에서 참조한 JSON이 모두 포함되어 있는지 확인한다.
2. 루트에서 아래 명령으로 빌드하고 미리 본다. 예를 들어 시험 코드가 `sqld`면 `http://127.0.0.1:8000/sqld/`를 연다. [점검표](checks.md)에 따라 목차에서 노트, 문제, 해설, 복습 링크를 확인한다.

```sh
python scripts/build_site.py
python -m http.server 8000 --bind 127.0.0.1 --directory _site
```

3. 저장소에 올리는 모든 JSON과 스킬 코드는 공개된다. 새 과정에서 Pages에 복사되는 파일은 생성한 HTML이다. 정적 HTML에는 정답이 포함된다. 원본 교재, 개인 정보, 비공개 초안, 인증 정보, 빌드 결과가 커밋에 들어가지 않게 파일과 변경 내역을 확인한다.

## 게시 요청을 받은 경우

- 요청 범위의 파일만 추가한다. 새 시험은 README와 해당 과정의 실제 입력 파일을 함께 커밋한다. 공통 템플릿 변경은 다른 과정에도 적용되므로 영향 범위를 검증한다.
- `OSAAC-JH/cert`의 `main`에 반영하면 [배포 기록](https://github.com/OSAAC-JH/cert/actions/workflows/pages.yml)에서 커밋과 실행 결과를 대조한다. 실패하면 로그에서 원인을 확인하고 해당 변경을 수정한다.
- 학습실 주소에서 실제 제목과 문항 수, 상대 링크, 기존 시험 접속을 확인한 뒤 게시 주소와 검증 범위를 알린다. 기존 개별 저장소에는 푸시하지 않는다.

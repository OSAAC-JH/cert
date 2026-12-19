# 자격증 학습 자료

시험 이름을 누르면 해당 학습실에서 노트와 모의고사를 열 수 있습니다.

| 시험 | 저장소 폴더 |
| --- | --- |
| [증권투자권유자문인력](https://osaac-jh.github.io/cert/zqzx/) | [zqzx](./zqzx/) |
| [펀드투자권유자문인력](https://osaac-jh.github.io/cert/fund/) | [fund](./fund/) |
| [데이터분석 준전문가(ADsP)](https://osaac-jh.github.io/cert/adsp/) | [adsp](./adsp/) |
| [AWS Certified Generative AI Developer – Professional (AIP-C01)](https://osaac-jh.github.io/cert/aip-c01/) | [aip-c01](./aip-c01/) |

풀이와 진도 기록은 사용하는 기기의 브라우저에 저장됩니다. 기존 학습실에서 이어 풀 때는 같은 브라우저와 프로필을 사용하세요.

## 자료 관리

- 각 시험 폴더에 학습 자료와 목차가 있습니다. 폴더 안에서 상대 경로로 연결하세요.
- 증권자문, 펀드자문, ADsP는 각 폴더의 `index.html`을 편집합니다. AIP-C01의 [목차](./aip-c01/README.md)는 배포할 때 자동으로 생성됩니다.
- 새 시험은 폴더에 `index.html`을 만들고 [배포 스크립트](./scripts/build_site.py)의 `STATIC`과 위 표에 추가합니다.

## 미리보기와 배포

저장소 최상위에서 Python 3.12로 실행합니다.

```sh
python scripts/build_site.py
python -m http.server 8000 --bind 127.0.0.1 --directory _site
```

브라우저에서 [증권자문](http://127.0.0.1:8000/zqzx/), [펀드자문](http://127.0.0.1:8000/fund/), [ADsP](http://127.0.0.1:8000/adsp/), [AIP-C01](http://127.0.0.1:8000/aip-c01/)을 각각 열 수 있습니다.

`main`에 변경 사항을 올리면 [GitHub Actions](https://github.com/OSAAC-JH/cert/actions/workflows/pages.yml)가 내부 링크와 이미지 경로를 검사하고 네 학습실을 함께 배포합니다. `/cert/`는 이 README로 연결됩니다. 기존 개별 저장소와 자동으로 동기화되지는 않습니다.

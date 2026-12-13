# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(claude.ai/code)를 위한 안내서입니다.

## 프로젝트 소개

「서울 라이브 3D」는 클로드 코드 강의의 섹션 1 실습판으로, 강의가 진행되면서 계속 키워 갑니다. 1호선 다섯 역의 시간대별 승하차 인원을 3D 기둥, 2D 그래프, 합계 표로 보여 주는 정적 페이지입니다. 화면 문구, 코드 주석, 테스트 이름, 문서는 모두 한국어로 씁니다.

## 규칙

- 대답은 한국어로 합니다.
- 노선색은 서울 지하철 공식색을 씁니다. 1호선은 `#0052A4`입니다(위키백과 기준이며, 서울교통공사 문서로는 확인하지 못했습니다). 호선을 추가할 때는 `index.html`의 `:root`에 `--line-N`을, `LINE_COLORS`에 호선 이름을 넣습니다.
- 숫자는 천 단위마다 쉼표를 넣어 표시합니다(예: 187,960). `num.format()`을 씁니다. 3D 기둥, 그래프 세로축, 최고점처럼 좁은 자리에서만 예외로 `man()`의 "27.4만" 표기를 씁니다.
- 선택한 역은 주소 끝에 `#역이름`으로 남깁니다(예: `#종각`).

## 명령어

```sh
npm test                  # node --test (tests/*.test.mjs)
npm run check             # 역마다 0~23시 승차·하차 값이 있고 음수가 아닌지 점검, 문제가 있으면 종료 코드 1
node scripts/check-data.mjs data/<다른 파일>.json                       # 다른 데이터 파일 점검
node --test --test-name-pattern="08시 하차" tests/data.test.mjs         # 테스트 하나만 실행
python -m http.server 8000   # 실행 후 http://127.0.0.1:8000 열기
```

- 빌드, 린트, 설치 단계가 없습니다. 의존성 없이 ES 모듈만 씁니다.
- 테스트와 스크립트는 저장소 루트에서 실행합니다. `data/...`를 현재 작업 폴더 기준으로 읽기 때문입니다.
- 페이지는 HTTP 서버로 열어야 합니다. JSON을 `fetch`로 불러오므로, README 설명과 달리 `index.html`을 `file://`로 바로 열면 데이터 오류 안내만 나옵니다.
- 테스트는 데이터 파일만 검사합니다. `index.html`이나 `scene3d.js`를 고쳤다면 브라우저에서 직접 확인해야 합니다.

## 구조

`index.html`에 페이지의 CSS, 마크업, 주요 로직이 모두 있고, `scene3d.js`에는 Three.js 장면만 있습니다. 흐름은 다음과 같습니다.

1. `index.html`이 `data/subway-hourly-202607.json`을 불러오고, `render()`가 원본 행을 `{ line, lineColor, name, series: [{ name, color, values }] }` 형태로 바꿉니다.
2. `render()`가 2D SVG 카드(`makeCard`)와 합계 표를 그린 뒤 `initDaily()`와 `init3D()`를 부릅니다. 둘은 서로 기다리지 않고, 실패해도 나머지 화면에 영향을 주지 않습니다.
   - `initDaily()`는 서울시 API(`CardSubwayStatsNew`)를 브라우저에서 직접 불러, 값이 공개된 가장 최근 날의 하루 요약 카드를 그립니다.
3. `init3D()`가 `data/stations.json`과 `scene3d.js`(동적 import)를 불러와 호선 + 역 이름으로 좌표를 맞춥니다(`SBWY_ROUT_LN_NM`+`STTN` ↔ `ROUTE`+`BLDN_NM`). 좌표가 없는 역은 콘솔 경고를 남기고 3D 장면에서 뺍니다.
4. `setupTimeline()`이 슬라이더와 재생 버튼을 장면의 `setHour(i)`에 연결합니다.
5. `setupSelection()`이 역 선택을 맡습니다. 기준은 주소의 `#역이름`이고, 역 카드를 누르면 `history.replaceState`로 주소를 바꾼 뒤 카드에 표시합니다. 3D 장면은 늦게 준비되거나 실패할 수 있으므로 `init3D()`가 장면을 만든 뒤 `selection.connect()`로 이어 `setStation(k)`를 부릅니다.

여러 파일에 걸쳐 지켜야 할 점:

- **시간대 번호는 시각이 아닙니다.** `values[i]`, 슬라이더 값, `setHour(i)`의 번호는 모두 `HOURS` 배열의 위치입니다. `HOURS`는 운행일 순서(04시 → 다음 날 03시)라서 4번이 08시입니다.
- **역 번호는 3D에 넘긴 배열의 위치입니다.** `setStation(k)`의 `k`는 좌표가 없는 역을 뺀 `placed`의 위치라서 `stations`의 위치와 다를 수 있습니다. `-1`이면 선택을 풀고 전체 보기로 돌아갑니다.
- **3D는 없어도 되는 기능입니다.** Three.js 0.170.0을 import map으로 jsDelivr에서 받으므로, 오프라인이거나 WebGL이 없으면 실패할 수 있습니다. 2D 그래프와 표가 3D에 의존하지 않도록, `scene3d.js`는 `init3D()`의 try/catch 안에서만 동적으로 불러옵니다.
- **세로축은 하나를 같이 씁니다.** `niceScale()`이 구한 최댓값 하나를 모든 2D 그래프와 3D 기둥 높이(`scaleMax`)에 씁니다.
- **색은 CSS 변수로 관리합니다.** `:root`에 정의하고, `SERIES`는 `var(--series-on)` 같은 문자열을 넘기며, `scene3d.js`의 `cssColor()`가 이를 Three.js 색으로 바꿉니다.
- **행 순서가 중요합니다.** `scene3d.js`는 데이터에서 이웃한 같은 호선의 역끼리 노선을 이으므로, 데이터가 노선 순서여야 합니다.

## 데이터

- `data/`의 파일은 서울 열린데이터광장 API(`CardSubwayTime`, `subwayStationMaster`)의 응답을 그대로 저장한 것입니다. 공개 `sample` 키로 받아서 5행뿐입니다. 받은 주소는 README에 있습니다. 내용을 고치지 말고, 페이지 아래쪽의 출처 표시(공공누리 제1유형)도 유지합니다.
- 값은 하루 평균이 아니라 2026년 7월 **한 달 합계**입니다. `LAT`(위도)와 `LOT`(경도)는 문자열입니다.
- 대상 월은 `index.html`의 fetch 경로와 소개 문구, `scripts/check-data.mjs`의 기본 경로, `tests/data.test.mjs`에 직접 적혀 있습니다. 테스트는 역이 정확히 5곳이고 모두 1호선인지도 확인합니다.
- 하루 요약 카드만 실시간으로 불러옵니다. 서울시가 사흘쯤 늦게 공개하므로 "오늘"이라고 표시하지 말고 실제 날짜를 적습니다. 이 API는 `http`만 지원해서 페이지를 `https`로 배포하면 브라우저가 막습니다. 페이지 소스는 누구나 볼 수 있으니 개인 인증키를 `index.html`에 넣지 않습니다.
- `SEOUL_API_KEY`(`.env.example` 참고)를 읽는 코드는 아직 없습니다. `.env` 읽기는 `.claude/settings.json`에서 막아 두었습니다.
- `tools/seoul-data-cli/`에는 README만 있습니다. 설치 명령은 예시용 `example.com` 주소를 가리키며, 저장소에서 이 도구를 쓰는 곳은 없습니다.

# 서울 라이브 3D (섹션 1 실습판)

강의 내내 키워 갈 「서울 라이브 3D」의 첫 모습입니다. 섹션 1에서는 지하철 역 몇 곳의 시간대별 승하차 인원을 화면에 띄우면서 클로드 코드의 핵심 기능을 익힙니다.

## 데이터
- `data/subway-hourly-202607.json` — 서울 열린데이터광장 「서울시 지하철 호선별 역별 시간대별 승하차 인원 정보」(CardSubwayTime) 2026년 7월분.
  공개 `sample` 키로 받은 앞쪽 5행(1호선 서울역·시청·종각·종로3가·종로5가)을 그대로 저장했습니다.
  값은 한 달 동안의 합계입니다(예: `HR_8_GET_ON_NOPE` = 7월 한 달 동안 08시대에 그 역에서 탄 사람 수).
- 받은 주소: `http://openapi.seoul.go.kr:8088/sample/json/CardSubwayTime/1/5/202607/`
- 필드: `SBWY_ROUT_LN_NM`(호선), `STTN`(역), `HR_<시>_GET_ON_NOPE`(그 시간대 승차 인원), `HR_<시>_GET_OFF_NOPE`(하차 인원). 시간대는 04시부터 다음 날 03시까지.
- 출처: 서울특별시 (https://data.seoul.go.kr/dataList/OA-12252/S/1/datasetView.do), 공공누리 제1유형(출처 표시).

- `data/stations.json` — 서울 열린데이터광장 「서울시 역사마스터 정보」(subwayStationMaster) 응답 그대로. 공개 `sample` 키로 받은 앞쪽 5행이 마침 위 다섯 역입니다.
  - 받은 주소: `http://openapi.seoul.go.kr:8088/sample/json/subwayStationMaster/1/5/`
  - 필드: `ROUTE`(호선), `BLDN_NM`(역), `LAT`(위도), `LOT`(경도). 지하철 데이터와는 호선 + 역 이름으로 맞춥니다.
  - 출처: 서울특별시 (https://data.seoul.go.kr/dataList/OA-21232/S/1/datasetView.do), 공공누리 제1유형(출처 표시).

- 하루 요약 카드 — 서울 열린데이터광장 「서울시 지하철호선별 역별 승하차 인원 정보」(CardSubwayStatsNew). 저장한 파일이 아니라, 페이지를 열 때마다 공개 `sample` 키로 가장 최근 날을 불러옵니다. 서울시가 사흘쯤 늦게 공개하므로 오늘 값은 아닙니다.
  - 받는 주소: `http://openapi.seoul.go.kr:8088/sample/json/CardSubwayStatsNew/1/5/<YYYYMMDD>/`
  - 필드: `SBWY_ROUT_LN_NM`(호선), `SBWY_STNS_NM`(역), `GTON_TNOPE`(승차 인원), `GTOFF_TNOPE`(하차 인원). 시간대별 값은 없습니다.
  - 출처: 서울특별시 (https://data.seoul.go.kr/dataList/OA-12914/S/1/datasetView.do), 이용허락범위 제한 없음.

## 3D 장면
- 역 위치에 승차(파랑)·하차(주황) 기둥을 세우고, 슬라이더로 고른 시간대의 인원만큼 높이가 바뀝니다. 높이는 2D 그래프와 같은 세로축(최대 30만)에 맞춥니다.
- 시간대별 그래프의 역 카드를 누르면 그 역이 장면 가운데로 오고 강조됩니다. 다시 누르면 전체로 돌아갑니다. 고른 역은 주소 끝에 `#종각`처럼 남으므로, 그 주소로 열면 같은 역이 골라진 채로 시작합니다.
- 장면은 끌어서 돌립니다. 휠 확대는 장면을 한 번 누른 뒤에만 되고, 마우스가 장면을 벗어나면 다시 꺼집니다. 휴대폰에서는 가로로 밀면 장면이 돌고, 세로로 밀면 페이지가 움직입니다.
- 코드는 `scene3d.js`. [Three.js](https://threejs.org) 0.170.0을 CDN(jsDelivr)에서 불러오므로 인터넷 연결이 필요합니다. 3D를 띄우지 못해도 2D 그래프와 표는 그대로 보입니다.

## 보기
`index.html`을 브라우저로 열거나, 이 폴더에서 `python -m http.server 8000` 후 http://127.0.0.1:8000 을 엽니다.

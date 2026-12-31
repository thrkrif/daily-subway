/**
 * 노선 데이터. 값은 시안에서 그대로 옮겼다.
 *
 * 2호선 역은 내선순환 차례다. `run` 은 앞 역을 떠나 그 역에 닿기까지의 초이고,
 * 출처는 서울교통공사 「역간거리 및 소요시간」(2024-08-10)이다.
 */

export type Photo = {
  /** 크기별 파일의 앞부분 */
  base: string;
  alt: string;
  /** 잘릴 때 남길 자리(CSS object-position) */
  position?: string;
  credit: { by: string; license: string; href: string };
};

type LineBase = {
  name: string;
  /** 탈 수 있는 노선인지 */
  open: boolean;
  badge: string;
  /** 노선 색 토큰 이름(tokens.css) */
  tone: string;
  photo: Photo;
  /** 역마다 갈아타는 노선의 짧은 이름 */
  transfers: Readonly<Record<string, readonly string[]>>;
};

/** 한 바퀴 도는 노선 */
export type LoopLine = LineBase & {
  dirs: { inner: string; outer: string };
  stations: readonly string[];
  run: Readonly<Record<string, number>>;
  /** 한강을 건너는 구간이 시작하는 역 */
  river: { inner: readonly string[]; outer: readonly string[] };
};

export const line2: LoopLine = {
  name: "2호선",
  open: true,
  badge: "2",
  tone: "line-2",
  photo: { base: "images/han-river-63", alt: "맑은 날 뭉게구름 아래 한강과 63빌딩, 여의도 빌딩들", credit: { by: "USAGI_POST", license: "CC0", href: "https://commons.wikimedia.org/wiki/File:Han_River_Seoul_skyline_Pixabay_1214950.jpg" } },
  dirs: { inner: "내선순환", outer: "외선순환" },
  stations: ["영등포구청", "당산", "합정", "홍대입구", "신촌", "이대", "아현", "충정로", "시청", "을지로입구", "을지로3가", "을지로4가", "동대문역사문화공원", "신당", "상왕십리", "왕십리", "한양대", "뚝섬", "성수", "건대입구", "구의", "강변", "잠실나루", "잠실", "잠실새내", "종합운동장", "삼성", "선릉", "역삼", "강남", "교대", "서초", "방배", "사당", "낙성대", "서울대입구", "봉천", "신림", "신대방", "구로디지털단지", "대림", "신도림", "문래"],
  run: { 을지로입구: 90, 을지로3가: 60, 을지로4가: 60, 동대문역사문화공원: 90, 신당: 90, 상왕십리: 60, 왕십리: 60, 한양대: 90, 뚝섬: 90, 성수: 60, 건대입구: 90, 구의: 120, 강변: 60, 잠실나루: 120, 잠실: 90, 잠실새내: 90, 종합운동장: 90, 삼성: 90, 선릉: 90, 역삼: 90, 강남: 60, 교대: 90, 서초: 60, 방배: 120, 사당: 150, 낙성대: 120, 서울대입구: 90, 봉천: 60, 신림: 90, 신대방: 120, 구로디지털단지: 90, 대림: 90, 신도림: 150, 문래: 120, 영등포구청: 60, 당산: 90, 합정: 150, 홍대입구: 90, 신촌: 120, 이대: 60, 아현: 60, 충정로: 90, 시청: 90 },
  // the two Han River crossings, as the segment each one starts from on the inner circle and on the outer
  river: { inner: ["당산", "강변"], outer: ["합정", "잠실나루"] },
  // transfers: the other lines at each station, by the short names the chips print (colours in board.js)
  transfers: { 시청: ["1"], 을지로3가: ["3"], 을지로4가: ["5"], 동대문역사문화공원: ["4", "5"], 신당: ["6"], 왕십리: ["5", "경의", "수인"], 건대입구: ["7"], 잠실: ["8"], 종합운동장: ["9"], 선릉: ["수인"], 강남: ["신분"], 교대: ["3"], 사당: ["4"], 신림: ["신림"], 대림: ["7"], 신도림: ["1"], 영등포구청: ["5"], 당산: ["9"], 합정: ["6"], 홍대입구: ["경의", "공항"], 충정로: ["5"] },
};

export const line1 = {
  name: "1호선", open: false, badge: "1", tone: "line-1",
  photo: { base: "images/banghwasuryujeong", position: "58% 50%", alt: "용연 연못 너머 수원 화성 성벽 위에 선 방화수류정과 푸른 잔디밭", credit: { by: "김병모", license: "CC0", href: "https://commons.wikimedia.org/wiki/File:%EB%B0%A9%ED%99%94%EC%88%98%EB%A5%98%EC%A0%95_Banghwa_Suryu_Pavilion,_Hwaseong_Fortress.jpg" } },
  // a trunk from 연천 to 구로, where it forks for 인천 (경인선) and 신창 (경부선); two short spurs,
  // 금천구청 to 광명 and 병점 to 서동탄.
  trunk: ["연천", "전곡", "청산", "소요산", "동두천", "보산", "동두천중앙", "지행", "덕정", "덕계", "양주", "녹양", "가능", "의정부", "회룡", "망월사", "도봉산", "도봉", "방학", "창동", "녹천", "월계", "광운대", "석계", "신이문", "외대앞", "회기", "청량리", "제기동", "신설동", "동묘앞", "동대문", "종로5가", "종로3가", "종각", "시청", "서울역", "남영", "용산", "노량진", "대방", "신길", "영등포", "신도림", "구로"],
  gyeongin: ["구일", "개봉", "오류동", "온수", "역곡", "소사", "부천", "중동", "송내", "부개", "부평", "백운", "동암", "간석", "주안", "도화", "제물포", "도원", "동인천", "인천"],
  gyeongbu: ["가산디지털단지", "독산", "금천구청", "석수", "관악", "안양", "명학", "금정", "군포", "당정", "의왕", "성균관대", "화서", "수원", "세류", "병점", "세마", "오산대", "오산", "진위", "송탄", "서정리", "평택지제", "평택", "성환", "직산", "두정", "천안", "봉명", "쌍용", "아산", "탕정", "배방", "온양온천", "신창"],
  spurs: [{ from: "금천구청", to: "광명" }, { from: "병점", to: "서동탄" }],
  transfers: { 의정부: ["의정"], 회룡: ["의정"], 도봉산: ["7"], 창동: ["4"], 석계: ["6"], 회기: ["경의"], 청량리: ["경의", "경춘", "수인"], 신설동: ["2", "우이"], 동묘앞: ["6"], 동대문: ["4"], 종로3가: ["3", "5"], 시청: ["2"], 서울역: ["4", "공항", "경의", "GTX"], 용산: ["경의"], 노량진: ["9"], 대방: ["신림"], 신길: ["5"], 신도림: ["2"], 온수: ["7"], 소사: ["서해"], 부평: ["인천1"], 주안: ["인천2"], 인천: ["수인"], 가산디지털단지: ["7"], 금정: ["4"], 수원: ["수인"] },
} satisfies LineBase & Record<string, unknown>;

export const suinbundang = {
  name: "수인분당선", open: false, badge: "수인분당", tone: "line-sb",
  photo: { base: "images/oido-lighthouse", position: "68% 50%", alt: "해 질 무렵 오이도 바닷가의 빨간 등대와 날아가는 갈매기", credit: { by: "VaneTrz20", license: "CC0", href: "https://commons.wikimedia.org/wiki/File:Red_Lighthouse_Oido.jpg" } },
  // 청량리 (K209) to 인천 (K272); K268 학익 is not open yet, so it is left out
  transfers: { 청량리: ["1", "경의", "경춘"], 왕십리: ["2", "5", "경의"], 강남구청: ["7"], 선정릉: ["9"], 선릉: ["2"], 도곡: ["3"], 수서: ["3", "GTX"], 복정: ["8"], 모란: ["8"], 이매: ["경강"], 정자: ["신분"], 미금: ["신분"], 기흥: ["에버"], 수원: ["1"], 한대앞: ["4"], 중앙: ["4"], 고잔: ["4"], 초지: ["4", "서해"], 안산: ["4"], 신길온천: ["4"], 정왕: ["4"], 오이도: ["4"], 원인재: ["인천1"], 인천: ["1"] },
  // express (급행) stops, from the 2020 platform map: every station 왕십리 to 죽전, then the ones listed.
  // Weekday rush hours, some trains only.
  express: ["왕십리", "서울숲", "압구정로데오", "강남구청", "선정릉", "선릉", "한티", "도곡", "구룡", "개포동", "대모산입구", "수서", "복정", "가천대", "태평", "모란", "야탑", "이매", "서현", "수내", "정자", "미금", "오리", "죽전", "기흥", "망포", "수원시청", "수원", "오이도", "소래포구", "인천논현", "원인재", "연수", "인하대", "인천"],
  stations: ["청량리", "왕십리", "서울숲", "압구정로데오", "강남구청", "선정릉", "선릉", "한티", "도곡", "구룡", "개포동", "대모산입구", "수서", "복정", "가천대", "태평", "모란", "야탑", "이매", "서현", "수내", "정자", "미금", "오리", "죽전", "보정", "구성", "신갈", "기흥", "상갈", "청명", "영통", "망포", "매탄권선", "수원시청", "매교", "수원", "고색", "오목천", "어천", "야목", "사리", "한대앞", "중앙", "고잔", "초지", "안산", "신길온천", "정왕", "오이도", "달월", "월곶", "소래포구", "인천논현", "호구포", "남동인더스파크", "원인재", "연수", "송도", "인하대", "숭의", "신포", "인천"],
} satisfies LineBase & Record<string, unknown>;

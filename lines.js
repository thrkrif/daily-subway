/* 오늘의 지하철 · the lines riders can board, shared by the boarding screen and the train.
   Line 2's loop is listed inner circle (내선순환, clockwise); the outer circle runs the same list backwards.
   run: seconds from the station before on the inner circle, 서울교통공사 「역간거리 및 소요시간」 (2024-08-10). */
window.MADANG_LINES = {
  // badge: what the round sign says; tone: its colour token (in tokens.css); photo: the boarding screen's picture
  line2: {
    name: '2호선',
    open: true,
    badge: '2',
    tone: 'line-2',
    photo: { base: 'images/han-river-63', alt: '맑은 날 뭉게구름 아래 한강과 63빌딩, 여의도 빌딩들', credit: { by: 'USAGI_POST', license: 'CC0', href: 'https://commons.wikimedia.org/wiki/File:Han_River_Seoul_skyline_Pixabay_1214950.jpg' } },
    dirs: { inner: '내선순환', outer: '외선순환' },
    stations: ['영등포구청', '당산', '합정', '홍대입구', '신촌', '이대', '아현', '충정로', '시청', '을지로입구', '을지로3가', '을지로4가', '동대문역사문화공원', '신당', '상왕십리', '왕십리', '한양대', '뚝섬', '성수', '건대입구', '구의', '강변', '잠실나루', '잠실', '잠실새내', '종합운동장', '삼성', '선릉', '역삼', '강남', '교대', '서초', '방배', '사당', '낙성대', '서울대입구', '봉천', '신림', '신대방', '구로디지털단지', '대림', '신도림', '문래'],
    run: { 을지로입구: 90, 을지로3가: 60, 을지로4가: 60, 동대문역사문화공원: 90, 신당: 90, 상왕십리: 60, 왕십리: 60, 한양대: 90, 뚝섬: 90, 성수: 60, 건대입구: 90, 구의: 120, 강변: 60, 잠실나루: 120, 잠실: 90, 잠실새내: 90, 종합운동장: 90, 삼성: 90, 선릉: 90, 역삼: 90, 강남: 60, 교대: 90, 서초: 60, 방배: 120, 사당: 150, 낙성대: 120, 서울대입구: 90, 봉천: 60, 신림: 90, 신대방: 120, 구로디지털단지: 90, 대림: 90, 신도림: 150, 문래: 120, 영등포구청: 60, 당산: 90, 합정: 150, 홍대입구: 90, 신촌: 120, 이대: 60, 아현: 60, 충정로: 90, 시청: 90 },
    // the two Han River crossings, as the segment each one starts from on the inner circle and on the outer
    river: { inner: ['당산', '강변'], outer: ['합정', '잠실나루'] },
  },
  line1: { name: '1호선', open: false, badge: '1', tone: 'line-1' },
  suinbundang: { name: '수인분당선', open: false, badge: '수인분당', tone: 'line-sb' },
};

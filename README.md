# 오늘의 지하철

출퇴근길 지하철 한 칸을 걸어 다니며 같은 지하철에 탄 사람들과 하루를 나누는 웹 서비스예요.
내릴 때는 근심, 걱정을 지하철에 두고 내려요.

## 로컬에서 열기

```sh
python3 -m http.server 5173 --bind 0.0.0.0 --directory frontend
```

- 첫 화면: http://127.0.0.1:5173/
- 지하철 안: http://127.0.0.1:5173/ride.html

## 백엔드 (`backend/`)

Java 21 과 Docker 가 필요해요.

```sh
docker compose up -d --wait db        # 로컬 PostgreSQL
cd backend
./gradlew bootRun                     # http://localhost:8080/actuator/health
./gradlew test                        # 단위 테스트
./gradlew integrationTest             # 통합 테스트 (Docker 로 DB 를 따로 띄움)
```

## 파일 (`frontend/`)

- `index.html`, `board.css`, `board.js`: 첫 화면(지하철 타기, 노선도)
- `ride.html`, `styles.css`, `app.js`: 지하철 안 (캔버스)
- `sound.js`: 지하철 소리와 잔잔한 피아노 (Web Audio로 생성)
- `lines.js`: 노선, 역, 역간 소요시간
- `tokens.css`, `base.css`: 디자인 토큰
- `brand/`: 로고, 파비콘
- `images/`, `audio/`: 사진(CC0)과 피아노 연주곡(퍼블릭 도메인)

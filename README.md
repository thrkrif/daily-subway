# 오늘의 지하철

출퇴근길 지하철 한 칸을 걸어 다니며 같은 지하철에 탄 사람들과 하루를 나누는 웹 서비스예요.
내릴 때는 근심, 걱정을 지하철에 두고 내려요.

## 프론트 (`frontend/`)

Node.js 24 가 필요해요.

```sh
cd frontend
npm ci
npm run dev      # http://localhost:3000
npm run lint
npm test
npm run build    # 정적 파일을 out/ 에 내보냄
```

- `app/`: 화면 (Next.js)
- `car/`: 3D 객차 엔진 (Three.js, 아직 없음)
- `reference/`: 옮기기 전의 시안과 3D 시험판. 여는 방법은 [`reference/README.md`](frontend/reference/README.md)

## 백엔드 (`backend/`)

Java 21 과 Docker 가 필요해요.

```sh
docker compose up -d --wait db        # 로컬 PostgreSQL
cd backend
./gradlew bootRun                     # http://localhost:8080/actuator/health
./gradlew test                        # 단위 테스트
./gradlew integrationTest             # 통합 테스트 (Docker 로 DB 를 따로 띄움)
```

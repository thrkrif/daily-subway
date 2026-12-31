---
status: confirmed
based_on:
  - docs/PRD.md@0.4
---

# ADR-0001: 기술 스택

ADR 은 번호로 쌓고 고치지 않는다. 결정을 바꾸면 새 ADR 을 쓰고 이 문서의 `status` 를 `superseded` 로 바꾼다 (오탈자·링크 수정은 허용).

## 배경

- 서버 없이 도는 바닐라 JS 시안이 있고, 첫 버전은 여기에 소셜 로그인과 실시간 방을 붙인다([PRD](../PRD.md) 1장).
- 글·댓글 커뮤니티가 다음 버전으로 예정돼 있다(PRD 7장).
- 하네스의 `spring-next` 스택을 연결해 CI 가 `backend/`(Gradle)와 `frontend/`(npm)를 나눠 검사한다([stack-spring-next](../guides/stack-spring-next.md)).

## 결정

| 영역 | 선택 | 주 버전 |
|---|---|---|
| 백엔드 언어 | Java | 21 |
| 백엔드 프레임워크 | Spring Boot (Web MVC, WebSocket, Security OAuth2 Client, Data JPA, Session JDBC) | 4.2 |
| DB | PostgreSQL | 18 |
| 마이그레이션 | Flyway | Spring Boot 가 관리하는 버전 |
| 프론트 | Next.js(App Router, 정적 내보내기), TypeScript | 16 |
| 객차 3D | Three.js([ADR-0004](0004-3d-car.md)) | 0.187 |
| Node.js (빌드·개발용) | Node.js | 24 |
| 프록시·정적 파일·HTTPS | Caddy | 2 |
| 실행 | Docker Compose, 서버 한 대 | - |

주 버전 계열만 정한다. 새 라이브러리 API 를 쓸 때는 이 버전을 고정해 공식 문서를 조회한다 (AGENTS.md 7장).

누가 정했나:

- **사람**: Spring Boot, Next.js, 객차 3D, PostgreSQL 18, 서버 한 대 + Docker
- **에이전트**(이 문서를 확정할 때 함께 확인한다): Java 21 과 Node 24(하네스 CI 값과 같게), Spring Boot 4.2(2026-12 기준 최신 계열), JPA, 정적 내보내기, Caddy

### Next.js 를 지금 쓰는 이유

SSR 때문이 아니다. 지하철 안은 3D 화면이라 브라우저에서 그리고, 첫 화면은 정적이다. 글·댓글을 만들 때 React 구조가 필요해 어차피 옮겨야 하므로, 화면이 셋뿐인 지금 옮기는 편이 싸다.

### 정적 내보내기(`output: 'export'`)를 쓰는 이유

첫 버전에는 요청마다 서버에서 그릴 화면이 없다. 정적 파일만 내보내면 운영할 Node 서버가 없다. 글을 검색에 노출하는 등 서버 렌더링이 필요해지면 새 ADR 로 바꾼다.

## 결과와 영향

- 정적 내보내기에서는 Next.js 의 rewrites, headers, cookies, Server Actions, 기본 이미지 최적화를 쓸 수 없다. 화면과 API 를 한 출처로 묶는 일은 Caddy 가 맡고, 사진은 시안처럼 크기별 파일과 `srcset` 을 쓴다.
- 시안을 Next.js 로 옮기는 작업이 실시간 기능보다 먼저 필요하다. 객차는 시안의 2D 캔버스를 옮기지 않고 3D 로 새로 만든다([ADR-0004](0004-3d-car.md)).
- `frontend/package.json` 이 생기는 PR 부터 CI 의 `frontend` job 이 돈다.

## 버린 대안

| 대안 | 버린 이유 |
|---|---|
| 바닐라 시안 유지 + Vite | 첫 버전은 빠르지만, 다음 버전에서 패널과 메뉴를 React 로 다시 만들어야 한다 |
| Next.js 를 Node 서버로 운영 | 첫 버전에 서버 렌더링이 필요한 화면이 없는데 운영할 프로세스만 늘어난다 |
| MySQL 9.7 LTS | 기능은 충분하지만 고를 이유가 따로 없었다 |
| 관리형 플랫폼(PaaS) | WebSocket 제한과 요금 조건을 업체마다 확인해야 한다 |

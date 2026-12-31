---
status: confirmed
version: "0.2"
based_on:
  - docs/PRD.md@0.5
  - docs/ARCHITECTURE.md@0.2
  - docs/DATA-MODEL.md@0.1
covers:
  - backend/src/main/java/com/dailysubway/common/error/**
  - backend/src/main/java/com/dailysubway/room/live/ClientMessage.java
  - backend/src/main/java/com/dailysubway/room/live/ServerMessage.java
  - backend/src/main/java/com/dailysubway/room/live/CloseReason.java
  - frontend/car/layout.ts
---

# API — 오늘의 지하철

경로, 권한, 요청과 응답, 오류, WebSocket 메시지의 원본이다. 정책 수치는 [PRD](PRD.md) 9장, 테이블은 [DATA-MODEL](DATA-MODEL.md) 이 원본이다.

## 1. 공통 규칙

- 오류 응답 형식과 오류 코드 표는 이 장이 원본이다.
- 엔드포인트 표는 장마다 아래 형식을 쓴다. **"요구사항" 열**에는 이 오퍼레이션이 구현하는 PRD 4장 FR ID(쉼표 구분)를 적고, FR 이 없으면 `없음: <이유>`를 적는다. `bash tools/docs-check.sh` 가 PRD 와 대조한다.

| 항목 | 규칙 |
|---|---|
| 기본 경로 | `/api/v1`. 로그인 경로는 Spring Security 의 기본값(2장), 실시간 연결은 `/ws`(5장) |
| 형식 | JSON(UTF-8). 필드는 `camelCase` |
| 시각 | ISO-8601 UTC (`2026-12-31T00:10:00Z`). 화면에서 서울 시각으로 바꾼다 |
| 로그인 확인 | 세션 쿠키([ADR-0003](adr/0003-session-auth.md)). 응답 본문에 토큰을 싣지 않는다 |
| CSRF | `POST`, `PUT`, `DELETE` 는 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더로 보낸다 |
| 사람을 가리키는 값 | 회원은 `publicId`(UUID). 회원 번호와 소셜 계정 정보는 어디에도 싣지 않는다 |
| 방 | `room` 은 노선 이름이다. 첫 버전은 `line2` 하나(PRD P-01) |

권한은 셋이다. 기본은 `회원` 이고, 표에 `공개` 나 `로그인` 으로 적은 것만 연다.

- `공개`: 누구나.
- `로그인`: 소셜 로그인을 했으면 된다. 아직 이름을 정하지 않아도 된다.
- `회원`: 로그인하고 이름까지 정했다.

### 오류 형식

RFC 9457 problem details 에 `code` 를 더한다. 화면은 `code` 로 갈라 처리하고, 보여 줄 문구는 화면이 정한다.

```json
{ "title": "채팅이 정지되었습니다", "status": 403, "code": "CHAT_SUSPENDED", "until": "2027-01-07T00:00:00Z" }
```

| status | code | 뜻 |
|---|---|---|
| 400 | `VALIDATION_FAILED` | 입력이 잘못됨(길이, 형식, 빈 값) |
| 401 | `UNAUTHENTICATED` | 로그인이 필요하거나 세션이 끝남 |
| 403 | `CSRF_INVALID` | CSRF 헤더가 없거나 다름. 화면은 쿠키를 다시 읽어 한 번 더 보낸다 |
| 403 | `NAME_REQUIRED` | 로그인했지만 이름을 정하지 않음. 화면은 이름 정하기를 보여 준다 |
| 403 | `CHAT_SUSPENDED` | 채팅이 정지됨. `until` 을 함께 준다 |
| 404 | `NOT_FOUND` | 대상이 없음(이미 지워진 채팅, 탈퇴한 회원 포함) |
| 409 | `NOT_IN_ROOM` | 그 방에 타고 있지 않은데 채팅을 보냄 |
| 409 | `ALREADY_REPORTED` | 이미 신고한 메시지 |
| 409 | `SELF_NOT_ALLOWED` | 자신을 신고하거나 차단함 |
| 429 | `CHAT_RATE_LIMITED` | 채팅을 너무 자주 보냄(PRD P-07). `Retry-After` 헤더에 기다릴 초를 준다 |
| 500 | `INTERNAL_ERROR` | 서버 오류. 원인은 응답에 싣지 않는다 |

표에 없는 HTTP 표준 오류(405, 415 등)는 `code` 없이 같은 형식으로 보낸다. 화면은 `status` 로 구분한다.

## 2. 로그인

| 메서드 경로 | 권한 | 요구사항 | 설명 |
|---|---|---|---|
| `GET /oauth2/authorization/{provider}` | 공개 | FR-0101, FR-0102 | 로그인 시작. `provider` 는 `kakao`, `google`. 공급자의 로그인 화면으로 이동한다 |
| `GET /login/oauth2/code/{provider}` | 공개 | FR-0101, FR-0102 | 공급자가 돌려보내는 주소. 회원을 찾거나 만들고 세션을 연 뒤 첫 화면으로 이동한다 |
| `POST /api/v1/auth/logout` | 로그인 | FR-0103 | 세션을 지우고, 타고 있으면 연결을 끊는다. `204` |

로그인은 `fetch` 가 아니라 페이지 이동으로 한다.

1. 화면이 돌아올 곳(타고 있던 방)을 탭의 `sessionStorage` 에 적고, 방에서 내린 뒤(5장 `leave`) 로그인을 시작한다.
2. 서버는 끝나면 언제나 `/?login=done`, 실패하거나 취소하면 `/?login=failed` 로 보낸다. 돌아올 주소를 서버에 넘기지 않으므로 다른 사이트로 보내질 일이 없다.
3. 화면은 `GET /api/v1/me` 를 읽어 이름이 없으면 이름 정하기를 보여 주고, 적어 둔 방이 있으면 그 방으로 돌아간다. 다른 탭에서 열려 적어 둔 것이 없으면 첫 화면에 머문다. 이름은 나중에 정해도 되고, 그동안은 비회원처럼 탄다. 실패하거나 취소했으면 적어 둔 방으로 돌아가는 버튼을 보여 준다.

- 공급자에게 이메일과 프로필은 요청하지 않는다(PRD 8장). 구글은 `openid` 만 요청하고, 카카오는 동의 항목을 두지 않는다. 카카오의 회원번호는 번호만 주는 주소(`/v1/user/access_token_info`)로 확인한다.
- 로그인 유지 기간은 PRD P-13 이다. 지나면 `GET /api/v1/me` 의 `member` 가 `null` 이 되고 다시 로그인한다.
- 이미 로그아웃한 상태에서 로그아웃해도 `204` 다.

## 3. 내 정보

| 메서드 경로 | 권한 | 요구사항 | 설명 |
|---|---|---|---|
| `GET /api/v1/me` | 공개 | FR-0101, FR-0102, FR-0404 | 내 상태. 로그인하지 않았어도 `200` 이다 |
| `PUT /api/v1/me/name` | 로그인 | FR-0101, FR-0102, FR-0104 | 처음 이름을 정하거나 바꾼다. `204` |
| `DELETE /api/v1/me` | 로그인 | FR-0105 | 탈퇴. 회원 정보와 세션을 지우고 연결을 끊는다. `204` |

`GET /api/v1/me` 응답:

```json
{ "member": { "publicId": "7b0c…", "name": "졸린 너구리", "chatSuspendedUntil": null } }
```

- 로그인하지 않았으면 `member` 가 `null` 이다. 이름을 정하기 전이면 `name` 이 `null` 이다.
- `PUT /api/v1/me/name` 은 `{ "name": "…" }` 을 받는다. 앞뒤 공백을 떼고 1자 이상, PRD P-02 이하여야 한다. 줄바꿈, 제어 문자, 보이지 않는 글자는 쓸 수 없고, 빈칸으로만 보이는 이름도 쓸 수 없다. 채팅(4장)도 같은 규칙이다.
- 타고 있을 때 이름을 바꾸면 같은 방 승객에게 바로 보인다(5장 `renamed`).

## 4. 채팅, 신고, 차단

| 메서드 경로 | 권한 | 요구사항 | 설명 |
|---|---|---|---|
| `GET /api/v1/rooms/{room}/messages` | 공개 | FR-0302 | 그 방의 오늘 채팅 |
| `POST /api/v1/rooms/{room}/messages` | 회원 | FR-0301, FR-0404 | 채팅을 보낸다. `201` |
| `POST /api/v1/reports` | 회원 | FR-0401 | 채팅을 신고한다. `{ "messageId": 1024 }`. `204` |
| `GET /api/v1/me/blocks` | 회원 | FR-0402, FR-0405 | 내가 차단한 사람 목록 |
| `PUT /api/v1/me/blocks/{publicId}` | 회원 | FR-0402 | 차단한다. 이미 차단했어도 `204` |
| `DELETE /api/v1/me/blocks/{publicId}` | 회원 | FR-0405 | 차단을 푼다. 차단하지 않았어도 `204` |

채팅 한 건은 어디서나 같은 모양이다.

```json
{ "id": 1024, "publicId": "7b0c…", "name": "졸린 너구리", "content": "오늘도 힘내요", "sentAt": "2026-12-31T00:10:00Z" }
```

- **읽기**: `?before=<id>&size=50`. 최근 것부터 `{ "items": [...], "nextBefore": 975 }` 로 주고, 더 없으면 `nextBefore` 가 `null` 이다. `size` 는 최대 100.
- **보내기**: `{ "content": "…" }`. 앞뒤 공백을 떼고 1자 이상, PRD P-03 이하여야 한다. 그 방에 타고 있어야 한다. 끊긴 지 PRD P-10 안이면 타고 있는 것으로 본다. 거절한 채팅은 빈도(PRD P-07)에 세지 않는다. 저장한 뒤 방 전체에 5장 `chat` 으로 보낸다.
- 채팅을 WebSocket 이 아니라 REST 로 보내는 이유: 정지, 빈도, 길이처럼 거절하는 경우가 많아 요청마다 답이 있어야 하고, 세션과 CSRF 확인을 다른 요청과 똑같이 받기 때문이다. 다른 승객은 WebSocket 으로 바로 받는다.
- **신고**: 오늘 채팅만 신고할 수 있다. 하루가 지났으면 `NOT_FOUND` 다.
- **차단 목록**: `{ "items": [{ "publicId": "…", "name": "…" }] }`. 최근에 차단한 사람부터이고, 이름은 지금 쓰는 이름이다. 숨기는 일은 화면이 한다(ARCHITECTURE 4.3).

API 가 없는 기능: FR-0303(지난 채팅 지우기)은 서버가 정해진 시각에 한다. FR-0403(관리자 조치)은 DB 에서 한다.

## 5. 실시간 연결 (WebSocket)

| 메서드 경로 | 권한 | 요구사항 | 설명 |
|---|---|---|---|
| `GET /ws` | 공개 | FR-0201, FR-0202, FR-0203, FR-0204, FR-0301, FR-0511 | WebSocket 연결. 같은 출처만 받는다 |

- 메시지는 `type` 이 있는 JSON 객체 하나다. 모르는 `type`, 읽을 수 없는 글, 범위를 벗어난 값, 1초에 20개를 넘는 메시지는 답하지 않고 버린다.
- 회원인지는 연결할 때의 세션 쿠키로 정한다. 이름을 정하지 않은 사람은 비회원으로 탄다. 끊겼다가 돌아올 때 로그인한 사람이 달라졌으면 키가 맞아도 새 승객이 된다.
- 좌표는 시안의 객차 칸을 단위로 쓰는 소수다. 서버는 범위를 벗어난 값을 버린다. 문과 의자를 피하는 일은 화면이 한다.

| 값 | 범위 | 뜻 |
|---|---|---|
| `x` | 1 ~ 58 | 객차의 길이 방향. 앞 칸은 1~28, 연결 통로는 28~31, 뒤 칸은 31~58 |
| `y` | 5 ~ 13 | 폭 방향. 5 는 먼 쪽 벽, 9 는 한가운데, 13 은 가까운 쪽 벽 |
| `angle` | 0 ~ 359 | 몸이 향한 방향(도). 0 은 `y` 가 커지는 쪽, 90 은 `x` 가 커지는 쪽 |
| `seat` | 0 ~ 75, `null` | 앉은 자리 번호. 서 있으면 `null` |

- 자리 번호는 앞 칸부터 의자 순서로 매긴다. 의자마다 먼 쪽 자리를 `x` 순서로 센 다음 가까운 쪽을 센다. 자리의 좌표는 `frontend/car/layout.ts` 의 `seats` 가 원본이다.

### 5.1 화면 → 서버

| type | 내용 | 설명 |
|---|---|---|
| `join` | `room`, `resumeKey`(없으면 뺌) | 연결하고 가장 먼저 보낸다. 끊긴 지 PRD P-10 안이고 키가 맞으면 같은 승객으로 이어진다 |
| `move` | `x`, `y`, `angle` | 움직일 때만 보낸다. 앉아 있었으면 일어난다 |
| `sit` | `seat` | 자리에 앉는다. 비어 있으면 `moves` 로 모두에게 알린다 |
| `watch` | `on` | 창밖을 보기 시작하면 `true`, 그만 보면 `false`(FR-0511). 서버는 걷거나 앉는 것으로 짐작하지 않는다. 다시 연결하면 화면이 지금 상태를 다시 보낸다 |
| `leave` | - | 내리기. 바로 방에서 빼고 서버가 연결을 닫는다(코드 1000) |
| `ping` | - | 연결이 살아 있는지 확인한다. 서버는 `pong` 으로 답한다. 화면은 10초마다 보내고, 다음에 보낼 때까지 아무 소식이 없으면 새로 연결한다 |

### 5.2 서버 → 화면

| type | 내용 | 설명 |
|---|---|---|
| `welcome` | `passengerId`, `resumeKey`, `serverTime`, `passengers` | `join` 의 답. `passengers` 에는 나도 들어 있다. `serverTime` 으로 열차 시계를 맞춘다(FR-0205) |
| `joined` | `passenger` | 누가 탔다 |
| `left` | `passengerId` | 누가 내렸거나, 끊긴 뒤 PRD P-10 이 지났다 |
| `moves` | `items` | 그동안 바뀐 위치 모음. 한 건은 `passengerId`, `x`, `y`, `angle`, `seat`. 내 것도 들어 있다. `seat` 이 있으면 `x`, `y` 대신 그 자리에 그린다 |
| `seatTaken` | `seat` | `sit` 이 거절됨. 다른 사람이 먼저 앉았다 |
| `watching` | `passengerId`, `on` | 누가 창밖을 보기 시작했거나 그만 봤다. 바뀐 때만 보내고, 내 것도 온다 |
| `renamed` | `passengerId`, `publicId`, `name` | 이름을 바꿨거나, 탄 채로 처음 이름을 정했다. 처음 정하면 비회원 이름과 `null` 이던 `publicId` 가 함께 바뀐다 |
| `chat` | 4장의 채팅 한 건 + `passengerId` | 새 채팅. 보낸 사람도 받는다. `passengerId` 의 캐릭터 위에 말풍선을 띄운다. 그사이 내렸으면 `null` 이다 |
| `chatCleared` | - | 하루가 끝나 지난 채팅을 지웠다(PRD P-04). 화면은 오늘 채팅을 다시 읽는다 |
| `pong` | - | `ping` 의 답 |

승객 한 명:

```json
{ "passengerId": "k3f9", "publicId": null, "name": "승객 1234", "x": 13.0, "y": 9.0, "angle": 180, "seat": null, "watching": false }
```

- 처음 타면 앞 칸 통로(`x` 9~17, `y` 8.2~9.8)의 임의의 자리에 선다.
- 비회원은 `publicId` 가 `null` 이다. `passengerId` 는 그 방에 있는 동안만 쓰는 임의의 값이다.
- `resumeKey` 는 본인에게만 보낸다. 다른 승객이 알면 그 승객 행세를 할 수 있기 때문이다.
- 캐릭터의 머리와 옷 색은 화면이 `passengerId` 로 정한다. 모두에게 같은 모습으로 보인다.
- 자리는 먼저 앉은 승객의 것이다. NPC 는 서버가 모르고 메시지에도 없다. `seat` 에 NPC 가 있으면 화면이 그 NPC 를 감춘다(PRD 4장 규칙).
- 채팅은 연결한 뒤 4장 `GET` 으로 불러오고, 그 사이 `chat` 으로 온 것과 `id` 로 합친다. 다시 연결했을 때도 똑같이 해서 빠진 채팅을 채운다.

### 5.3 끊을 때의 코드

| 코드 | 뜻 | 화면이 할 일 |
|---|---|---|
| 4001 | 같은 회원이 다른 탭이나 기기에서 탔다. 탭을 복제해 같은 `resumeKey` 로 탄 경우도 같다 | 다시 연결하지 않고 안내한다 |
| 4002 | 이 브라우저에서 로그아웃했거나 탈퇴했다. 다른 기기에서 로그아웃한 것으로는 끊기지 않는다 | 다시 연결하지 않고 첫 화면으로 간다 |
| 4003 | 방이 가득 찼다(PRD P-06) | 다시 연결하지 않고 안내한다 |
| 4004 | 없는 방이거나, 10초 안에 `join` 을 보내지 않았거나, `join` 보다 다른 메시지를 먼저 보냈다 | 첫 화면으로 간다 |
| 그 밖 | 배포, 네트워크 끊김, 받는 속도가 너무 느림 | 간격을 조금씩 다르게 두고 다시 연결한다(ARCHITECTURE 9장) |

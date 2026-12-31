---
status: confirmed
version: "0.1"
based_on:
  - docs/PRD.md@0.4
  - docs/DATA-MODEL.md@0.1
covers:
  - backend/src/main/resources/db/migration/V4__create_report_and_block.sql
  - backend/src/test/java/com/dailysubway/moderation/AdminSqlTest.java
---

# 신고 처리 안내 (관리자용)

신고된 채팅을 보고, 지우고, 그 회원의 채팅을 정지하는 방법이다(PRD FR-0403). 첫 버전에는 관리자 화면이 없어 사람이 DB 에서 실행한다. 아래 SQL 은 테스트(`AdminSqlTest`)가 그대로 실행해 본 것이다.

## 1. 접속

서버에서 저장소 폴더로 가서 연다. `\q` 로 나온다.

```
docker compose exec db psql -U subway subway
```

- 값은 psql 변수로 넣는다. 예: 12번 신고를 다루려면 먼저 `\set report_id 12` 를 실행한다. 그 뒤의 SQL 은 고치지 않고 붙여 넣는다.
- 바꾸는 SQL 은 결과의 건수를 확인한다. `DELETE 1`, `UPDATE 1` 처럼 나온다. `0` 이면 이미 지워졌거나 번호가 틀렸다.

## 2. 순서

1. 처리하지 않은 신고를 본다.
2. 필요하면 메시지를 지우고, 채팅을 정지한다. 둘 다 `report_id` 로 한다.
3. 처리한 것으로 표시한다. 아무 조치도 하지 않기로 했어도 표시한다.

## 3. SQL

### 신고 보기

`reported_times` 는 그 회원이 지금까지 받은 신고 수다(보존 기간이 지난 것은 빠진다). 회원이 탈퇴했으면 이름이 비어 있다.

```sql
SELECT r.id AS report_id, r.message_content, r.message_sent_at, r.created_at AS reported_at,
       r.reported_member_id AS member_id, m.name, m.chat_suspended_until,
       (SELECT count(*) FROM report o WHERE o.reported_member_id = r.reported_member_id) AS reported_times
FROM report r
LEFT JOIN member m ON m.id = r.reported_member_id
WHERE r.handled_at IS NULL
ORDER BY r.id;
```

### 메시지 지우기

`\set report_id 12`

```sql
DELETE FROM chat_message WHERE id = (SELECT message_id FROM report WHERE id = :report_id);
```

새로 타거나 다시 연결한 사람에게는 보이지 않는다. 이미 채팅을 받은 화면에는 새로 고칠 때까지 남는다. 하루가 지난 채팅은 이미 지워져 `DELETE 0` 이 나온다.

### 채팅 정지

`\set report_id 12` 와 `\set days 7`. 기간은 건마다 정한다(PRD P-11).

```sql
UPDATE member SET chat_suspended_until = now() + make_interval(days => :days)
WHERE id = (SELECT reported_member_id FROM report WHERE id = :report_id);
```

다음에 보내는 채팅부터 막히고, 그 회원에게 언제까지인지 안내가 나온다. 이미 정지된 회원이면 지금부터 다시 센다.

### 채팅 정지 해제

`\set member_id 34`. 신고 보기의 `member_id` 다.

```sql
UPDATE member SET chat_suspended_until = NULL WHERE id = :member_id;
```

### 처리한 것으로 표시

같은 메시지에 들어온 다른 신고도 함께 표시한다.

```sql
UPDATE report SET handled_at = now()
WHERE handled_at IS NULL AND message_id = (SELECT message_id FROM report WHERE id = :report_id);
```

## 4. 알아 둘 것

- 신고 기록은 PRD P-08 이 지나면 처리했는지와 관계없이 서버가 지운다. 그 전에 확인한다.
- 신고 내용과 회원 번호는 개인정보다. 화면을 찍어 옮기거나 다른 곳에 적어 두지 않는다(ARCHITECTURE 7장).

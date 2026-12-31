---
status: confirmed
covers:
  - compose.prod.yaml
  - infra/backup.sh
  - infra/restore.sh
---

# 배포 안내

서버 한 대에 Docker Compose 로 올린다([ARCHITECTURE](../ARCHITECTURE.md) 9장). 서버 업체와 도메인, 백업을 어디에 며칠 둘지는 아직 정하지 않았다([PLAN](../PLAN.md) D-3). 여기 적은 것은 업체와 관계없이 같다. 로컬에서 확인했고, 실제 서버에서는 T-029 에서 확인한다.

## 1. 준비

1. Docker 와 Docker Compose(2.24.4 이상), Git 이 있는 리눅스 서버. 80 과 443 포트를 연다. DB(5432)와 API(8080)는 열지 않는다.
2. 서버를 가리키는 도메인. 인증서는 Caddy 가 받고 갱신한다.
3. 카카오와 구글의 키(PLAN H-3, H-4). 로그인 뒤 돌아올 주소는 아래와 같이 등록한다.
   - 카카오: `https://<도메인>/login/oauth2/code/kakao`. 동의 항목은 아무것도 켜지 않는다.
   - 구글: `https://<도메인>/login/oauth2/code/google`. 범위는 `openid` 하나다.

## 2. 처음 올리기

1. 저장소를 받고 `main` 을 꺼낸다.
2. `.env.example` 을 `.env` 로 복사해 값을 채우고, `COMPOSE_FILE` 줄 맨 앞의 `#` 를 지운다. 다른 사람이 읽지 못하게 `chmod 600 .env` 를 실행한다. `DB_PASSWORD` 는 DB 를 처음 만들 때만 정해지므로, 나중에 바꾸려면 DB 안에서도 바꿔야 한다.
3. 띄운다.

   ```sh
   docker compose up -d --build --wait
   ```

`.env` 의 `COMPOSE_FILE` 이 운영용 설정을 함께 읽게 하므로 뒤의 명령에 파일 이름을 적지 않는다.

확인할 것: 주소가 HTTPS 로 열리는지, 카카오와 구글로 로그인되는지, 두 기기에서 서로 보이는지.

## 3. 새 버전 올리기와 되돌리기

```sh
infra/backup.sh ~/backups
git fetch --tags && git switch --detach <버전 태그>
docker compose up -d --build --wait
```

- 바꾸는 동안 잠깐 끊기고, 접속한 화면은 스스로 다시 연결한다.
- 되돌리려면 앞의 버전 태그로 같은 명령을 실행한다.
- 새 버전이 DB 를 바꿨으면 앞 버전이 뜨지 않을 수 있다. 그때는 올리기 전에 받은 백업으로 4장대로 되살린다. 그사이에 생긴 것은 사라진다.

## 4. 백업과 되살리기

```sh
infra/backup.sh ~/backups                 # 만든 파일의 경로를 출력한다
infra/restore.sh ~/backups/subway-….dump  # 지금 DB 의 내용은 사라진다
```

- 매일 받으려면 서버의 cron 에 넣는다. 서버가 통째로 사라질 때를 위해 다른 곳에도 복사한다.
- 오래된 백업은 스스로 지워지지 않는다. 며칠 둘지와 지우는 방법을 D-3 에서 정한다.
- 채팅과 로그인 상태의 내용은 담지 않는다. 되살리면 모두 로그아웃되고 그날 채팅이 비워진다.
- **백업에는 이미 탈퇴한 회원도 그 파일을 지울 때까지 남는다.** 처리방침에 그 기간을 적어야 한다(PLAN H-6). 되살리면 백업한 뒤에 탈퇴한 회원이 다시 생기고 채팅 정지도 백업할 때로 돌아간다.

## 5. 문제가 생겼을 때

```sh
docker compose ps                    # 떠 있는지
docker compose logs --since 10m api  # 서버 기록
```

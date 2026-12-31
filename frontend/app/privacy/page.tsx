import type { Metadata } from "next";
import Link from "next/link";
import styles from "./privacy.module.css";

export const metadata: Metadata = { title: "개인정보 처리방침 | 오늘의 지하철" };

/** 서버가 실제로 저장하는 것(ARCHITECTURE 7장, DATA-MODEL 2장)과 같아야 한다. 기간은 PRD P-04, P-08, P-13 이다 */
const KEPT = [
  { what: "카카오 또는 구글 계정의 고유 번호", why: "다시 로그인했을 때 같은 회원인지 알아봐요", until: "탈퇴할 때까지" },
  { what: "지하철 안에서 쓰는 이름", why: "같은 지하철에 탄 사람들에게 보여요", until: "탈퇴할 때까지" },
  { what: "채팅 내용, 보낸 시각, 보낼 때의 이름", why: "같은 지하철에 탄 사람들에게 그날의 채팅을 보여요", until: "다음 새벽 4시까지. 탈퇴하면 바로" },
  { what: "차단한 사람 목록", why: "차단한 사람을 내 화면에서 숨겨요", until: "차단을 풀거나 둘 중 한 명이 탈퇴할 때까지" },
  { what: "신고된 채팅의 내용과 시각, 신고한 회원과 신고된 회원", why: "관리자가 신고를 확인하고 처리해요", until: "신고된 때부터 30일. 탈퇴하면 누구였는지는 바로 지우고 내용만 남아요" },
  { what: "채팅이 정지된 기간", why: "정지된 동안 채팅을 막아요", until: "탈퇴할 때까지" },
  { what: "로그인 상태(회원 번호, 로그인한 시각, 마지막으로 쓴 시각)", why: "로그인을 유지해요", until: "로그아웃하거나 탈퇴할 때까지. 쓰지 않으면 30일" },
];

/** 개인정보 처리방침(SCR-03) */
export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.home}>← 오늘의 지하철</Link>
      <h1>개인정보 처리방침</h1>
      <p className={styles.draft}>아직 초안이에요. 서비스를 공개하기 전에 문구와 연락처, 시행일을 확정해요.</p>
      <p>로그인하지 않아도 지하철을 타고 채팅을 볼 수 있어요. 로그인하면 채팅하는 데 필요한 것만 저장해요.</p>

      <section>
        <h2>저장하는 것</h2>
        <table className={styles.table}>
          <thead>
            <tr><th scope="col">무엇을</th><th scope="col">왜</th><th scope="col">언제까지</th></tr>
          </thead>
          <tbody>
            {KEPT.map(({ what, why, until }) => <tr key={what}><td>{what}</td><td>{why}</td><td>{until}</td></tr>)}
          </tbody>
        </table>
      </section>

      <section>
        <h2>저장하지 않는 것</h2>
        <ul>
          <li>이메일, 실명, 전화번호, 프로필 사진. 카카오와 구글에 요청하지도 않아요.</li>
          <li>실제 위치. 지하철의 위치는 시간표로 정한 가상의 위치예요.</li>
          <li>객차 안에서 걷고 앉은 자리. 타고 있는 동안에만 쓰고 저장하지 않아요.</li>
          <li>접속한 주소(IP)</li>
        </ul>
      </section>

      <section>
        <h2>쿠키와 기기에 남는 것</h2>
        <ul>
          <li>로그인을 유지하는 쿠키와, 다른 사이트가 몰래 요청을 보내지 못하게 막는 쿠키를 써요. 광고나 방문 분석에는 쓰지 않아요.</li>
          <li>풍경, 화질, 소리처럼 고른 설정은 서버로 보내지 않고 이 기기에만 남겨요.</li>
        </ul>
      </section>

      <section>
        <h2>다른 곳에 주는지</h2>
        <p>개인정보를 다른 회사에 팔거나 넘기지 않아요. 로그인할 때는 카카오나 구글의 화면으로 이동하고, 거기서 입력하는 것은 저희가 볼 수 없어요.</p>
      </section>

      <section>
        <h2>고치고 지우기</h2>
        <ul>
          <li>이름은 첫 화면 위의 내 이름을 눌러 언제든 바꿀 수 있어요.</li>
          <li>같은 곳에서 탈퇴할 수 있어요. 탈퇴하면 위의 표대로 바로 지우고 되돌릴 수 없어요.</li>
          <li>탈퇴해도 카카오와 구글 계정 설정의 &lsquo;연결된 서비스&rsquo; 목록에는 남아 있을 수 있어요. 그 목록에서 직접 끊을 수 있어요.</li>
        </ul>
      </section>

      <section>
        <h2>문의</h2>
        <p>문의받을 연락처는 준비 중이에요.</p>
      </section>
    </main>
  );
}

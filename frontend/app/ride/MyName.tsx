import type { Me } from "@/api/me";
import { NameForm } from "@/app/_member/NameForm";
import styles from "./ride.module.css";

type Props = {
  /** 아직 모르면 undefined, 로그인하지 않았으면 null */
  me: Me | null | undefined;
  onRename(name: string): Promise<void>;
  onLogin(): void;
};

/** 회원은 이름을 바꾸고, 비회원에게는 로그인을 권한다 */
export function MyName({ me, onRename, onLogin }: Props) {
  if (me === undefined) return null;
  if (me) return <NameForm label="내 이름" submit={me.name ? "바꾸기" : "정하기"} current={me.name} onSave={onRename} />;
  return (
    <div className={styles.guest}>
      <p>로그인하면 이름을 정하고 채팅할 수 있어요.</p>
      <button type="button" className={styles.button} onClick={onLogin}>로그인</button>
    </div>
  );
}

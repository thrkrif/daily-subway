import { Dialog } from "@/app/_ui/Dialog";
import ui from "@/app/_ui/ui.module.css";
import styles from "./member.module.css";

type Props = {
  /** 로그인하러 떠나기 직전에 부른다 */
  onStart?(): void;
  onClose(): void;
};

/** 카카오와 구글로 로그인. 페이지를 옮겨 가서 한다(API 2장). 버튼 모습은 두 회사의 안내를 따른다 */
export function LoginDialog({ onStart, onClose }: Props) {
  return (
    <Dialog title="로그인" onClose={onClose}>
      <p>이름을 정하고 채팅할 수 있어요. 이메일이나 프로필은 받지 않아요.</p>
      <div className={styles.providers}>
        <a className={styles.kakao} href="/oauth2/authorization/kakao" onClick={onStart}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="currentColor" d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.3-2.9c.5.1.9.1 1.4.1 5.5 0 10-3.5 10-7.8S17.5 3 12 3Z" />
          </svg>
          카카오 로그인
        </a>
        <a className={styles.google} href="/oauth2/authorization/google" onClick={onStart}>
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Google로 로그인
        </a>
      </div>
      <div className={styles.loginEnd}>
        <button type="button" className={ui.button} onClick={onClose}>닫기</button>
        {/* 타고 있는 지하철에서 내리지 않게 새 탭으로 연다 */}
        <a href="/privacy" target="_blank" rel="noopener">개인정보 처리방침<span className="visually-hidden"> (새 탭)</span></a>
      </div>
    </Dialog>
  );
}

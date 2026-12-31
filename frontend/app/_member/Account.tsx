import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Me } from "@/api/me";
import { Dialog } from "@/app/_ui/Dialog";
import ui from "@/app/_ui/ui.module.css";
import { LeaveDialog } from "./LeaveDialog";
import { LoginDialog } from "./LoginDialog";
import styles from "./member.module.css";
import { NameForm } from "./NameForm";
import { forgetRoom, rememberedRoom } from "./returning";
import { useMe } from "./useMe";

/** 첫 화면 위 막대의 로그인. 로그인하고 돌아온 뒤의 일도 여기서 한다(API 2장) */
export function Account() {
  const { me, ...actions } = useMe();
  // 로그인했는지 알기 전에는 버튼이 바뀌며 깜빡이지 않게 비워 둔다
  return me === undefined ? null : <Known me={me} {...actions} />;
}

type Props = {
  me: Me | null;
  rename(name: string): Promise<void>;
  signOut(): Promise<void>;
  quit(): Promise<void>;
};
type Open = "login" | "name" | "account" | "leave" | "left" | "failed" | "logoutFailed" | null;

function Known({ me, rename, signOut, quit }: Props) {
  const router = useRouter();
  const [result] = useState(() => new URLSearchParams(location.search).get("login"));
  const [room] = useState(rememberedRoom);
  const [open, setOpen] = useState<Open>(() => {
    if (result === "failed" || (result === "done" && !me)) return "failed";
    return result === "done" && !me?.name ? "name" : null;
  });
  const settled = result === "done" && open === null && me !== null;

  useEffect(() => {
    // 새로 고쳐도 안내가 다시 뜨지 않게 주소에서 지운다
    if (result) history.replaceState(history.state, "", location.pathname);
  }, [result]);

  useEffect(() => {
    if (!settled || !room) return;
    forgetRoom();
    router.replace(`/ride?line=${encodeURIComponent(room)}`);
  }, [settled, room, router]);

  const close = () => setOpen(null);

  return (
    <div className={styles.account}>
      {me ? (
        <>
          <button type="button" className={me.name ? styles.myName : ui.button} aria-haspopup="dialog" onClick={() => setOpen("account")}>{me.name ?? "이름 정하기"}</button>
          <button type="button" className={ui.button} onClick={() => signOut().catch(() => setOpen("logoutFailed"))}>로그아웃</button>
        </>
      ) : (
        <button type="button" className={ui.button} onClick={() => setOpen("login")}>로그인</button>
      )}

      {open === "login" && <LoginDialog onClose={close} />}
      {open === "name" && (
        <Dialog title="지하철에서 쓸 이름을 정해 주세요" onClose={close}>
          <p>같은 지하철에 탄 사람들에게 보여요. 언제든 바꿀 수 있어요.</p>
          <NameForm
            label="이름"
            submit="정하기"
            current={null}
            onSave={async (name) => {
              await rename(name);
              close();
            }}
          />
          <button type="button" className={styles.later} onClick={close}>나중에 정하기</button>
        </Dialog>
      )}
      {open === "account" && me && (
        <Dialog title="내 계정" onClose={close}>
          <NameForm
            label="지하철에서 쓰는 이름"
            submit={me.name ? "바꾸기" : "정하기"}
            current={me.name}
            onSave={async (name) => {
              await rename(name);
              close();
            }}
          />
          <div className={styles.accountEnd}>
            <button type="button" className={ui.button} onClick={close}>닫기</button>
            <button type="button" className={styles.later} onClick={() => setOpen("leave")}>탈퇴하기</button>
          </div>
        </Dialog>
      )}
      {open === "leave" && (
        <LeaveDialog
          onLeave={async () => {
            await quit();
            setOpen("left");
          }}
          onClose={close}
        />
      )}
      {open === "left" && (
        <Dialog title="탈퇴했어요" onClose={close}>
          <p>그동안 함께 타 주셔서 고마워요. 로그인하지 않아도 지하철은 탈 수 있어요.</p>
          <button type="button" className={ui.button} onClick={close}>닫기</button>
        </Dialog>
      )}
      {open === "failed" && (
        <Dialog title="로그인하지 못했어요" onClose={close}>
          <p>취소했거나 연결이 고르지 않았어요. 로그인하지 않아도 지하철은 탈 수 있어요.</p>
          <div className={ui.actions}>
            <button type="button" className={`${ui.button} ${ui.ink}`} onClick={() => setOpen("login")}>다시 로그인</button>
            {room && <button type="button" className={ui.button} onClick={() => router.push(`/ride?line=${encodeURIComponent(room)}`)}>타던 지하철로</button>}
            <button type="button" className={ui.button} onClick={close}>닫기</button>
          </div>
        </Dialog>
      )}
      {open === "logoutFailed" && (
        <Dialog title="로그아웃하지 못했어요" onClose={close}>
          <p>아직 로그인되어 있어요. 잠시 뒤에 다시 해 주세요.</p>
          <button type="button" className={ui.button} onClick={close}>닫기</button>
        </Dialog>
      )}
    </div>
  );
}

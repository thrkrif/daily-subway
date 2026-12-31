import { Dialog } from "@/app/_ui/Dialog";
import ui from "@/app/_ui/ui.module.css";

const REASONS = {
  takenOver: { title: "다른 곳에서 타고 있어요", text: "같은 지하철을 다른 탭이나 기기에서 열어, 여기서는 내렸어요.", again: "여기서 다시 타기" },
  full: { title: "지금은 자리가 없어요", text: "지하철이 가득 찼어요. 잠시 뒤에 다시 타 주세요.", again: "다시 타 보기" },
};
export type EndReason = keyof typeof REASONS;

/** 연결이 끝나 더 탈 수 없을 때 객차를 덮는 안내 */
export function RideEnded({ reason, onHome }: { reason: EndReason; onHome(): void }) {
  const { title, text, again } = REASONS[reason];
  return (
    <Dialog title={title} onClose={onHome}>
      <p>{text}</p>
      <div className={ui.actions}>
        <button type="button" className={`${ui.button} ${ui.ink}`} onClick={() => location.reload()}>{again}</button>
        <button type="button" className={ui.button} onClick={onHome}>첫 화면으로</button>
      </div>
    </Dialog>
  );
}

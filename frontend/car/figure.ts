import type { Look } from "./look";

/** 그릴 승객 한 명의 지금 모습. 프레임마다 값을 바꿔 쓴다 */
export type Figure = {
  readonly id: string;
  readonly look: Look;
  x: number;
  z: number;
  /** 바라보는 방향(라디안). 0 은 가까운 쪽 */
  facing: number;
  /** 0 은 섬, 1 은 앉음 */
  seated: number;
  /** 0 은 멈춤, 1 은 걸음 */
  walking: number;
  /** 걸음의 어디쯤인지(라디안) */
  stride: number;
};

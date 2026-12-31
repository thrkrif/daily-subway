/** 가장 빠를 때 레일 이음매 사이를 지나는 시간(초). 덜컹거림이 거슬리지 않게 실제보다 드물게 둔다 */
const JOINT = 5;
/** 가장 빠를 때 앞바퀴와 뒷바퀴, 앞 대차와 뒤 대차가 이음매를 밟는 간격(초) */
const AXLE = 14 / 60, BOGIE = 66 / 60;
/** 이보다 느리면 소리 내지 않는다 */
const QUIET_SPEED = 0.12;

/** `after` 초 뒤에 나는 바퀴 소리 */
export type Thump = { after: number; strength: number };

/** 달린 거리에 맞춰 이음매를 밟는 때를 알려 준다. 속도는 가장 빠를 때를 1 로 잰다 */
export function createJoints() {
  let travelled = 0, next = JOINT;
  return function advance(speed: number, dt: number): Thump[] {
    travelled += speed * dt;
    if (travelled < next) return [];
    next = travelled + JOINT;
    if (speed < QUIET_SPEED) return [];
    const strength = 0.08 + 0.2 * speed;
    const axle = Math.min(0.3, Math.max(0.08, AXLE / speed)), bogie = BOGIE / speed;
    return [
      { after: 0, strength: strength * 0.7 },
      { after: axle, strength },
      { after: bogie, strength: strength * 0.7 },
      { after: bogie + axle, strength },
    ];
  };
}

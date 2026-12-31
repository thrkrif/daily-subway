const mod = (n: number, size: number) => ((n % size) + size) % size;

/**
 * 선로를 따라 같은 간격으로 놓는 칸. 칸 번호만으로 무엇이 있을지 정하면 언제 지나가도 같은 풍경이다.
 *
 * 한 바퀴의 끝과 처음이 이어지도록, 간격을 조금 늘리거나 줄여 칸 수를 딱 맞춘다.
 */
export function createSlots(loopLength: number, gap: number, range: number) {
  const total = Math.round(loopLength / gap);
  const size = loopLength / total;
  return {
    size,
    /** 한 번에 보이는 칸 수 */
    count: Math.floor((2 * range) / size) + 1,
    /** 보이는 첫 칸과, 열차에서 그 칸까지의 거리 */
    at(track: number) {
      const first = Math.ceil((track - range) / size);
      return { first, offset: first * size - track };
    },
    indexOf: (slot: number) => mod(slot, total),
  };
}

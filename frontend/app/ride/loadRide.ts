/** 지하철 안 화면과 3D 라이브러리. 첫 화면에서 미리 불러 두면 탈 때 기다리지 않는다 */
export const loadRide = () => import("./RideScreen").then((m) => m.RideScreen);

package com.dailysubway.room.live;

/**
 * 방에 탄 승객 한 명. 다른 승객에게 보내는 모습 그대로다(API 5.2).
 *
 * @param publicId 비회원이면 {@code null}
 * @param seat 서 있으면 {@code null}
 */
record Passenger(String passengerId, String publicId, String name, double x, double y, int angle, Integer seat) {

    static Passenger guest(String passengerId, String name) {
        // 시안에서 처음 서는 자리
        return new Passenger(passengerId, null, name, 13, 9, 0, null);
    }

    Passenger movedTo(double x, double y, int angle) {
        return new Passenger(passengerId, publicId, name, x, y, angle, null);
    }

    Passenger seatedAt(int seat) {
        return new Passenger(passengerId, publicId, name, x, y, angle, seat);
    }
}

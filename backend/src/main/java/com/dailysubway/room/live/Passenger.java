package com.dailysubway.room.live;

/**
 * 방에 탄 승객 한 명. 다른 승객에게 보내는 모습 그대로다(API 5.2).
 *
 * @param publicId 비회원이면 {@code null}
 * @param seat 서 있으면 {@code null}
 * @param watching 창밖을 보는 중
 */
record Passenger(
        String passengerId,
        String publicId,
        String name,
        double x,
        double y,
        int angle,
        Integer seat,
        boolean watching) {

    Passenger renamed(String publicId, String name) {
        return new Passenger(passengerId, publicId, name, x, y, angle, seat, watching);
    }

    Passenger movedTo(double x, double y, int angle) {
        return new Passenger(passengerId, publicId, name, x, y, angle, null, watching);
    }

    Passenger seatedAt(int seat) {
        return new Passenger(passengerId, publicId, name, x, y, angle, seat, watching);
    }

    Passenger watching(boolean on) {
        return new Passenger(passengerId, publicId, name, x, y, angle, seat, on);
    }
}

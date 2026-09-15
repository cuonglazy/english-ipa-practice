package com.evolve.platform.attendance;

import org.springframework.stereotype.Component;

@Component
public class AttendanceRateCalculator {

    public Double calculate(long present, long absent, long late, long excused) {
        long eligibleMarked = present + absent + late + excused;
        if (eligibleMarked == 0) {
            return null;
        }
        return (double) (present + late) / eligibleMarked;
    }
}

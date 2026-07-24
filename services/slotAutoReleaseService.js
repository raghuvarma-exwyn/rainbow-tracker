const dayjs = require("dayjs");
const { Op } = require("sequelize");
const { doctor_session_slots } = require("../models");

module.exports = {

    async releaseExpiredBlockedSlots() {
        const now = dayjs();
        const payAtHospitalExpired = now.subtract(3, "minute").toDate();
        const onlineExpired = now.subtract(10, "minute").toDate();
        const [payReleased] = await doctor_session_slots.update(
            {
                booking_status: "FREE",
                booking_uid : null,
                blocked_at: null,
                payment_mode: null
            },
            {
                where: {
                    booking_status: "BLOCK",
                    payment_mode: "PAYATHOSPITAL",
                    blocked_at: { [Op.lte]: payAtHospitalExpired }
                }
            }
        );

        const [onlineReleased] = await doctor_session_slots.update(
            {
                booking_status: "FREE",
                booking_uid : null,
                blocked_at: null,
                payment_mode: null
            },
            {
                where: {
                    booking_status: "BLOCK",
                    payment_mode: "PayU",
                    blocked_at: { [Op.lte]: onlineExpired }
                }
            }
        );
        return {
            payReleased,
            onlineReleased,
            totalReleased: payReleased + onlineReleased
        };
    }

};
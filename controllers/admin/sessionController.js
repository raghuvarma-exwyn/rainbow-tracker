
const sessionService = require('../../services/admin/sessionService');

module.exports = {
    async createDoctorSessionWithSlots(req, res) {
        try {
            const result = await sessionService.createDoctorSessionWithSlots(req.body);

            return res.status(200).json({
                data: result,
                message: "Session & slots created successfully",
                status: 200,
                success: true
            });

        } catch (error) {
            console.log(error);
            return res.status(200).json({
                data: [],
                message: error.message || "Something went wrong",
                status: 200,
                success: false
            });
        }
    },
    async getAdhocAvailableTime(req, res) {
        try {
            const result = await sessionService.getDoctorHISTimings(req.body);

            return res.status(200).json({
                data: result,
                message: "Session & slots created successfully",
                status: 200,
                success: true
            });

        } catch (error) {
            console.log(error);
            return res.status(200).json({
                data: [],
                message: error.message || "Something went wrong",
                status: 200,
                success: false
            });
        }
    },
    async getDoctorSessionWithSlots(req, res) {
        try {
            const result = await sessionService.getDoctorSessions(req.body.doctor_id);
            return res.status(200).json({ data: result, message: "Session & slotss fetched successfully", status: 200, success: true });
        } catch (error) {

            return res.status(400).json({
                success: false,
                message: error.message
            });

        }
    },
    // ================= DELETE SESSION =================
    async deleteSession(req, res) {
        try {
            const sessionId = req.params.id;

            const result = await sessionService.deleteSession(sessionId);

            // ❌ If deletion not allowed
            if (!result.success) {
                return res.status(200).json({
                    data: [],
                    message: result.message,
                    status: 200,
                    success: false,
                });
            }

            // ✅ Success
            return res.status(200).json({
                data: [],
                message: result.message || "Session deleted successfully",
                status: 200,
                success: true,
            });

        } catch (err) {
            return res.status(500).json({
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
    // ================= DELETE SLOT =================
    async deleteSlot(req, res) {
        try {
            const slotId = req.params.id;

            await sessionService.deleteSlot(slotId);

            return res.status(200).json({
                data: [],
                message: 'Slot deleted successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                message: err.message,
                status: 500,
                success: false,
            });
        }
    }
}

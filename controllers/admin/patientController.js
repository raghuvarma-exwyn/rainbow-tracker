const patientService = require('../../services/admin/patientService');
const commonService = require('../../services/commonService');
const payuService = require('../../services/payuService');
const sequelize = require('../../models').sequelize;

module.exports = {
    // ================= LIST PATIENTS =================
    async getPatients(req, res) {
        try {
            const data = await patientService.getAllPatients(req.query);
            return res.status(200).json({
                data,
                message: 'Patients fetched successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
    //================== EXPORT PATIENTS ===================
    async exportPatients(req, res) {
        try {
            const { patientType, startDate, endDate } = req.query;

            const workbook = await patientService.exportPatientsToExcel({
                patientType,
                startDate,
                endDate
            });

            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );

            res.setHeader(
                "Content-Disposition",
                "attachment; filename=patients.xlsx"
            );

            await workbook.xlsx.write(res);
            res.end();

        } catch (error) {
            console.error("Excel Export Error:", error);

            return res.status(500).json({
                success: false,
                message: "Failed to export patients",
                error: error.message
            });
        }
    },
    // ================= GET PATIENT BY ID =================
    async getPatientById(req, res) {
        try {
            const data = await patientService.getPatientById(req.params.id);

            if (!data) {
                return res.status(404).json({
                    data: [],
                    message: 'Patient not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Patient fetched successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
    // ================= GET PATIENT BY MRN =================
    async getPatientByMRN(req, res) {
        try {
            const { mrn } = req.params;

            if (!mrn) {
                return res.status(400).json({
                    data: [],
                    message: 'MRN is required',
                    status: 400,
                    success: false,
                });
            }

            const data = await patientService.getPatientByMRN(mrn);

            if (!data) {
                return res.status(404).json({
                    data: [],
                    message: 'Patient not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Patient fetched successfully',
                status: 200,
                success: true,
            });

        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },

    // ================= SOFT DELETE PATIENT =================
    async deletePatient(req, res) {
        try {
            const data = await patientService.softDeletePatient(req.params.id);

            return res.status(200).json({
                data,
                message: 'Patient deleted successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    }
};

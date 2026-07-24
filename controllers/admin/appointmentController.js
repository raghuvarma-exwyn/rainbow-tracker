const appointmentService = require('../../services/admin/appointmentService');
const commonService = require('../../services/commonService');
const payuService = require('../../services/payuService');
const sequelize = require('../../models').sequelize;

module.exports = {
  // ================= LIST APPOINTMENTS =================
  async getAppointments(req, res) {
    try {
      const data = await appointmentService.getAppointments(req.query);
      return res.status(200).json({
        data,
        message: 'Appointments fetched successfully',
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
  //================== EXPORT APPOINTMENTS ===================
  async exportAppointments(req, res) {
    try {
      const { appointmentType, startDate, endDate } = req.query;

      const workbook = await appointmentService.exportAppointmentsToExcel(req.query);

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );

      res.setHeader(
        "Content-Disposition",
        "attachment; filename=appointments.xlsx"
      );

      await workbook.xlsx.write(res);
      res.end();

    } catch (error) {
      console.error("Excel Export Error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to export appointments",
        error: error.message
      });
    }
  },
  // ================= GET APPOINTMENT BY ID =================
  async getAppointmentById(req, res) {
    try {
      const data = await appointmentService.getAppointmentById(req.params.id);

      if (!data) {
        return res.status(404).json({
          data: [],
          message: 'Appointment not found',
          status: 404,
          success: false,
        });
      }

      return res.status(200).json({
        data,
        message: 'Appointment fetched successfully',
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

  // ================= SOFT DELETE APPOINTMENT =================
  async deleteAppointment(req, res) {
    try {
      const data = await appointmentService.softDeleteAppointment(req.params.id);

      return res.status(200).json({
        data,
        message: 'Appointment deleted successfully',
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
  // ================= Mobile App Transactions =================
  async getAllAppointmentPayments(req, res) {
    try {
      const data = await appointmentService.getAllAppointmentPayments(req.query);

      return res.status(200).json({
        data,
        message: 'Appointment Payments fetched successfully',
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
  async getAllPayuTransactions(req, res) {
    try {
      const {
        startDate,
        endDate,
        branchId,
      } = req.query;
      console.log(branchId);
      const payuCred = await commonService.getPayuCredentials(branchId, process.env.PAYU_ENV, "domestic");
      console.log(payuCred);
      paymentInfo = await payuService.getPayUTransactions({
        PAYU_KEY: payuCred.key,
        PAYU_SALT: payuCred.salt,
        PAYU_ENV: process.env.PAYU_ENV
      }, startDate, endDate);
      return res.status(200).json({
        data : paymentInfo,
        message: 'Appointment Payments fetched successfully',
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
};

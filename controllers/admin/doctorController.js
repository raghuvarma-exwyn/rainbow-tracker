const doctorService = require('../../services/admin/doctorService');
const sequelize = require('../../models').sequelize;

module.exports = {
  // ================= CREATE DOCTOR =================
  async createDoctor(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const {
        doctor,
        categories = [],
        specialities = [],
        branches = [],
      } = req.body;

      const createdDoctor = await doctorService.createDoctor(doctor, transaction);
      const did = createdDoctor.id;

      if (categories.length) {
        await doctorService.addDoctorCategories(
          categories.map(c => ({
            did,
            cid: c.cid,
            coe_id: c.coe_id,
            createdby: doctor.createdby,
          })),
          transaction
        );
      }

      if (specialities.length) {
        await doctorService.addDoctorSpecialities(
          specialities.map(s => ({
            did,
            sid: s.sid,
            speciality_id: s.speciality_id,
            createdby: doctor.createdby,
          })),
          transaction
        );
      }

      if (branches.length) {
        await doctorService.addDoctorBranches(
          branches.map(b => ({
            did,
            bid: b.bid,
            branch_id: b.branch_id,
            createdby: doctor.createdby,
          })),
          transaction
        );
      }

      await transaction.commit();

      return res.status(200).json({
        data: createdDoctor,
        message: 'Doctor created successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      await transaction.rollback();
      return res.status(500).json({
        data: [],
        message: err.message,
        status: 500,
        success: false,
      });
    }
  },
  // ================= UPDATE DOCTOR =================
  async updateDoctor(req, res) {
    try {
      const doctorId = req.params.id;
      const data = await doctorService.updateDoctor(doctorId, req.body,req.user.user);

      return res.status(200).json({
        data,
        message: 'Doctor updated successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      return res.status(500).json({
        data: [],
        message: err,
        status: 500,
        success: false,
      });
    }
  },
  // ================= LIST DOCTORS Ids =================
  async getDoctorIds(req, res) {
    try {
      const data = await doctorService.getDoctorIds(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  // ================= LIST DOCTORS =================
  async getDoctors(req, res) {
    try {
      const data = await doctorService.getDoctors(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  // ================= LIST SPECIALITY DOCTORS =================
  async getSpecialityDoctors(req, res) {
    try {
      const data = await doctorService.getSpecialityDoctors(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  async updateSpecialityDoctorOrder(req, res){
    try {
      const orders = req.body;
  
      if (!Array.isArray(orders) || orders.length === 0) {
        return res.status(200).json({
          data : [],
          message: 'Invalid payload',
          status: 200,
          success: false,
        });
      }
  
      await doctorService.updateOrder(orders);
  
      return res.status(200).json({
        data : [],
        message: 'Speciality order updated successfully',
        status: 200,
        success: true,
      });
    } catch (error) {
      return res.status(500).json({
        message: error,
        status: 500,
        success: false,
      });
    }
  },
  // ================= LIST PROTOCOL DOCTORS =================
  async getDoctorsProtocol(req, res) {
    try {
      const data = await doctorService.getDoctorsProtocol(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  // ================= PROTOCOL LOGS =================
  async getDoctorProtocolLogs(req, res) {
    try {
      const data = await doctorService.getDoctorProtocolLogs(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  // ================= EXPORT DOCTORS =================
  async exportDoctors(req, res) {
    try {
      const workbook = await doctorService.exportDoctorsExcel(req.query);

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
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },
  // ================= DOCTORS DROPDOWN =================
  async getDoctorsDropdown(req, res) {
    try {
      const data = await doctorService.getDoctorsDropdown(req.query);
      return res.status(200).json({
        data,
        message: 'Doctors fetched successfully',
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
  // ================= GET DOCTOR BY ID =================
  async getDoctorById(req, res) {
    try {
      const data = await doctorService.getDoctorById(req.params.id);

      if (!data) {
        return res.status(404).json({
          data: [],
          message: 'Doctor not found',
          status: 404,
          success: false,
        });
      }

      return res.status(200).json({
        data,
        message: 'Doctor fetched successfully',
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
  // ================= SOFT DELETE DOCTOR =================
  async deleteDoctor(req, res) {
    try {
      const data = await doctorService.softDeleteDoctor(req.params.id);

      return res.status(200).json({
        data,
        message: 'Doctor deleted successfully',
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

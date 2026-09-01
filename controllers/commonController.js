
const commonService = require('../services/commonService');
const { sendPushNotification } = require('../utils/pushNotification');
const User = require('../models').users;
const Patient = require('../models').patients;
const Appointment = require('../models').appointments;
const Doctor = require('../models').doctors;
const { generateJitsiToken } = require('../utils/jwt-utils');
const { sendWhatsappTemplate } = require("../services/whatsapp.service");
const TEMPLATES = require("../utils/constants/whatsappTemplates");
const { verify } = require('jsonwebtoken');
const { Op } = require("sequelize");
const dayjs = require("dayjs");
const pLimit = require("p-limit").default;
const limit = pLimit(5); // adjust
module.exports = {
  // ================= LIST SLIDERS =================
  async getSliders(req, res) {
    try {
      const data = await commonService.getSliders();

      return res.status(200).json({
        data,
        message: 'Sliders fetched successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      return res.status(404).json({
        message: err.message,
        status: 404,
        success: false,
      });
    }
  },
  async getBanners(req, res) {
    try {
      const data = await commonService.getBanners();

      return res.status(200).json({
        data,
        message: 'Banners fetched successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      return res.status(404).json({
        message: err.message,
        status: 404,
        success: false,
      });
    }
  },
  async getCategories(req, res) {
    try {
      const categories = await commonService.getCategories();
      if (categories.length == 0) {
        return res.status(404).json({ data: categories, message: "Categories not found", status: 404, success: false });
      }
      return res.status(200).json({ data: categories, message: "Categories fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getSpecialitiesByCategoryId(req, res) {
    try {
      const specialities = await commonService.getSpecialities(req.params.id, req.query.mrn);
      if (specialities.length == 0) {
        return res.status(404).json({ data: specialities, message: "Specialities not found", status: 404, success: false });
      }
      return res.status(200).json({ data: specialities, message: "Specialities fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getRegions(req, res) {
    try {
      const regions = await commonService.getRegions();
      if (regions.length == 0) {
        return res.status(404).json({ data: regions, message: "Regions not found", status: 404, success: false });
      }
      return res.status(200).json({ data: regions, message: "Regions fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getBranches(req, res) {
    try {
      const branches = await commonService.getBranches(req.params.id);
      if (branches.length == 0) {
        return res.status(404).json({ data: branches, message: "Branches not found", status: 404, success: false });
      }
      return res.status(200).json({ data: branches, message: "Branches fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },

  async getOrganisations(req, res) {
    try {
      const organisations = await commonService.getOrganisations(req.body);
      return res.status(200).json({ data: organisations, message: "Organisations fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getPatientVisits(req, res) {
    try {
      const patientVisits = await commonService.getPatientVisits(req.body);
      return res.status(200).json({ data: patientVisits, message: "Patient visits fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getFamilyDetails(req, res) {
    try {
      const familyDetails = await commonService.getFamilyDetails(req.body);
      return res.status(200).json({ data: familyDetails, message: "Family details fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async getConsultationFee(req, res) {
    try {
      const ConsultationFee = await commonService.getConsultationFee(req.body);
      return res.status(200).json({ data: ConsultationFee, message: "Fee details fetched successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async updateAppointmentChatStatus(req, res) {
    try {
      const chatStatus = await commonService.updateAppointmentChatStatus(req.body);
      return res.status(200).json({ data: chatStatus, message: "Chat status updated successfully", status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async userStatistics(req, res) {
    try {
      const statistics = await commonService.userStatistics(req.user);
      return res.status(200).json(statistics);
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async patientDashboardByMRN(req, res) {
    try {
      const result = await commonService.patientDashboardByMRN(req.body.mrn);
      return res.status(result.status).json(result);
    } catch (err) {
      console.error('Patient dashboard controller error:', err);
      return res.status(500).json({
        data: {},
        message: err.message,
        success: false,
        status: 500
      });
    }
  },
  async verifyVideoRoom(req, res) {
    try {
      const result = await commonService.verifyVideoRoom(req.body);

      return res.status(200).json({
        data: result,
        message: "Room verified successfully",
        success: true,
        status: 200
      });

    } catch (err) {
      return res.status(err.status || 500).json({
        data: {},
        message: err.message || "Room verification failed",
        success: false,
        status: err.status || 500
      });
    }
  },
  async addVideoCallLog(req, res) {
    try {
      const videoLog = await commonService.addVideoCallLog(req.body);
      return res.status(200).json(videoLog);
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async updateVideoCallLog(req, res) {
    try {
      const videoLog = await commonService.updateVideoCallLog(req.body);
      return res.status(200).json(videoLog);
    } catch (err) {
      return res.status(500).json({ data: [], message: err.message, status: 500, success: false });
    }
  },
  async sendPushNotification(req, res) {
    const existingUser = await User.findOne({ where: { mobile_no: req.body.mobileNumber } });
    const tokenArray = await commonService.getTokens(existingUser.id, 'patient');
    const fcmToken = tokenArray; //existingUser.device_id;
    const title = req.body.title;
    const body = req.body.message;
    const customData = { userId: '12345', screen: 'chat' };
    const customSound = 'critical';
    sendPushNotification(fcmToken, title, body, customData, customSound)
      .then(async result => {
        if (result.success) {
          const notification = await commonService.addNotification(existingUser.id, 'patient', title, body);
          return res.status(200).json({ data: [], message: result.response, status: 200, success: true });

        } else {
          return res.status(500).json({ data: [], message: result.error, status: 500, success: false });
        }
      });
  },

};

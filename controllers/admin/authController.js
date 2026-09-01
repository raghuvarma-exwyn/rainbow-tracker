const authService = require('../../services/admin/authService');
const { generateToken, generateJitsiToken } = require('../../utils/jwt-utils');
const express = require('express');
const router = express.Router();

module.exports = {
  async login(req, res) {
    try {
      const data = await authService.login(req.body);
      if (data.status == 200) {
        const userUpdate = await authService.updateFcmToken(req.body.email_id, req.body.fcmToken);
        
        const userData = userUpdate;
        if (userData?.user.reset_password == 1) {
          return res.status(200).json({ data: [], reset_password: userData?.user.reset_password, message: data.message, status: data.status, success: true });
        }
        //userData.role = "admin";
        const result = generateToken(userData);
        return res.status(200).json({ data: result, reset_password: data.reset_password, message: data.message, status: data.status, success: true });

      }
      return res.status(200).json({ data: [], message: data.message, status: 200, success: false });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async resetPassword(req, res) {
    try {
      const data = await authService.resetPassword(req.body);
      if (data.status == 200) {
        return res.status(200).json({ data: data.data, message: data.message, status: data.status, success: true });
      }
      return res.status(404).json({ data: [], message: data.message, status: 404, success: false });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async changePassword(req, res) {
    try {
      const data = await authService.changePassword(req.body);
      if (data.status == 200) {
        return res.status(200).json({ data: data.data, message: data.message, status: data.status, success: true });
      }
      return res.status(404).json({ data: [], message: data.message, status: 404, success: false });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  }
}

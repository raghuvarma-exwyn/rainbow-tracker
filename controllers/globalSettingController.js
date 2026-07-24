const globalSettingsService = require('../services/globalSettingService');
const express = require('express');
const router = express.Router();


module.exports = {

  async getGlobalSetting(req, res) {
    try {
      const data = await globalSettingsService.getGlobalValue();
      return res.status(200).json({
        data,
        message: 'Global setting found',
        status: 200,
        success: true
      });
    } catch (err) {
      return res.status(404).json({
        message: err.message,
        status: 404,
        success: false
      });
    }
  },
  async addGlobalSetting(req, res) {
    try {
      const data = await globalSettingsService.addGlobalValue(req.body);
      return res.status(200).json({
        data,
        message: 'Global setting found',
        status: 200,
        success: true
      });
    } catch (err) {
      return res.status(404).json({
        message: err.message,
        status: 404,
        success: false
      });
    }
  }
}

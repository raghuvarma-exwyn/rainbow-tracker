const masterService = require('../services/masterService');
const express = require('express');
const router = express.Router();

module.exports = {

  async syncMasters(req, res) {
    try {
      const msterData = await masterService.syncAll();
      
      return res.status(200).json(msterData);
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },

  async syncCOEs(req, res) {
    try {
      const categories = await masterService.syncCOEs();
      if (categories.length == 0) {
        return res.status(404).json({ data: categories, message: "Categories not found", status: 404, success: false });
      }
      return res.status(200).json({ data: categories, message: "Categories fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async syncSpecialities(req, res) {
    try {
      const specialities = await masterService.syncSpecialities();
      if (specialities.length == 0) {
        return res.status(404).json({ data: specialities, message: "Specialities not found", status: 404, success: false });
      }
      return res.status(200).json({ data: specialities, message: "Specialities fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async syncRegions(req, res) {
    try {
      const regions = await masterService.syncRegions();
      if (regions.length == 0) {
        return res.status(404).json({ data: regions, message: "Regions not found", status: 404, success: false });
      }
      return res.status(200).json({ data: regions, message: "Regions fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async syncBranchs(req, res) {
    try {
      const branches = await masterService.syncBranches();
      if (branches.length == 0) {
        return res.status(404).json({ data: branches, message: "Branches not found", status: 404, success: false });
      }
      return res.status(200).json({ data: branches, message: "Branches fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async syncOrganisations(req, res) {
    try {
      const organisations = await masterService.syncOrganisations();
      if (organisations.length == 0) {
        return res.status(404).json({ data: organisations, message: "Organisations not found", status: 404, success: false });
      }
      return res.status(200).json({ data: organisations, message: "Organisations fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  },
  async syncDoctors(req, res) {
    try {
      const doctors = await masterService.syncDoctors();
      if (doctors.length == 0) {
        return res.status(404).json({ data: doctors, message: "Doctors not found", status: 404, success: false });
      }
      return res.status(200).json({ data: doctors, message: "Doctors fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  }
}

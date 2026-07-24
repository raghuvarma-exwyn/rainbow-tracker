const express = require('express');
const globalSearchService = require('../services/globalSearch');
const router = express.Router();

module.exports = {

  async getSearchList(req, res) {
    try {
      const searchData = await globalSearchService.globalSearch(req.body.searchQuery,req.body.region_id,req.body.branch_id,);
      if (searchData.length == 0) {
        return res.status(404).json({ data: searchData, message: "Data not found", status: 404, success: false });
      }
      return res.status(200).json({ data: searchData, message: "Data fetched successfully", status: 200, success: true });
    } catch (error) {
      return res.status(500).json({ data: [], message: error.message, status: 500, success: false });
    }
  }
}

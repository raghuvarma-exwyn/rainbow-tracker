const branchService = require('../../services/admin/branchService');
const fs = require('fs');
const path = require('path');

const BRANCH_UPLOAD_DIR = 'uploads/branches';

/* ================= DELETE FILE HELPER ================= */
const deleteFileIfExists = (filePath) => {
  if (!filePath) return;

  const absolutePath = path.join(process.cwd(), filePath);

  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }
};

module.exports = {

  /* ================= GET ALL BRANCHES ================= */
  async getBranches(req, res) {
    try {
      const data = await branchService.getBranches(req.query);

      return res.status(200).json({
        data,
        message: 'Branches fetched successfully',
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

  /* ================= GET BY ID ================= */
  async getBranchById(req, res) {
    try {
      const id = req.params.id;

      const data = await branchService.getBranchById(id);

      if (!data) {
        return res.status(404).json({
          message: 'Branch not found',
          status: 404,
          success: false,
        });
      }

      return res.status(200).json({
        data,
        message: 'Branch found',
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

  /* ================= UPDATE BRANCH ================= */
  async updateBranch(req, res) {
    try {
      const id = req.params.id;

      // 1️⃣ Get existing data
      const existing = await branchService.getBranchById(id);

      if (!existing) {
        return res.status(404).json({
          message: 'Branch not found',
          status: 404,
          success: false,
        });
      }

      const payload = {
        category_id: req.body.category_id,
        coe_id: req.body.coe_id,
        name: req.body.name,
      
        // Branch Details
        branch_prefix: req.body.branch_prefix,
        branch_type: req.body.branch_type,
        contact_number: req.body.contact_number,
        email: req.body.email,
        address: req.body.address,
        about: req.body.about,
      
        // Statistics
        no_of_doctors: req.body.no_of_doctors,
        no_of_nurses: req.body.no_of_nurses,
        no_of_beds: req.body.no_of_beds,
        reg_fee: req.body.reg_fee,
      
        // Location
        map_link: req.body.map_link,
        latitude: req.body.latitude,
        longitude: req.body.longitude,
        walk_through: req.body.walk_through,
      
        status: req.body.status || "1",
      };

      /* ================= UPDATE ================= */
      const data = await branchService.updateBranch(id, payload);

      return res.status(200).json({
        data,
        message: 'Branch updated successfully',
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
  async updateBranchOrder(req, res){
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
  
      await branchService.updateOrder(orders);
  
      return res.status(200).json({
        data : [],
        message: 'Branch order updated successfully',
        status: 200,
        success: true,
      });
    } catch (error) {
      return res.status(500).json({
        message: error.message,
        status: 500,
        success: false,
      });
    }
  },
  /* ================= DELETE (OPTIONAL) ================= */
  async deleteBranch(req, res) {
    try {
      const id = req.params.id;

      const existing = await branchService.getBranchById(id);

      if (existing) {
        deleteFileIfExists(existing.icon_image);
        deleteFileIfExists(existing.banner_desktop_image);
        deleteFileIfExists(existing.banner_mobile_image);
        deleteFileIfExists(existing.description_image);
      }

      await branchService.deleteBranch(id);

      return res.status(200).json({
        data: [],
        message: 'Branch deleted successfully',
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

};
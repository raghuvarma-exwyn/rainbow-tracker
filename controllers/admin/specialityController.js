const specialityService = require('../../services/admin/specialityService');
const fs = require('fs');
const path = require('path');

const SPECIALITY_UPLOAD_DIR = 'uploads/specialities';

/* ================= DELETE FILE HELPER ================= */
const deleteFileIfExists = (filePath) => {
  if (!filePath) return;

  const absolutePath = path.join(process.cwd(), filePath);

  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }
};

module.exports = {

  /* ================= GET ALL SPECIALITIES ================= */
  async getSpecialities(req, res) {
    try {
      const data = await specialityService.getSpecialities(req.query);

      return res.status(200).json({
        data,
        message: 'Specialities fetched successfully',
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
  async getSpecialityById(req, res) {
    try {
      const id = req.params.id;

      const data = await specialityService.getSpecialityById(id);

      if (!data) {
        return res.status(404).json({
          message: 'Speciality not found',
          status: 404,
          success: false,
        });
      }

      return res.status(200).json({
        data,
        message: 'Speciality found',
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

  /* ================= UPDATE SPECIALITY ================= */
  async updateSpeciality(req, res) {
    try {
      const id = req.params.id;

      // 1️⃣ Get existing data
      const existing = await specialityService.getSpecialityById(id);

      if (!existing) {
        return res.status(404).json({
          message: 'Speciality not found',
          status: 404,
          success: false,
        });
      }

      const payload = {
        category_id: req.body.category_id,
        coe_id: req.body.coe_id,
        name: req.body.name,
        slug: req.body.slug,
        description: req.body.description,
        description_subtitle: req.body.description_subtitle,
        order_number: req.body.order_number,
        meta_title: req.body.meta_title,
        meta_description: req.body.meta_description,
        schema_headline: req.body.schema_headline,
        schema_name: req.body.schema_name,
        schema_description: req.body.schema_description,
        schema_keywords: req.body.schema_keywords,
        quick_link_text: req.body.quick_link_text,
        status: req.body.status || '1',
      };

      /* ================= IMAGE HANDLING ================= */

      // ICON IMAGE
      if (req.files?.icon_image?.[0]) {
        deleteFileIfExists(existing.icon_image);
        payload.icon_image = `${SPECIALITY_UPLOAD_DIR}/${req.files.icon_image[0].filename}`;
      }

      // BANNER DESKTOP
      if (req.files?.banner_desktop_image?.[0]) {
        deleteFileIfExists(existing.banner_desktop_image);
        payload.banner_desktop_image = `${SPECIALITY_UPLOAD_DIR}/${req.files.banner_desktop_image[0].filename}`;
      }

      // BANNER MOBILE
      if (req.files?.banner_mobile_image?.[0]) {
        deleteFileIfExists(existing.banner_mobile_image);
        payload.banner_mobile_image = `${SPECIALITY_UPLOAD_DIR}/${req.files.banner_mobile_image[0].filename}`;
      }

      // DESCRIPTION IMAGE
      if (req.files?.description_image?.[0]) {
        deleteFileIfExists(existing.description_image);
        payload.description_image = `${SPECIALITY_UPLOAD_DIR}/${req.files.description_image[0].filename}`;
      }

      /* ================= UPDATE ================= */
      const data = await specialityService.updateSpeciality(id, payload);

      return res.status(200).json({
        data,
        message: 'Speciality updated successfully',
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
  async updateSpecialityOrder(req, res){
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
  
      await specialityService.updateOrder(orders);
  
      return res.status(200).json({
        data : [],
        message: 'Speciality order updated successfully',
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
  async deleteSpeciality(req, res) {
    try {
      const id = req.params.id;

      const existing = await specialityService.getSpecialityById(id);

      if (existing) {
        deleteFileIfExists(existing.icon_image);
        deleteFileIfExists(existing.banner_desktop_image);
        deleteFileIfExists(existing.banner_mobile_image);
        deleteFileIfExists(existing.description_image);
      }

      await specialityService.deleteSpeciality(id);

      return res.status(200).json({
        data: [],
        message: 'Speciality deleted successfully',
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
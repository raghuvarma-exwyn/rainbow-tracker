const leadService = require('../../services/admin/leadService');
const ROLE_UPLOAD_DIR = 'uploads/leads';
const fs = require('fs');
const path = require('path');


module.exports = {
    // ================= LIST ROLES =================
    async getLeads(req, res) {
        try {
            const data = await leadService.getLeads(req.query);

            return res.status(200).json({
                data,
                message: 'Leads fetched successfully',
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
    }
};

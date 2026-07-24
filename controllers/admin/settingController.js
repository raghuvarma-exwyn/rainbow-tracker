const settingService = require('../../services/admin/settingService');
const SETTING_UPLOAD_DIR = 'uploads/settings';
const fs = require('fs');
const path = require('path');

const deleteFileIfExists = (filePath) => {
    if (!filePath) return;

    const absolutePath = path.join(process.cwd(), filePath);

    if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
    }
};

module.exports = {
    // ================= ADD SETTING =================
    async addSetting(req, res) {
        try {
            const data = await settingService.addSetting(req.body);
            return res.status(200).json({
                data,
                message: 'Setting added successfully',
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

    // ================= LIST SETTINGS =================
    async getSettings(req, res) {
        try {
            const data = await settingService.getSettings();

            return res.status(200).json({
                data,
                message: 'Settings fetched successfully',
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

    // ================= GET SETTING BY ID =================
    async getSettingById(req, res) {
        try {
            const settingId = req.params.id;
            const data = await settingService.getSettingById(settingId);

            if (!data) {
                return res.status(404).json({
                    message: 'Setting not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Setting found',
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

    // ================= UPDATE SETTING =================
    async updateSetting(req, res) {
        try {
            const settingId = req.params.id;

            // 1️⃣ Get existing setting (to know old images)
            const existingSetting = await settingService.getSettingById(settingId);

            if (!existingSetting) {
                return res.status(404).json({
                    message: 'Setting not found',
                    status: 404,
                    success: false,
                });
            }

            // 4️⃣ Update DB
            const data = await settingService.updateSetting(settingId, req.body);

            return res.status(200).json({
                data,
                message: 'Setting updated successfully',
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


    // ================= DELETE SETTING =================
    async deleteSetting(req, res) {
        try {
            const settingId = req.params.id;
            await settingService.deleteSetting(settingId);
            return res.status(200).json({
                data: [],
                message: 'Setting deleted successfully',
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

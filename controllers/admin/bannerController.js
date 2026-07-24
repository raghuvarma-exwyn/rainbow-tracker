const bannerService = require('../../services/admin/bannerService');
const BANNER_UPLOAD_DIR = 'uploads/banners';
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
    // ================= ADD BANNER =================
    async addBanner(req, res) {
        try {
            const payload = {
                title: req.body.title,
                sub_title: req.body.sub_title,
                mobile_image: req.files?.mobile_image?.[0]
                    ? `${BANNER_UPLOAD_DIR}/${req.files.mobile_image[0].filename}`
                    : null,
                desktop_image: req.files?.desktop_image?.[0]
                    ? `${BANNER_UPLOAD_DIR}/${req.files.desktop_image[0].filename}`
                    : null,
                status: req.body.status || 1,
            };

            const data = await bannerService.addBanner(payload);

            return res.status(200).json({
                data,
                message: 'Banner added successfully',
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

    // ================= LIST BANNERS =================
    async getBanners(req, res) {
        try {
            const data = await bannerService.getBanners();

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

    // ================= GET BANNER BY ID =================
    async getBannerById(req, res) {
        try {
            const bannerId = req.params.id;
            const data = await bannerService.getBannerById(bannerId);

            if (!data) {
                return res.status(404).json({
                    message: 'Banner not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Banner found',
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

    // ================= UPDATE BANNER =================
    async updateBanner(req, res) {
        try {
            const bannerId = req.params.id;

            // 1️⃣ Get existing banner (to know old images)
            const existingBanner = await bannerService.getBannerById(bannerId);

            if (!existingBanner) {
                return res.status(404).json({
                    message: 'Banner not found',
                    status: 404,
                    success: false,
                });
            }

            const payload = {
                coe_id: req.body.coe_id,
                title: req.body.title,
                sub_title: req.body.sub_title,
                status: req.body.status,
            };

            // 2️⃣ If new mobile image uploaded → delete old one
            if (req.files?.mobile_image?.[0]) {
                deleteFileIfExists(existingBanner.mobile_image);

                payload.mobile_image = `${BANNER_UPLOAD_DIR}/${req.files.mobile_image[0].filename}`;
            }

            // 3️⃣ If new desktop image uploaded → delete old one
            if (req.files?.desktop_image?.[0]) {
                deleteFileIfExists(existingBanner.desktop_image);

                payload.desktop_image = `${BANNER_UPLOAD_DIR}/${req.files.desktop_image[0].filename}`;
            }

            // 4️⃣ Update DB
            const data = await bannerService.updateBanner(bannerId, payload);

            return res.status(200).json({
                data,
                message: 'Banner updated successfully',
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


    // ================= DELETE BANNER =================
    async deleteBanner(req, res) {
        try {
            const bannerId = req.params.id;
            const banner = await bannerService.getBannerById(bannerId);

            if (banner) {
            deleteFileIfExists(banner.mobile_image);
            deleteFileIfExists(banner.desktop_image);
            }

            await bannerService.deleteBanner(bannerId);

            return res.status(200).json({
            data: [],
            message: 'Banner deleted successfully',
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

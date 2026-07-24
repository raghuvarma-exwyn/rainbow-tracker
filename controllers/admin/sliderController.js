const sliderService = require('../../services/admin/sliderService');
const SLIDER_UPLOAD_DIR = 'uploads/sliders';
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
    // ================= ADD SLIDER =================
    async addSlider(req, res) {
        try {
            const payload = {
                coe_id: req.body.coe_id,
                title: req.body.title,
                sub_title: req.body.sub_title,
                mobile_image: req.files?.mobile_image?.[0]
                    ? `${SLIDER_UPLOAD_DIR}/${req.files.mobile_image[0].filename}`
                    : null,
                desktop_image: req.files?.desktop_image?.[0]
                    ? `${SLIDER_UPLOAD_DIR}/${req.files.desktop_image[0].filename}`
                    : null,
                status: req.body.status || 1,
            };

            const data = await sliderService.addSlider(payload);

            return res.status(200).json({
                data,
                message: 'Slider added successfully',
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

    // ================= LIST SLIDERS =================
    async getSliders(req, res) {
        try {
            const data = await sliderService.getSliders();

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

    // ================= GET SLIDER BY ID =================
    async getSliderById(req, res) {
        try {
            const sliderId = req.params.id;
            const data = await sliderService.getSliderById(sliderId);

            if (!data) {
                return res.status(404).json({
                    message: 'Slider not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Slider found',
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

    // ================= UPDATE SLIDER =================
    async updateSlider(req, res) {
        try {
            const sliderId = req.params.id;

            // 1️⃣ Get existing slider (to know old images)
            const existingSlider = await sliderService.getSliderById(sliderId);

            if (!existingSlider) {
                return res.status(404).json({
                    message: 'Slider not found',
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
                deleteFileIfExists(existingSlider.mobile_image);

                payload.mobile_image = `${SLIDER_UPLOAD_DIR}/${req.files.mobile_image[0].filename}`;
            }

            // 3️⃣ If new desktop image uploaded → delete old one
            if (req.files?.desktop_image?.[0]) {
                deleteFileIfExists(existingSlider.desktop_image);

                payload.desktop_image = `${SLIDER_UPLOAD_DIR}/${req.files.desktop_image[0].filename}`;
            }

            // 4️⃣ Update DB
            const data = await sliderService.updateSlider(sliderId, payload);

            return res.status(200).json({
                data,
                message: 'Slider updated successfully',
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


    // ================= DELETE SLIDER =================
    async deleteSlider(req, res) {
        try {
            const sliderId = req.params.id;
            const slider = await sliderService.getSliderById(sliderId);

            if (slider) {
            deleteFileIfExists(slider.mobile_image);
            deleteFileIfExists(slider.desktop_image);
            }

            await sliderService.deleteSlider(sliderId);

            return res.status(200).json({
            data: [],
            message: 'Slider deleted successfully',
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

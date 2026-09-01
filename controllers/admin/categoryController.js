const categoryService = require('../../services/admin/cartegoryService');
const CATEGORY_UPLOAD_DIR = 'uploads/categories';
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
    // ================= ADD CATEGORY =================
    async addCategory(req, res) {
        try {
            const payload = {
                coe_id: req.body.coe_id,
                name: req.body.name,
                banner_desktop_image: req.files?.banner_desktop_image?.[0]
                    ? `${CATEGORY_UPLOAD_DIR}/${req.files.banner_desktop_image[0].filename}`
                    : null,
                banner_mobile_image: req.files?.banner_mobile_image?.[0]
                    ? `${CATEGORY_UPLOAD_DIR}/${req.files.banner_mobile_image[0].filename}`
                    : null,
                description: req.body.description,
                status: req.body.status || 1,
            };

            const data = await categoryService.addCategory(payload);

            return res.status(200).json({
                data,
                message: 'Category added successfully',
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

    // ================= LIST CATEGORIES =================
    async getCategories(req, res) {
        try {
            const data = await categoryService.getCategories();

            return res.status(200).json({
                data,
                message: 'Categories fetched successfully',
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

    // ================= GET CATEGORY BY ID =================
    async getCategoryById(req, res) {
        try {
            const categoryId = req.params.id;
            const data = await categoryService.getCategoryById(categoryId);

            if (!data) {
                return res.status(404).json({
                    message: 'Category not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Category found',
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

    // ================= UPDATE CATEGORY =================
    async updateCategory(req, res) {
        try {
            const categoryId = req.params.id;

            // 1️⃣ Get existing category (to know old images)
            const existingCategory = await categoryService.getCategoryById(categoryId);

            if (!existingCategory) {
                return res.status(404).json({
                    message: 'Category not found',
                    status: 404,
                    success: false,
                });
            }

            const payload = {
                name: req.body.name,
                description: req.body.description,
                status: req.body.status || 1,
            };

            // 2️⃣ If new mobile image uploaded → delete old one
            if (req.files?.banner_desktop_image?.[0]) {
                deleteFileIfExists(existingCategory.banner_desktop_image);

                payload.banner_desktop_image = `${CATEGORY_UPLOAD_DIR}/${req.files.banner_desktop_image[0].filename}`;
            }

            // 3️⃣ If new desktop image uploaded → delete old one
            if (req.files?.banner_mobile_image?.[0]) {
                deleteFileIfExists(existingCategory.banner_mobile_image);

                payload.banner_mobile_image = `${CATEGORY_UPLOAD_DIR}/${req.files.banner_mobile_image[0].filename}`;
            }

            // 4️⃣ Update DB
            const data = await categoryService.updateCategory(categoryId, payload);

            return res.status(200).json({
                data,
                message: 'Category updated successfully',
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


    // ================= DELETE CATEGORY =================
    async deleteCategory(req, res) {
        try {
            const categoryId = req.params.id;
            const category = await categoryService.getCategoryById(categoryId);

            if (category) {
            deleteFileIfExists(category.mobile_image);
            deleteFileIfExists(category.desktop_image);
            }

            await categoryService.deleteCategory(categoryId);

            return res.status(200).json({
            data: [],
            message: 'Category deleted successfully',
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

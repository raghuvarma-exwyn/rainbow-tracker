const Category = require('../../models').categories;

// ================= ADD CATEGORY =================
exports.addCategory = async (payload) => {
    try {
        const newCategory = await Category.create({
            coe_id: payload.coe_id,
            UID: payload.UID,
            name: payload.name,
            banner_desktop_image: payload.banner_desktop_image,
            banner_mobile_image: payload.banner_mobile_image,
            description: payload.description,
            status: payload.status ?? 1,
            createdby: '',
        });

        return newCategory;
    } catch (error) {
        console.error('Error creating category:', error.message);
        throw error;
    }
};

// ================= GET ALL CATEGORIES =================
exports.getCategories = async () => {
    try {
        const categories = await Category.findAll({
            attributes: [
                'id',
                'coe_id',
                'name',
                'banner_desktop_image',
                'banner_mobile_image',
                'description',
                'status',
                'createdAt',
            ],
            where : {
                isDeleted : 0
            },
            order: [['createdAt', 'DESC']],
        });

        return categories;
    } catch (error) {
        console.error('Error fetching categories:', error.message);
        throw error;
    }
};

// ================= GET CATEGORY BY ID =================
exports.getCategoryById = async (categoryId) => {
    try {
        const category = await Category.findOne({
            where: { id: categoryId },
        });

        return category;
    } catch (error) {
        console.error('Error fetching category by id:', error.message);
        throw error;
    }
};

// ================= UPDATE CATEGORY =================
exports.updateCategory = async (categoryId, payload) => {
    try {
        await Category.update(
            {
                name: payload.name,
                banner_mobile_image: payload.banner_mobile_image,
                description: payload.description,
                updatedby: '',
            },
            {
                where: { id: categoryId },
            }
        );

        return await Category.findOne({ where: { id: categoryId } });
    } catch (error) {
        console.error('Error updating category:', error.message);
        throw error;
    }
};

// ================= DELETE CATEGORY =================
exports.deleteCategory = async (categoryId) => {
    try {
        await Category.update(
            {
                isDeleted: 1
            },
            {
                where: { id: categoryId },
            });

        return true;
    } catch (error) {
        console.error('Error deleting category:', error.message);
        throw error;
    }
};

const Banner = require('../../models').banners;

// ================= ADD BANNER =================
exports.addBanner = async (payload) => {
    try {
        const newBanner = await Banner.create({
            title: payload.title,
            sub_title: payload.sub_title,
            mobile_image: payload.mobile_image,
            desktop_image: payload.desktop_image,
            status: payload.status ?? 1,
            createdby: '',
        });

        return newBanner;
    } catch (error) {
        console.error('Error creating banner:', error.message);
        throw error;
    }
};

// ================= GET ALL BANNERS =================
exports.getBanners = async () => {
    try {
        const banners = await Banner.findAll({
            attributes: [
                'id',
                'title',
                'sub_title',
                'mobile_image',
                'desktop_image',
                'status',
                'createdAt',
            ],
            where : {
                isDeleted : 0
            },
            order: [['createdAt', 'DESC']],
        });

        return banners;
    } catch (error) {
        console.error('Error fetching banners:', error.message);
        throw error;
    }
};

// ================= GET BANNER BY ID =================
exports.getBannerById = async (bannerId) => {
    try {
        const banner = await Banner.findOne({
            where: { id: bannerId },
        });

        return banner;
    } catch (error) {
        console.error('Error fetching banner by id:', error.message);
        throw error;
    }
};

// ================= UPDATE BANNER =================
exports.updateBanner = async (bannerId, payload) => {
    try {
        await Banner.update(
            {
                coe_id: payload.coe_id,
                title: payload.title,
                sub_title: payload.sub_title,
                mobile_image: payload.mobile_image,
                desktop_image: payload.desktop_image,
                status: payload.status,
            },
            {
                where: { id: bannerId },
            }
        );

        return await Banner.findOne({ where: { id: bannerId } });
    } catch (error) {
        console.error('Error updating banner:', error.message);
        throw error;
    }
};

// ================= DELETE BANNER =================
exports.deleteBanner = async (bannerId) => {
    try {
        await Banner.update(
            {
                isDeleted: 1
            },
            {
                where: { id: bannerId },
            });

        return true;
    } catch (error) {
        console.error('Error deleting banner:', error.message);
        throw error;
    }
};

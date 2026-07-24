const Slider = require('../../models').sliders;

// ================= ADD SLIDER =================
exports.addSlider = async (payload) => {
    try {
        const newSlider = await Slider.create({
            coe_id: payload.coe_id,
            title: payload.title,
            sub_title: payload.sub_title,
            mobile_image: payload.mobile_image,
            desktop_image: payload.desktop_image,
            status: payload.status ?? 1,
            createdby: '',
        });

        return newSlider;
    } catch (error) {
        console.error('Error creating slider:', error.message);
        throw error;
    }
};

// ================= GET ALL SLIDERS =================
exports.getSliders = async () => {
    try {
        const sliders = await Slider.findAll({
            attributes: [
                'id',
                'coe_id',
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

        return sliders;
    } catch (error) {
        console.error('Error fetching sliders:', error.message);
        throw error;
    }
};

// ================= GET SLIDER BY ID =================
exports.getSliderById = async (sliderId) => {
    try {
        const slider = await Slider.findOne({
            where: { id: sliderId },
        });

        return slider;
    } catch (error) {
        console.error('Error fetching slider by id:', error.message);
        throw error;
    }
};

// ================= UPDATE SLIDER =================
exports.updateSlider = async (sliderId, payload) => {
    try {
        await Slider.update(
            {
                coe_id: payload.coe_id,
                title: payload.title,
                sub_title: payload.sub_title,
                mobile_image: payload.mobile_image,
                desktop_image: payload.desktop_image,
                status: payload.status,
            },
            {
                where: { id: sliderId },
            }
        );

        return await Slider.findOne({ where: { id: sliderId } });
    } catch (error) {
        console.error('Error updating slider:', error.message);
        throw error;
    }
};

// ================= DELETE SLIDER =================
exports.deleteSlider = async (sliderId) => {
    try {
        await Slider.update(
            {
                isDeleted: 1
            },
            {
                where: { id: sliderId },
            });

        return true;
    } catch (error) {
        console.error('Error deleting slider:', error.message);
        throw error;
    }
};

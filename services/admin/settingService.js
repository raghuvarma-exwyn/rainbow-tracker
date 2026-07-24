const Setting = require('../../models').globalSettings;

// ================= ADD SETTING =================
exports.addSetting = async (payload) => {
    try {
        const newSetting = await Setting.create({
            key: payload.key,
            value: payload.value,
            description: payload.description || '',
            data_type: payload.data_type || 'text',
            createdby: payload.createdby || 'admin',
            updatedby: payload.updatedby || payload.createdby
        });

        return newSetting;
    } catch (error) {
        console.error('Error creating setting:', error.message);
        throw error;
    }
};

// ================= GET ALL SETTINGS =================
exports.getSettings = async () => {
    try {
        const settings = await Setting.findAll({
            attributes: [
                'id',
                'key',
                'value',
                'description',
                'data_type',
                'createdby',
                'createdAt',
            ],
            where : {
                isDeleted : 0
            },
            order: [['createdAt', 'DESC']],
        });

        return settings;
    } catch (error) {
        console.error('Error fetching settings:', error.message);
        throw error;
    }
};

// ================= GET SETTING BY ID =================
exports.getSettingById = async (settingId) => {
    try {
        const setting = await Setting.findOne({
            where: { id: settingId },
        });

        return setting;
    } catch (error) {
        console.error('Error fetching setting by id:', error.message);
        throw error;
    }
};

// ================= UPDATE SETTING =================
exports.updateSetting = async (settingId, payload) => {
    try {
        await Setting.update(
            {
                key: payload.key,
                value: payload.value,
                description: payload.description || '',
                data_type: payload.data_type || 'text',
            },
            {
                where: { id: settingId },
            }
        );

        return await Setting.findOne({ where: { id: settingId } });
    } catch (error) {
        console.error('Error updating setting:', error.message);
        throw error;
    }
};

// ================= DELETE SETTING =================
exports.deleteSetting = async (settingId) => {
    try {
        await Setting.update(
            {
                isDeleted: 1
            },
            {
                where: { id: settingId },
            });

        return true;
    } catch (error) {
        console.error('Error deleting setting:', error.message);
        throw error;
    }
};

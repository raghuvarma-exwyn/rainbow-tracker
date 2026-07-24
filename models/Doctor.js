'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class Doctor extends Model {
        static associate(models) {
            // define association here
            Doctor.hasMany(models.doctor_categories, { foreignKey: 'did', sourceKey: 'id', as: "doctor_categories" });
            Doctor.hasMany(models.doctor_specialities, { foreignKey: 'did', sourceKey: 'id', as: "doctor_specialities" });
            Doctor.hasMany(models.doctor_branches, { foreignKey: 'did', sourceKey: 'id', as: "doctor_branches" });
            Doctor.hasMany(models.fcm_tokens, { foreignKey: 'user_id', sourceKey: 'new_doctor_UID', as: 'fcm_tokens' });
            Doctor.hasMany(models.doctor_branch_configuration_history, {
                foreignKey: "doctor_id",
                as: "branch_config_history"
            });
            Doctor.hasMany(models.doctor_branch_speciality_fees,
                {
                    foreignKey: "doctor_id",
                    sourceKey: "id",
                    as: "doctor_branch_speciality_fees"
                }
            );
        }
    }

    Doctor.init({
        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            unique: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        email: {
            type: DataTypes.STRING,
            allowNull: true
        },
        designation: {
            type: DataTypes.STRING,
            allowNull: true
        },
        qualification: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        experience: {
            type: DataTypes.STRING,
            allowNull: true
        },
        short_info: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        long_info: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        publications: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        small_image: {
            type: DataTypes.STRING,
            allowNull: true
        },

        large_image: {
            type: DataTypes.STRING,
            allowNull: true
        },
        doctor_UID: {
            type: DataTypes.STRING,
            allowNull: true
        },
        new_doctor_UID: {
            type: DataTypes.STRING,
            allowNull: true
        },
        languages: {
            type: DataTypes.STRING,
            allowNull: true
        },
        order_number: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        physical_consultation_fee: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        video_consultation_fee: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        canonical: {
            type: DataTypes.STRING,
            allowNull: true
        },
        position: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        faq_practice: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        faq_appointment: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        faq_education: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        faq_specialized: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        faq_experience: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        faq_services: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        pay_now: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        pay_hospital: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        show_pc_fee: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        notice: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        available_time: {
            type: DataTypes.STRING,
            allowNull: true
        },
        special_instructions: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        password: {
            type: DataTypes.STRING,
            allowNull: true
        },
        mpin: {
            type: DataTypes.STRING,
            allowNull: true
        },
        fcm_token: {
            type: DataTypes.STRING,
            allowNull: true
        },
        status: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 1
        },
        isCustomFeeRequired : {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },
        isAdhocActive: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },
        ip_address: {
            type: DataTypes.STRING(45),
            allowNull: true
        },
        browser: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        os: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        device_type: {
            type: DataTypes.STRING(30),
            allowNull: true
        },
        timezone: {
            type: DataTypes.STRING(50),
            allowNull: true
        },
        screen_resolution: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        createdby: {
            type: DataTypes.STRING,
            allowNull: false
        },
        updatedby: {
            type: DataTypes.STRING
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        updatedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        isDeleted: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        }
    }, {
        sequelize,
        modelName: 'doctors',
        freezeTableName: true,
        schema: 'masters'
    });

    return Doctor;
};

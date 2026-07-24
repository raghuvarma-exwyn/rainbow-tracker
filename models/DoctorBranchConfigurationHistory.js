'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class DoctorBranchConfigurationHistory extends Model {
        /**
         * Helper method for defining associations.
         * This method is not a part of Sequelize lifecycle.
         * The `models/index` file will call this method automatically.
         */
        static associate(models) {
            // define association here
            DoctorBranchConfigurationHistory.belongsTo(models.doctors, {
                foreignKey: "doctor_id",
                as: "doctor"
            });         
            DoctorBranchConfigurationHistory.belongsTo(models.doctor_branches, {
                foreignKey: "doctor_branch_id",
                as: "doctor_branch"
            });
            DoctorBranchConfigurationHistory.belongsTo(models.branches, {
                foreignKey: "branch_id",
                as: "branch"
            });
        }
    }
    DoctorBranchConfigurationHistory.init({
        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        doctor_branch_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        branch_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        schedules: {
            type: DataTypes.JSONB,
            allowNull: true,
        },
    
        is_walkin: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        },
    
        walkin_timing: DataTypes.STRING,
    
        specific_protocol: DataTypes.TEXT,
    
        is_free_followup: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        },
        // New Fields
        followup_validity: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        same_specialization_followup: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },

        different_unit_followup: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },
        free_followup_protocol: DataTypes.TEXT,
        physical_consultation_charges: {
            type: DataTypes.DECIMAL(10,2)
        },
        video_consultation_charges: {
            type: DataTypes.DECIMAL(10,2)
        },
        consultation_charges: {
            type: DataTypes.DECIMAL(10,2)
        },
    
        effective_from: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
    
        effective_to: DataTypes.DATE,
    
        is_current: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        },
    
        createdby: DataTypes.STRING,
        updatedby: DataTypes.STRING,
        isDeleted: {
            type: DataTypes.INTEGER,
            defaultValue: 0
        }
    }, {
        sequelize,
        modelName: "doctor_branch_configuration_history",
        freezeTableName: true,
        schema: "masters"
    });
    return DoctorBranchConfigurationHistory;
};
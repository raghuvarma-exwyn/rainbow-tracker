'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class DoctorBranch extends Model {
        /**
         * Helper method for defining associations.
         * This method is not a part of Sequelize lifecycle.
         * The `models/index` file will call this method automatically.
         */
        static associate(models) {
            // define association here
            DoctorBranch.hasOne(models.branches, {
                foreignKey: 'id',
                sourceKey: 'bid',
                as: 'branch', 
            });
            DoctorBranch.belongsTo(models.doctors, {
                foreignKey: "did",
                targetKey: "id",
                as: "doctor"
            });
            DoctorBranch.hasOne(models.doctor_branch_configuration_history, {
                foreignKey: "doctor_branch_id",
                as: "configuration_history",
                scope: {
                    is_current: true,
                    isDeleted: 0
                }
            });
        }
    }
    DoctorBranch.init({
        did: { 
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        bid: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        branch_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        UID: {
            type: DataTypes.STRING,
            allowNull: true 
        },
        display_order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },
        status: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 1,
        },
        createdby: {
            type: DataTypes.STRING,
            allowNull: false
        },
        updatedby: {
            type: DataTypes.STRING
            // allowNull defaults to true
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        updatedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        isDeleted: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        }
    }, {
        sequelize,
        modelName: 'doctor_branches',
        freezeTableName: true, // This will ensure the table name is exactly as defined
        schema: 'masters' // This will ensure the table is created in the 'masters' schema
    });
    return DoctorBranch;
};
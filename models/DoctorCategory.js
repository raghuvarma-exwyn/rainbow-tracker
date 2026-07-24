'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class DoctorCategory extends Model {
        /**
         * Helper method for defining associations.
         * This method is not a part of Sequelize lifecycle.
         * The `models/index` file will call this method automatically.
         */
        static associate(models) {
            // define association here
            DoctorCategory.hasOne(models.categories, {
                foreignKey: 'id',
                sourceKey: 'cid',
                as: 'category', 
            });
        }
    }
    DoctorCategory.init({
        did: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        cid: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        coe_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        UID: {
            type: DataTypes.STRING,
            allowNull: true 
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
        modelName: 'doctor_categories',
        freezeTableName: true, // This will ensure the table name is exactly as defined
        schema: 'masters' // This will ensure the table is created in the 'masters' schema
    });
    return DoctorCategory;
};
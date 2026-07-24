'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class DoctorSpeciality extends Model {
        /**
         * Helper method for defining associations.
         * This method is not a part of Sequelize lifecycle.
         * The `models/index` file will call this method automatically.
         */
        static associate(models) {
            // define association here
            DoctorSpeciality.hasOne(models.specialities, {
                foreignKey: 'id',
                sourceKey: 'sid',
                as: 'speciality', 
            });
            DoctorSpeciality.belongsTo(models.doctors, {
                foreignKey: "did",
                targetKey: "id",
                as: "doctor"
            });
        }
    }
    DoctorSpeciality.init({
        did: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        sid: {
            type: DataTypes.INTEGER,
            allowNull: false, 
        },
        speciality_id: {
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
        modelName: 'doctor_specialities',
        freezeTableName: true, // This will ensure the table name is exactly as defined
        schema: 'masters' // This will ensure the table is created in the 'masters' schema
    });
    return DoctorSpeciality;
};
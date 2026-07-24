'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class DoctorBranchSpecialityFees extends Model {

        static associate(models) {

            DoctorBranchSpecialityFees.hasOne(
                models.specialities,
                {
                    foreignKey: "id",
                    sourceKey: "speciality_id",
                    as: "speciality"
                }
            );

            DoctorBranchSpecialityFees.hasOne(
                models.branches,
                {
                    foreignKey: "id",
                    sourceKey: "branch_id",
                    as: "branch"
                }
            );
        }
    }

    DoctorBranchSpecialityFees.init({

        doctor_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        branch_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        organisation_uid: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        orgcode: {
            type: DataTypes.STRING,
            allowNull: false
        },
        speciality_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        physical_consultation_fee: {
            type: DataTypes.INTEGER,
            defaultValue: 0
        },

        video_consultation_fee: {
            type: DataTypes.INTEGER,
            defaultValue: 0
        },
        status: {
            type: DataTypes.INTEGER,
            defaultValue: 1
        }

    }, {
        sequelize,
        modelName:
          "doctor_branch_speciality_fees",

        freezeTableName: true,
        schema: "masters",
        indexes: [
            {
                unique: true,
                name: "uq_doctor_branch_speciality",
                fields: [
                "doctor_id",
                "organisation_uid",
                "orgcode",
                "speciality_id"
                ]
            }
        ]
      });

    return DoctorBranchSpecialityFees;
};
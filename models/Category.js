'use strict';

const {

    Model

} = require('sequelize');

module.exports = (sequelize, DataTypes) => {

    class Category extends Model {

        static associate(models) {

            // COE categories — separate from tracker metric_categories

        }

    }

    Category.init({

        coe_id: {

            type: DataTypes.INTEGER,

            allowNull: false,

            unique: true

        },

        UID: {

            type: DataTypes.STRING,

            allowNull: true

        },

        name: {

            type: DataTypes.STRING,

            allowNull: false

        },

        banner_desktop_image: {

            type: DataTypes.STRING,

            allowNull: true

        },

        banner_mobile_image: {

            type: DataTypes.STRING,

            allowNull: true

        },

        description: {

            type: DataTypes.TEXT,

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

        modelName: 'categories',

        freezeTableName: true,

        schema: 'masters'

    });

    return Category;

};


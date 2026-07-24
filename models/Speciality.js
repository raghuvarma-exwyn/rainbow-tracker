'use strict';
const {
    Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    class Speciality extends Model {
        /**
         * Helper method for defining associations.
         * This method is not a part of Sequelize lifecycle.
         * The `models/index` file will call this method automatically.
         */
        static associate(models) {
            // define association here
            Speciality.belongsTo(models.categories, {
                foreignKey: 'category_id',
                as: 'category',
            });
        }
    }
    Speciality.init({
        category_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        coe_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        speciality_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            unique: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        slug: {
            type: DataTypes.STRING
        },
        icon_image: {
            type: DataTypes.STRING
        },
        icon_image_alt: {
            type: DataTypes.STRING
        },
        banner_desktop_image: {
            type: DataTypes.STRING
        },
        banner_desktop_image_alt: {
            type: DataTypes.STRING
        },
        banner_mobile_image: {
            type: DataTypes.STRING
        },
        banner_mobile_image_alt: {
            type: DataTypes.STRING
        },
        banner_title: {
            type: DataTypes.STRING
        },
        description: {
            type: DataTypes.TEXT
        },
        description_image: {
            type: DataTypes.STRING
        },
        description_image_alt: {
            type: DataTypes.STRING
        },
        description_subtitle: {
            type: DataTypes.STRING
        },
        order_number: {
            type: DataTypes.INTEGER
        },
        meta_title: {
            type: DataTypes.STRING
        },
        meta_description: {
            type: DataTypes.TEXT
        },
        UID: {
            type: DataTypes.STRING
        },
        paragraph: {
            type: DataTypes.TEXT
        },
        schema_headline: {
            type: DataTypes.STRING
        },
        schema_name: {
            type: DataTypes.STRING
        },
        schema_description: {
            type: DataTypes.TEXT
        },
        schema_image: {
            type: DataTypes.STRING
        },
        schema_keywords: {
            type: DataTypes.TEXT
        },
        quick_link_text: {
            type: DataTypes.STRING
        },
        status: {
            type: DataTypes.STRING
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
        modelName: 'specialities',
        freezeTableName: true, // This will ensure the table name is exactly as defined
        schema: 'masters' // This will ensure the table is created in the 'masters' schema
    });
    return Speciality;
};
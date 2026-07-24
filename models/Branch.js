'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Branch extends Model {
        static associate(models) {
            // define association here
            Branch.belongsTo(models.regions, {
                foreignKey: 'rid',
                as: 'region',
            });
            Branch.hasOne(models.organisations, {
                foreignKey: 'organisationid',
                sourceKey: 'UID',
                as: 'organisation',
            });
            // ✅ MANY-TO-MANY (IMPORTANT)
            Branch.belongsToMany(models.users, {
                through: models.user_branches,
                foreignKey: 'branch_id',
                otherKey: 'user_id',
                as: 'users'
            });
            Branch.belongsToMany(models.metrics, {
                through: models.metric_branches,
                foreignKey: 'branch_id',
                otherKey: 'metric_id',
                as: 'metrics',
            });
            Branch.hasMany(models.targets, { foreignKey: 'branch_id', as: 'targets' });
            Branch.hasMany(models.daily_entries, { foreignKey: 'branch_id', as: 'entries' });
        }
    }

    Branch.init({
        branch_id: {
            type: DataTypes.INTEGER,
            unique: true
        },
        rid: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        branch_prefix: {
            type: DataTypes.STRING,
            allowNull: true
        },
        branch_type: {
            type: DataTypes.STRING,
            allowNull: false
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        region_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        contact_number: {
            type: DataTypes.STRING,
            allowNull: true
        },
        address: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        email: {
            type: DataTypes.STRING,
            allowNull: true
        },
        desktop_image: {
            type: DataTypes.STRING,
            allowNull: true
        },
        mobile_image: {
            type: DataTypes.STRING,
            allowNull: true
        },
        banner_desktop_image: {
            type: DataTypes.STRING,
            allowNull: true
        },
        banner_mobile_image: {
            type: DataTypes.STRING,
            allowNull: true
        },
        banner_title: {
            type: DataTypes.STRING,
            allowNull: true
        },
        banner_subtitle: {
            type: DataTypes.STRING,
            allowNull: true
        },
        about: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        no_of_doctors: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        no_of_nurses: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        no_of_beds: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        reg_fee: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },
        walk_through: {
            type: DataTypes.STRING,
            allowNull: true
        },
        UID: {
            type: DataTypes.INTEGER,
        },
        map_link: {
            type: DataTypes.STRING,
            allowNull: true
        },
        longitude: {
            type: DataTypes.STRING,
            allowNull: true
        },
        latitude: {
            type: DataTypes.STRING,
            allowNull: true
        },
        status: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 1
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
        },

        // 🧾 PayU Configuration (JSONB)
        payu_config: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Stores PayU keys for domestic/international and sandbox/live modes',
            defaultValue: {
                domestic: {
                    sandbox: { key: '', salt: '' },
                    live: { key: '', salt: '' }
                },
                international: {
                    sandbox: { key: '', salt: '' },
                    live: { key: '', salt: '' }
                }
            }
        },

        // 🧭 Active environment & payment type
        default_payment_env: {
            type: DataTypes.ENUM('sandbox', 'live'),
            allowNull: false,
            defaultValue: 'sandbox'
        },
        default_payment_type: {
            type: DataTypes.ENUM('domestic', 'international'),
            allowNull: false,
            defaultValue: 'domestic'
        }

    }, {
        sequelize,
        modelName: 'branches',
        freezeTableName: true,
        schema: 'masters'
    });

    return Branch;
};

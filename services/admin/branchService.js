const Branch = require('../../models').branches;
const Category = require('../../models').categories;
const Region = require("../../models").regions;
const Organisation = require("../../models").organisations;
const { sequelize } = require("../../models");
const { Op, fn, col, where, literal } = require("sequelize");
/* ================= ADD BRANCH ================= */
exports.addBranch = async (payload) => {
  try {
    const newBranch = await Branch.create({
        branch_id: payload.branch_id,
        rid: payload.rid,
        region_id: payload.region_id,
        branch_prefix: payload.branch_prefix,
        name: payload.name,
        contact_number: payload.contact_number,
        address: payload.address,
        email: payload.email,
    
        desktop_image: payload.desktop_image,
        mobile_image: payload.mobile_image,
    
        banner_desktop_image: payload.banner_desktop_image,
        banner_mobile_image: payload.banner_mobile_image,
        banner_title: payload.banner_title,
        banner_subtitle: payload.banner_subtitle,
    
        about: payload.about,
    
        no_of_doctors: payload.no_of_doctors,
        no_of_nurses: payload.no_of_nurses,
        no_of_beds: payload.no_of_beds,
    
        walk_through: payload.walk_through,
    
        UID: payload.UID,
    
        map_link: payload.map_link,
        longitude: payload.longitude,
        latitude: payload.latitude,
    
        payu_config: payload.payu_config,
        default_payment_env: payload.default_payment_env,
        default_payment_type: payload.default_payment_type,
    
        status: payload.status ?? 1,
        createdby: payload.createdby
    });

    return newBranch;
  } catch (error) {
    console.error('Error creating branch:', error.message);
    throw error;
  }
};

/* ================= GET ALL BRANCHES ================= */
exports.getBranches = async (filters) => {
  const {
    page = 1,
      pageSize = 10,
      regionId,
      search,
      startDate,
      endDate
  } = filters;

  const whereClause = {
    isDeleted: 0
  };

  // 🔍 Filter by rating
  if (regionId) {
    whereClause.region_id = regionId;
  }

  // 🔍 Search by name or mobile
  if (search) {
    whereClause[Op.or] = [{
        name: {
          [Op.iLike]: `%${search}%`
        }
      }
    ];
  }

  // 📅 Date filter
  if (startDate && endDate) {
    whereClause.createdAt = { [Op.between]: [startDate, endDate] };
  } else if (startDate) {
    whereClause.createdAt = { [Op.gte]: startDate };
  } else if (endDate) {
    whereClause.createdAt = { [Op.lte]: endDate };
  }

  const offset = (page - 1) * pageSize;

  const {
    rows,
    count
  } = await Branch.findAndCountAll({
    where: whereClause,
    include: [
        {
            model: Region,
            as: "region"
        },
        {
            model: Organisation,
            as: "organisation"
        }
    ],
    limit: Number(pageSize),
    offset: Number(offset),
    order: [
      ["region_id", "ASC"],
      ["createdAt", "ASC"],
    ],
  });

  return {
    branches: rows,
    pagination: {
      total: count,
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

/* ================= GET BRANCH BY ID ================= */
exports.getBranchById = async (id) => {
  try {
    return await Branch.findOne({
      where: { id }
    });
  } catch (error) {
    console.error('Error fetching branch by id:', error.message);
    throw error;
  }
};

/* ================= UPDATE BRANCH ================= */
exports.updateBranch = async (id, payload) => {
  try {

    await Branch.update(
      payload,
      {
        where: { id },
        logging: console.log,
      }
    );
    return await Branch.findOne({ where: { id } });
  } catch (error) {
    console.error("Error updating branch:", error.message);
    throw error;
  }
};

exports.updateOrder = async (orders) => {
  const transaction = await sequelize.transaction();

  try {
    for (const item of orders) {
      await Branch.update(
        {
          order_number: item.order_number,
        },
        {
          where: {
            id: item.id,
          },
          transaction,
        }
      );
    }

    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};
/* ================= DELETE (SOFT DELETE) ================= */
exports.deleteBranch = async (id) => {
  try {
    await Branch.update(
      {
        isDeleted: 1
      },
      {
        where: { id }
      }
    );

    return true;
  } catch (error) {
    console.error('Error deleting branch:', error.message);
    throw error;
  }
};
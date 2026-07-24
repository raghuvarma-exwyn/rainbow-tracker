const Speciality = require('../../models').specialities;
const Category = require('../../models').categories;
const { sequelize } = require("../../models");
const { Op, fn, col, where, literal } = require("sequelize");
/* ================= ADD SPECIALITY ================= */
exports.addSpeciality = async (payload) => {
  try {
    const newSpeciality = await Speciality.create({
      category_id: payload.category_id,
      coe_id: payload.coe_id,
      speciality_id: payload.speciality_id,
      name: payload.name,
      slug: payload.slug,
      icon_image: payload.icon_image,
      icon_image_alt: payload.icon_image_alt,
      banner_desktop_image: payload.banner_desktop_image,
      banner_desktop_image_alt: payload.banner_desktop_image_alt,
      banner_mobile_image: payload.banner_mobile_image,
      banner_mobile_image_alt: payload.banner_mobile_image_alt,
      banner_title: payload.banner_title,
      description: payload.description,
      description_image: payload.description_image,
      description_image_alt: payload.description_image_alt,
      description_subtitle: payload.description_subtitle,
      order_number: payload.order_number,
      meta_title: payload.meta_title,
      meta_description: payload.meta_description,
      UID: payload.UID,
      paragraph: payload.paragraph,
      schema_headline: payload.schema_headline,
      schema_name: payload.schema_name,
      schema_description: payload.schema_description,
      schema_image: payload.schema_image,
      schema_keywords: payload.schema_keywords,
      quick_link_text: payload.quick_link_text,
      status: payload.status ?? '1',
      createdby: payload.createdby || '',
    });

    return newSpeciality;
  } catch (error) {
    console.error('Error creating speciality:', error.message);
    throw error;
  }
};

/* ================= GET ALL SPECIALITIES ================= */
exports.getSpecialities = async (filters) => {
  const {
    page = 1,
      pageSize = 10,
      categoryId,
      search,
      startDate,
      endDate
  } = filters;

  const whereClause = {
    isDeleted: 0
  };

  // 🔍 Filter by rating
  if (categoryId) {
    whereClause.coe_id = categoryId;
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
  } = await Speciality.findAndCountAll({
    where: whereClause,
    include: [
      {
        model: Category,
        as: 'category',
        attributes: ['coe_id', 'name'],
      },
    ],
    limit: Number(pageSize),
    offset: Number(offset),
    order: [
      ["coe_id", "ASC"],
      ["order_number", "ASC"],
    ],
  });

  return {
    specialities: rows,
    pagination: {
      total: count,
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

/* ================= GET SPECIALITY BY ID ================= */
exports.getSpecialityById = async (id) => {
  try {
    return await Speciality.findOne({
      where: { id }
    });
  } catch (error) {
    console.error('Error fetching speciality by id:', error.message);
    throw error;
  }
};

/* ================= UPDATE SPECIALITY ================= */
exports.updateSpeciality = async (id, payload) => {
  try {
    await Speciality.update(
      {
        category_id: payload.category_id,
        coe_id: payload.coe_id,
        name: payload.name,
        slug: payload.slug,
        icon_image: payload.icon_image,
        icon_image_alt: payload.icon_image_alt,
        banner_desktop_image: payload.banner_desktop_image,
        banner_desktop_image_alt: payload.banner_desktop_image_alt,
        banner_mobile_image: payload.banner_mobile_image,
        banner_mobile_image_alt: payload.banner_mobile_image_alt,
        banner_title: payload.banner_title,
        description: payload.description,
        description_image: payload.description_image,
        description_image_alt: payload.description_image_alt,
        description_subtitle: payload.description_subtitle,
        order_number: payload.order_number,
        meta_title: payload.meta_title,
        meta_description: payload.meta_description,
        paragraph: payload.paragraph,
        schema_headline: payload.schema_headline,
        schema_name: payload.schema_name,
        schema_description: payload.schema_description,
        schema_image: payload.schema_image,
        schema_keywords: payload.schema_keywords,
        quick_link_text: payload.quick_link_text,
        status: payload.status,
        updatedby: payload.updatedby || '',
      },
      {
        where: { id }
      }
    );

    return await Speciality.findOne({ where: { id } });

  } catch (error) {
    console.error('Error updating speciality:', error.message);
    throw error;
  }
};

exports.updateOrder = async (orders) => {
  const transaction = await sequelize.transaction();

  try {
    for (const item of orders) {
      await Speciality.update(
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
exports.deleteSpeciality = async (id) => {
  try {
    await Speciality.update(
      {
        isDeleted: 1
      },
      {
        where: { id }
      }
    );

    return true;
  } catch (error) {
    console.error('Error deleting speciality:', error.message);
    throw error;
  }
};
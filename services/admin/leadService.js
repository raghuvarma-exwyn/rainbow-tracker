const { lsq_leads: Lead} = require('../../models');
const { Op, fn, col, where, literal } = require("sequelize");

// ================= GET ALL LEADS =================
exports.getLeads = async (filters) => {
    const {
      page = 1,
        pageSize = 10,
        lead_type,
        search,
        startDate,
        endDate
    } = filters;
  
    const whereClause = {
      isDeleted: 0
    };
  

    // 🔍 Filter by type
    if (lead_type) {
      //whereClause.lead_type = lead_type;
    }
  
    // 🔍 Search by name or mobile
    if (search) {
      whereClause[Op.or] = [{
          name: {
            [Op.iLike]: `%${search}%`
          }
        },
        {
          phone: {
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
    } = await Lead.findAndCountAll({
      where: whereClause,
      limit: Number(pageSize),
      offset: Number(offset),
      order: [
        ["createdAt", "DESC"]
      ]
    });
  
    return {
      leads: rows,
      pagination: {
        total: count,
        page: Number(page),
        pageSize: Number(pageSize),
        totalPages: Math.ceil(count / pageSize)
      }
    };
  };
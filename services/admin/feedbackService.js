const {
  feedbacks: Feedback
} = require("../../models");
const {
  Op
} = require("sequelize");
const ExcelJS = require("exceljs");
const dayjs = require('dayjs');
exports.getAllFeedbacks = async (filters) => {
  const {
    page = 1,
      pageSize = 10,
      rating,
      feedback_type,
      search,
      startDate,
      endDate
  } = filters;

  const whereClause = {
    isDeleted: 0
  };

  // 🔍 Filter by rating
  if (rating) {
    whereClause.rating = rating;
  }

  // 🔍 Filter by type
  if (feedback_type) {
    whereClause.feedback_type = feedback_type;
  }

  // 🔍 Search by name or mobile
  if (search) {
    whereClause[Op.or] = [{
        name: {
          [Op.iLike]: `%${search}%`
        }
      },
      {
        mobile_no: {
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
  } = await Feedback.findAndCountAll({
    where: whereClause,
    limit: Number(pageSize),
    offset: Number(offset),
    order: [
      ["createdAt", "DESC"]
    ]
  });

  return {
    feedbacks: rows,
    pagination: {
      total: count,
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

exports.exportFeedbacksToExcel = async (filters) => {

  const {
    rating,
    feedback_type,
    search,
    startDate,
    endDate
  } = filters;

  const whereClause = {
    isDeleted: 0
  };

  /* =========================
     FILTERS
  ========================= */

  if (rating) {
    whereClause.rating = rating;
  }

  if (feedback_type) {
    whereClause.feedback_type = feedback_type;
  }

  if (search) {

    whereClause[Op.or] = [
      {
        name: {
          [Op.iLike]: `%${search}%`
        }
      },
      {
        mobile_no: {
          [Op.iLike]: `%${search}%`
        }
      }
    ];
  }

  if (startDate && endDate) {
    whereClause.createdAt = { [Op.between]: [startDate, endDate] };
  } else if (startDate) {
    whereClause.createdAt = { [Op.gte]: startDate };
  } else if (endDate) {
    whereClause.createdAt = { [Op.lte]: endDate };
  }

  /* =========================
     GET FEEDBACKS
  ========================= */

  const feedbacks = await Feedback.findAll({

    where: whereClause,

    order: [["createdAt", "DESC"]]
  });

  /* =========================
     EXCEL
  ========================= */

  const workbook = new ExcelJS.Workbook();

  const sheet = workbook.addWorksheet("Feedbacks");

  /* =========================
     COLUMNS
  ========================= */

  sheet.columns = [

    { header: "ID", key: "id", width: 10 },

    { header: "User ID", key: "user_id", width: 12 },

    { header: "Name", key: "name", width: 25 },

    { header: "Mobile Number", key: "mobile_no", width: 18 },

    { header: "Rating", key: "rating", width: 10 },

    { header: "Feedback Type", key: "feedback_type", width: 18 },

    { header: "Comments", key: "comments", width: 40 },

    { header: "Screen Name", key: "screen_name", width: 20 },

    { header: "App Version", key: "app_version", width: 15 },

    { header: "IP Address", key: "ip_address", width: 18 },

    { header: "Browser", key: "browser", width: 20 },

    { header: "OS", key: "os", width: 20 },

    { header: "Device Type", key: "device_type", width: 18 },

    { header: "Timezone", key: "timezone", width: 25 },

    { header: "Screen Resolution", key: "screen_resolution", width: 22 },

    { header: "Created By", key: "createdby", width: 18 },

    { header: "Created At", key: "created_at", width: 25 }
  ];

  /* =========================
     ADD ROWS
  ========================= */

  feedbacks.forEach((f, index) => {

    sheet.addRow({

      id: f.id,

      user_id: f.user_id,

      name: f.name,

      mobile_no: f.mobile_no,

      rating: f.rating,

      feedback_type: f.feedback_type,

      comments: f.comments,

      screen_name: f.screen_name,

      app_version: f.app_version,

      ip_address: f.ip_address,

      browser: f.browser,

      os: f.os,

      device_type: f.device_type,

      timezone: f.timezone,

      screen_resolution: f.screen_resolution,

      createdby: f.createdby,

      created_at: dayjs(f.createdAt).toDate()
    });
  });

  /* =========================
     DATE FORMAT
  ========================= */

  sheet.getColumn("created_at").numFmt =
    "dd-mmm-yyyy hh:mm AM/PM";

  /* =========================
     HEADER STYLE
  ========================= */

  sheet.getRow(1).font = {
    bold: true
  };

  /* =========================
     FREEZE HEADER
  ========================= */

  sheet.views = [
    {
      state: "frozen",
      ySplit: 1
    }
  ];

  /* =========================
     ROW COLORS
  ========================= */

  sheet.eachRow((row, rowNumber) => {

    if (rowNumber === 1) return;

    const feedbackType = String(
      row.getCell("feedback_type").value || ""
    ).toUpperCase();

    let fillColor = null;

    if (feedbackType === "POSITIVE") {

      fillColor = "FFC6EFCE"; // light green

    } else if (feedbackType === "NEGATIVE") {

      fillColor = "FFFFC7CE"; // light red
    }

    row.eachCell({ includeEmpty: true }, cell => {

      if (fillColor) {

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: fillColor }
        };
      }

      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });
  });

  return workbook;
};
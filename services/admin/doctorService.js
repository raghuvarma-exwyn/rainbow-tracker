const {
  doctor_categories,
  doctor_specialities,
  doctor_branches,
  doctor_branch_speciality_fees
} = require('../../models');
const DoctorBranchConfigurationHistory = require("../../models").doctor_branch_configuration_history;
const httpClient = require('../../utils/httpClient');
const axios = require("axios");
const { HIS_URL } = require('../../config/config');
const { sequelize, Sequelize } = require("../../models");
const { Op, fn, col, where, literal } = require("sequelize");
const Doctor = require('../../models').doctors;
const Category = require('../../models').categories;
const Speciality = require('../../models').specialities;
const Branch = require('../../models').branches;
const DoctorBranch = require('../../models').doctor_branches;
const DoctorSpeciality = require('../../models').doctor_specialities;
const Region = require('../../models').regions;
const Organisation = require('../../models').organisations;
const ExcelJS = require("exceljs");
const path = require("path");
const fs = require("fs");
const dayjs = require("dayjs");
const { use } = require('../../routes/admin');

async function getHisConsultationFee(doctorId, branch) {
  try {
    const payload = {
      orgcode: branch.organisation.code,
      OrganisationUID: String(branch.organisation.organisationid),
      Uhid: "VIH-00200593", // dummy UHID for fee lookup
      VisitDate: dayjs().format("YYYY-MM-DD"),
      DoctorId: String(doctorId)
    };
    console.log(payload);
    const response = await httpClient.post(
      `${HIS_URL}/getautochargecodes`,
      payload
    );
    console.log(response?.data?.ConsultationFee);
    return response?.data?.ConsultationFee || "";
  } catch (error) {
    console.error(
      `Fee fetch failed for doctor ${doctorId}, branch ${branch?.name}`,
      error.message
    );
    return "";
  }
}
/* ================= CREATE DOCTOR ================= */
exports.addDoctor = async (payload, transaction = null) => {
  try {
    const doctor = await Doctor.create(payload, { transaction });
    return doctor;
  } catch (error) {
    console.error('Error creating doctor:', error.message);
    throw error;
  }
};

/* ================= ADD DOCTOR CATEGORIES ================= */
exports.addDoctorCategories = async (data, transaction = null) => {
  try {
    return await doctor_categories.bulkCreate(data, { transaction });
  } catch (error) {
    console.error('Error adding doctor categories:', error.message);
    throw error;
  }
};

/* ================= ADD DOCTOR SPECIALITIES ================= */
exports.addDoctorSpecialities = async (data, transaction = null) => {
  try {
    return await doctor_specialities.bulkCreate(data, { transaction });
  } catch (error) {
    console.error('Error adding doctor specialities:', error.message);
    throw error;
  }
};

/* ================= ADD DOCTOR BRANCHES ================= */
exports.addDoctorBranches = async (data, transaction = null) => {
  try {
    return await doctor_branches.bulkCreate(data, { transaction });
  } catch (error) {
    console.error('Error adding doctor branches:', error.message);
    throw error;
  }
};

/* ================= UPDATE DOCTOR ================= */
exports.updateDoctor = async (doctorId, payload, user) => {
  console.log(user);
  const transaction = await sequelize.transaction();
  const updatePayload = {};

  if (payload.name !== undefined) {
    updatePayload.name = payload.name;
  }

  if (payload.designation !== undefined) {
    updatePayload.designation =
      payload.designation;
  }

  if (payload.qualification !== undefined) {
    updatePayload.qualification =
      payload.qualification;
  }

  if (payload.experience !== undefined) {
    updatePayload.experience =
      payload.experience;
  }

  if (payload.languages !== undefined) {
    updatePayload.languages =
      payload.languages;
  }

  if (payload.status !== undefined) {
    updatePayload.status =
      payload.status;
  }

  if (payload.isAdhocActive !== undefined) {
    updatePayload.isAdhocActive =
      payload.isAdhocActive;
  }
  if (payload.isCustomFeeRequired !== undefined) {
    updatePayload.isCustomFeeRequired =
      payload.isCustomFeeRequired;
  }
  if (payload.special_instructions !== undefined) {
    updatePayload.special_instructions = payload.special_instructions;
  }
  updatePayload.updatedby = user?.name || "system";
  try {
    // ✅ Update doctor basic details
    await Doctor.update(
      updatePayload,
      {
        where: {
          id: doctorId,
          isDeleted: 0,
        },

        transaction,
      }
    );

    // ✅ Save fees
    if (payload.branch_specialities?.length) {
      for (const branch of payload.branch_specialities) {
        for (const speciality of branch.specialities) {
          await doctor_branch_speciality_fees.upsert(
            {
              doctor_id: doctorId,
              branch_id: branch.branch_id,
              organisation_uid: branch.organisation_uid,
              orgcode: branch.code,
              speciality_id: speciality.speciality_id,
              physical_consultation_fee: speciality.physical_consultation_fee || 0,
              video_consultation_fee: speciality.video_consultation_fee || 0,
              updatedby: user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "system" || "system",
              createdby: user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "system" || "system",
            },
            {
              transaction,
            }
          );
        }
      }
    }
    for (const config of payload.branch_configurations) {

      // Mark existing current record for this branch as inactive
      await DoctorBranchConfigurationHistory.update(
        {
          is_current: false,
          effective_to: new Date(),
          updatedby: user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "system",
        },
        {
          where: {
            doctor_branch_id: config.doctor_branch_id,
            is_current: true,
            isDeleted: 0,
          },
          transaction,
        }
      );

      // Insert new current configuration
      await DoctorBranchConfigurationHistory.create(
        {
          doctor_id: doctorId,
          doctor_branch_id: config.doctor_branch_id,
          branch_id: config.branch_id,

          schedules: config.schedules,
          // op_weekdays: config.op_weekdays || [],
          // shift : config.timings || [],
          // morning_from: config.morning_from || null,
          // morning_to: config.morning_to || null,

          // afternoon_from: config.afternoon_from || null,
          // afternoon_to: config.afternoon_to || null,

          // evening_from: config.evening_from || null,
          // evening_to: config.evening_to || null,

          is_walkin: config.is_walkin ?? false,
          walkin_timing: config.walkin_timing || "",

          specific_protocol: config.specific_protocol || "",

          is_free_followup: config.is_free_followup ?? false,
          free_followup_protocol: config.free_followup_protocol || "",
          // New Fields
          followup_validity: config.followup_validity || "",

          same_specialization_followup:
            config.same_specialization_followup ?? false,

          different_unit_followup:
            config.different_unit_followup ?? false,

          free_followup_protocol:
            config.free_followup_protocol || "",

          physical_consultation_charges:
            Number(config.physical_consultation_charges) || 0,

          video_consultation_charges:
            Number(config.video_consultation_charges) || 0,
          consultation_charges: Number(config.consultation_charges) || 0,

          effective_from: new Date(),
          effective_to: null,
          is_current: true,

          createdby: user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "system",
          updatedby: user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "system",
        },
        {
          transaction,
        }
      );
    }
    await transaction.commit();

    // ✅ Return updated doctor
    return await Doctor.findOne({
      where: {
        id: doctorId,
        isDeleted: 0,
      },
      include: [
        {
          model: doctor_branch_speciality_fees,
          as: "doctor_branch_speciality_fees",
          include: [
            {
              model: Branch,
              as: "branch",
              attributes: ["id", "name"],
            },
            {
              model: Speciality,
              as: "speciality",
              attributes: ["id", "name"],
            },
          ],
        },
      ],
    });
  } catch (error) {
    await transaction.rollback();

    console.error("Error updating doctor:", error.message);

    throw error;
  }
};

exports.getDoctorIds = async (filters) => {
  const { branch_id } = filters;

  if (!branch_id) {
    throw new Error("branch_id is required");
  }

  const doctors = await Doctor.findAll({
    attributes: ["id"], // ✅ only doctor id
    distinct: true,
    include: [
      {
        model: DoctorBranch,
        as: "doctor_branches",
        attributes: [], // 🚀 no extra data
        required: true, // 🔥 INNER JOIN
        where: { branch_id }
      }
    ],
    order: [["doctor_id", "ASC"]]
  });

  // 🔥 return only IDs
  return doctors.map(d => d.id);
};
/* ================= GET DOCTOR BY ID ================= */
exports.getDoctorById = async (doctorId) => {
  try {
    return await Doctor.findOne({
      where: { id: doctorId, isDeleted: 0 },
      include: [
        {
          model: doctor_specialities,
          as: 'doctor_specialities',
          attributes: ['id'],
          include: [{ model: Speciality, as: 'speciality', attributes: ['id', 'speciality_id', 'name'] }]
        },
        {
          model: doctor_branches,
          as: 'doctor_branches',
          include: [
            {
              model: Branch,
              as: 'branch',
              attributes: ['id', 'name'],
              include: [
                {
                  model: Organisation,
                  as: 'organisation',
                  attributes: ['code', 'organisationid', 'city', 'name'],
                },
                {
                  model: Region,
                  as: 'region'
                },
              ],
            },
          ]
        },
        {
          model: doctor_categories,
          as: 'doctor_categories',
          required: true,
          include: [{ model: Category, as: 'category', attributes: ['id', 'name'] }]
        },
        {
          model: doctor_branch_speciality_fees,
          as: 'doctor_branch_speciality_fees',
          attributes: [
            'id',
            'branch_id',
            'speciality_id',
            'physical_consultation_fee',
            'video_consultation_fee'
          ],
          include: [
            {
              model: Branch,
              as: 'branch',
              attributes: [
                'id',
                'name'
              ]
            },
            {
              model: Speciality,
              as: 'speciality',
              attributes: [
                'id',
                'name'
              ]
            }
          ]
        }
      ],
    });
  } catch (error) {
    console.error('Error fetching doctor by id:', error.message);
    throw error;
  }
};

/* ================= LIST DOCTORS ================= */
exports.getDoctors = async (filters) => {
  const {
    branchId,
    doctorId,
    searchQuery,
    specialityId,
    categoryId,
    appointmentType,
    page = 1,
    pageSize = 10
  } = filters;


  // Base WHERE clause
  const whereClause = { isDeleted: 0 };

  // Case-insensitive name search
  if (searchQuery) {
    whereClause.name = { [Op.iLike]: `%${searchQuery}%` };
  }
  if (doctorId) {
    whereClause.new_doctor_UID = doctorId;
  }
  // Handle appointment type
  const type = appointmentType?.toLowerCase();
  if (type === 'physical') {
    whereClause.pay_hospital = 1;
  } else if (type === 'video') {
    whereClause.pay_now = 1;
  }

  // Pagination
  const offset = (page - 1) * pageSize;

  // Query
  const { rows: doctors, count: total } = await Doctor.findAndCountAll({
    where: whereClause,
    limit: pageSize,
    offset,
    distinct: true,
    // /distinct: true, // ensures count works with includes
    order: [['doctor_id', 'ASC']],
    include: [
      {
        model: doctor_specialities,
        as: 'doctor_specialities',
        attributes: ['id'],
        ...(specialityId && { where: { speciality_id: specialityId }, required: true }),
        include: [{ model: Speciality, as: 'speciality', attributes: ['id', 'speciality_id', 'name'] }]
      },
      {
        model: doctor_branches,
        as: 'doctor_branches',
        ...(branchId && { where: { branch_id: branchId }, required: true }),
        include: [
          {
            model: Branch,
            as: 'branch',
            attributes: ['id', 'name'],
            include: [
              {
                model: Organisation,
                as: 'organisation',
                attributes: ['code', 'organisationid', 'city', 'name'],
              },
              {
                model: Region,
                as: 'region'
              },
            ],
          },
        ]
      },
      {
        model: doctor_categories,
        as: 'doctor_categories',
        ...(categoryId && { where: { coe_id: categoryId }, required: true }),
        include: [{ model: Category, as: 'category', attributes: ['id', 'name'] }]
      },
      {
        model: DoctorBranchConfigurationHistory,
        as: "branch_config_history",
        where: {
          is_current: true,
          isDeleted: 0
        },
        required: false,
        attributes: [
          "id",
          "doctor_branch_id",
          "branch_id",
          "schedules",
          "is_walkin",
          "walkin_timing",
          "specific_protocol",
          "is_free_followup",
          "followup_validity",
          "same_specialization_followup",
          "different_unit_followup",
          "free_followup_protocol",
          "video_consultation_charges",
          "physical_consultation_charges"
          
        ]
      },
      {
        model: doctor_branch_speciality_fees,
        as: 'doctor_branch_speciality_fees',
        attributes: [
          'id',
          'branch_id',
          'speciality_id',
          'physical_consultation_fee',
          'video_consultation_fee'
        ],
        include: [
          {
            model: Branch,
            as: 'branch',
            attributes: [
              'id',
              'name'
            ]
          },
          {
            model: Speciality,
            as: 'speciality',
            attributes: [
              'id',
              'name'
            ]
          }
        ]
      }
    ]
  });
  const response = doctors.map((doctor) => {

    const doctorJson = doctor.toJSON();

    doctorJson.branch_specialities = [];

    doctorJson.branch_configurations = [];

    for (const branch of doctorJson.doctor_branches) {

      const config =
        doctorJson.branch_config_history?.find(
          x => x.branch_id === branch.branch.id
        );

      doctorJson.branch_configurations.push({

        doctor_branch_id: branch.id,

        branch_id: branch.branch.id,

        branch_name: branch.branch.name,

        organisation_uid: branch.branch.organisation?.organisationid,

        code: branch.branch.organisation?.code,

        schedules: config?.schedules || [],

        is_walkin: config?.is_walkin || false,

        walkin_timing: config?.walkin_timing || "",

        specific_protocol: config?.specific_protocol || "",

        is_free_followup: config?.is_free_followup || false,
        free_followup_protocol: config?.free_followup_protocol || "",
        followup_validity: config?.followup_validity || "",
        same_specialization_followup: config?.same_specialization_followup ?? false,
        different_unit_followup: config?.different_unit_followup ?? false,

        physical_consultation_charges: config?.physical_consultation_charges || 0,
        video_consultation_charges: config?.video_consultation_charges || 0
      });

    }

    return doctorJson;

  });
  return {
    doctors: response,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  };
};
exports.getSpecialityDoctors = async (filters) => {
  const {
    specialityId
  } = filters;

  // Base WHERE clause
  const whereClause = { isDeleted: 0, speciality_id: specialityId };

  // Query
  const doctors = await DoctorSpeciality.findAll({
    where: whereClause,
    order: [['display_order', 'ASC']],
    include: [
      {
        model: Doctor,
        as: "doctor",
        attributes: ["name"]
      },
      {
        model: Speciality,
        as: "speciality",
        attributes: ["name"]
      }
    ],
  });
  return doctors;
};
exports.updateOrder = async (orders) => {
  const transaction = await sequelize.transaction();

  try {
    for (const item of orders) {
      await DoctorSpeciality.update(
        {
          display_order: item.display_order,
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
exports.getDoctorsProtocol = async (filters) => {
  const {
    page = 1,
    pageSize = 10,
    regionId,
    branchId,
    doctorId,
    searchQuery,
    categoryId,
    specialityId,
    appointmentType,
    timeSlot,
    contact
  } = filters;

  const offset = (page - 1) * pageSize;

  // ---------------- Doctor Filters ----------------

  const doctorWhere = {
    isDeleted: 0,
  };

  if (doctorId) {
    doctorWhere.new_doctor_UID = doctorId;
  }

  if (contact) {
    doctorWhere.contact = {
      [Op.iLike]: `%${contact}%`,
    };
  }

  if (appointmentType) {
    switch (appointmentType.toLowerCase()) {
      case "physical":
        doctorWhere[Op.or] = [
          { pay_hospital: 1 },
          { pay_now: 1 },
        ];
        break;

      case "video":
        doctorWhere.pay_now = 1;
        break;

      case "both":
        doctorWhere.pay_hospital = 1;
        doctorWhere.pay_now = 1;
        break;
    }
  }

  const configurationWhere = {
    is_current: true,
    isDeleted: 0,
  };

  switch (timeSlot?.toLowerCase()) {
    case "morning":
      configurationWhere.schedules = {
        [Op.contains]: [
          {
            timings: ["morning"],
          },
        ],
      };
      break;

    case "afternoon":
      configurationWhere.schedules = {
        [Op.contains]: [
          {
            timings: ["afternoon"],
          },
        ],
      };
      break;

    case "evening":
      configurationWhere.schedules = {
        [Op.contains]: [
          {
            timings: ["evening"],
          },
        ],
      };
      break;
  }
  // ---------------- Find matching doctor ids ----------------

  let doctorIds = null;

  if (specialityId || categoryId) {
    const matchedDoctors = await Doctor.findAll({
      attributes: ["doctor_id"],
      where: doctorWhere,
      include: [
        {
          model: doctor_specialities,
          as: "doctor_specialities",
          required: !!specialityId,
          ...(specialityId && {
            where: {
              speciality_id: specialityId,
            },
          }),
        },
        {
          model: doctor_categories,
          as: "doctor_categories",
          required: !!categoryId,
          ...(categoryId && {
            where: {
              coe_id: categoryId,
            },
          }),
        },
      ],
      raw: true,
    });

    doctorIds = [...new Set(matchedDoctors.map((x) => x.doctor_id))];

    if (!doctorIds.length) {
      return {
        doctors: [],
        pagination: {
          total: 0,
          page,
          pageSize,
          totalPages: 0,
        },
      };
    }
  }

  // ---------------- Doctor Branch Query ----------------



  let searchedDoctorIds = [];
  let searchedBranchIds = [];

  if (searchQuery) {
    const doctors = await Doctor.findAll({
      attributes: ["doctor_id"],
      where: {
        name: {
          [Op.iLike]: `%${searchQuery}%`,
        },
      },
      raw: true,
    });

    searchedDoctorIds.push(...doctors.map((x) => x.doctor_id));
  }

  if (searchQuery && !branchId) {
    const branches = await Branch.findAll({
      attributes: ["id"],
      where: {
        name: {
          [Op.iLike]: `%${searchQuery}%`,
        },
      },
      raw: true,
    });

    searchedBranchIds.push(...branches.map((x) => x.id));
  }
  if (searchQuery && !regionId && !branchId) {
    const regions = await Region.findAll({
      attributes: ["id"],
      where: {
        name: {
          [Op.iLike]: `%${searchQuery}%`,
        },
      },
      raw: true,
    });

    if (regions.length) {
      const branches = await Branch.findAll({
        attributes: ["id"],
        where: {
          region_id: {
            [Op.in]: regions.map((x) => x.id),
          },
        },
        raw: true,
      });

      searchedBranchIds.push(...branches.map((x) => x.id));
    }
  }
  if (searchQuery) {
    const specialityDoctors = await doctor_specialities.findAll({
      attributes: ["doctor_id"],
      include: [
        {
          model: Speciality,
          as: "speciality",
          required: true,
          where: {
            name: {
              [Op.iLike]: `%${searchQuery}%`,
            },
          },
        },
      ],
      raw: true,
    });

    searchedDoctorIds.push(...specialityDoctors.map((x) => x.doctor_id));
  }
  if (searchQuery) {
    const categoryDoctors = await doctor_categories.findAll({
      attributes: ["doctor_id"],
      include: [
        {
          model: Category,
          as: "category",
          required: true,
          where: {
            name: {
              [Op.iLike]: `%${searchQuery}%`,
            },
          },
        },
      ],
      raw: true,
    });

    searchedDoctorIds.push(...categoryDoctors.map((x) => x.doctor_id));
  }

  const branchWhere = {};

  if (branchId) {
    branchWhere.branch_id = branchId;
  }

  if (doctorIds) {
    branchWhere.doctor_id = {
      [Op.in]: doctorIds,
    };
  }

  searchedDoctorIds = [...new Set(searchedDoctorIds)];
  searchedBranchIds = [...new Set(searchedBranchIds)];

  if (searchQuery) {
    const orConditions = [];

    if (searchedDoctorIds.length) {
      orConditions.push({
        doctor_id: {
          [Op.in]: searchedDoctorIds,
        },
      });
    }

    if (!branchId && searchedBranchIds.length) {
      orConditions.push({
        branch_id: {
          [Op.in]: searchedBranchIds,
        },
      });
    }

    if (!orConditions.length) {
      return {
        doctors: [],
        pagination: {
          total: 0,
          page,
          pageSize,
          totalPages: 0,
        },
      };
    }

    branchWhere[Op.and] = [
      {
        [Op.or]: orConditions,
      },
    ];
  }
  const order = specialityId
    ? [
      [
        { model: Doctor, as: "doctor" },
        { model: doctor_specialities, as: "doctor_specialities" },
        "display_order",
        "ASC",
      ]
    ]
    : [["did", "ASC"]];
  const { rows, count } = await doctor_branches.findAndCountAll({
    logging: console.log,
    benchmark: true,
    where: branchWhere,
    limit: pageSize,
    offset,
    distinct: true,
    order,
    include: [
      {
        model: Doctor,
        as: "doctor",
        required: true,
        where: doctorWhere,
        include: [
          {
            model: doctor_specialities,
            as: "doctor_specialities",
            required: !!specialityId,
            where: specialityId
              ? { speciality_id: specialityId }
              : undefined,
            include: [
              {
                model: Speciality,
                as: "speciality",
                attributes: ["id", "name"],
                required: false,
              },
            ],
          },
          {
            model: doctor_categories,
            as: "doctor_categories",
            required: false,
            include: [
              {
                model: Category,
                as: "category",
                required: false,
              },
            ],
          },
        ],
      },
      {
        model: Branch,
        as: "branch",
        required: true,
        where: regionId ? { region_id: regionId, } : undefined,
        include: [
          {
            model: Organisation,
            as: "organisation",
          },
          {
            model: Region,
            as: "region",
            required: false,
          },
        ],
      },
      {
        model: DoctorBranchConfigurationHistory,
        as: "configuration_history",
        required: !!timeSlot,
        where: configurationWhere,
      }
    ],
  });

  // ---------------- Fetch doctor details separately ----------------

  const uniqueDoctorIds = [
    ...new Set(rows.map((x) => x.doctor_id)),
  ];

  const doctors = await Doctor.findAll({
    where: {
      doctor_id: uniqueDoctorIds,
    },
    include: [
      {
        model: doctor_specialities,
        as: "doctor_specialities",
        include: [
          {
            model: Speciality,
            as: "speciality",
          },
        ],
      },
      {
        model: doctor_categories,
        as: "doctor_categories",
        include: [
          {
            model: Category,
            as: "category",
          },
        ],
      },
      {
        model: doctor_branch_speciality_fees,
        as: "doctor_branch_speciality_fees",
        include: [
          {
            model: Branch,
            as: "branch",
          },
          {
            model: Speciality,
            as: "speciality",
          },
        ],
      },
    ],
    order: [
      [
        { model: doctor_specialities, as: "doctor_specialities" },
        "display_order",
        "ASC",
      ],
    ],
  });

  const doctorMap = new Map();

  doctors.forEach((d) => {
    doctorMap.set(d.doctor_id, d.toJSON());
  });

  // ---------------- Response ----------------

  return {
    doctors: rows,
    pagination: {
      total: count,
      page,
      pageSize,
      totalPages: Math.ceil(count / pageSize),
    },
  };
};
exports.getDoctorProtocolLogs = async (filters) => {
  const { doctorId } = filters;
  const protocolLogs = await DoctorBranchConfigurationHistory.findAll({
    where: {
      doctor_id: doctorId,
      isDeleted: 0
    },
    include: [
      {
        model: Doctor,
        as: "doctor",
        attributes: ["name"]
      },
      {
        model: Branch,
        as: "branch",
        attributes: ["name"]
      }
    ],
    order: [["id", "DESC"]]
  });
  return protocolLogs;
};
exports.getDoctorsDropdown = async (filters) => {
  const { branchId, regionId } = filters;

  try {
    const doctors = await Doctor.findAll({
      attributes: [
        'id',
        'new_doctor_UID',
        'name'
      ],
      include: [
        {
          model: doctor_branches,
          as: 'doctor_branches',
          required: !!branchId || !!regionId,   // INNER JOIN when filtering
          ...(branchId && { where: { branch_id: branchId } }),
          include: [
            {
              model: Branch,
              as: 'branch',
              attributes: ['id', 'name'],
              required: !!regionId,  // 🔥 IMPORTANT
              include: [
                {
                  model: Region,
                  as: 'region',
                  required: !!regionId,  // 🔥 MUST BE TRUE
                  ...(regionId && { where: { region_id: regionId } })
                }
              ]
            }
          ]
        }
      ],
      where: {
        isDeleted: 0
      },
      order: [['name', 'ASC']],
      distinct: true // 🔥 prevents duplicate doctors
    });

    return doctors.map(d => ({
      label: d.name,
      value: d.new_doctor_UID
    }));

  } catch (error) {
    console.error('Error fetching doctors dropdown:', error.message);
    throw error;
  }
};
exports.exportDoctorsExcel = async (filters) => {
  const {
    branchId,
    searchQuery,
    specialityId,
    categoryId,
    appointmentType
  } = filters;

  const whereClause = { isDeleted: 0 };

  if (searchQuery) {
    whereClause.name = { [Op.iLike]: `%${searchQuery}%` };
  }

  const type = appointmentType?.toLowerCase();
  if (type === "physical") {
    whereClause.pay_hospital = 1;
  } else if (type === "video") {
    whereClause.pay_now = 1;
  }

  const doctors = await Doctor.findAll({
    where: whereClause,
    order: [["doctor_id", "ASC"]],
    include: [
      {
        model: doctor_specialities,
        as: "doctor_specialities",
        ...(specialityId && {
          where: { speciality_id: specialityId },
          required: true
        }),
        include: [
          {
            model: Speciality,
            as: "speciality",
            attributes: ["name"]
          }
        ]
      },
      {
        model: doctor_branches,
        as: "doctor_branches",
        ...(branchId && {
          where: { branch_id: branchId },
          required: true
        }),
        include: [
          {
            model: Branch,
            as: "branch",
            attributes: ["name"],
            include: [
              {
                model: Organisation,
                as: 'organisation',
                attributes: ['code', 'organisationid', 'city', 'name'],
              },
              {
                model: Region,
                as: 'region'
              },
            ],
          }
        ]
      },
      {
        model: doctor_categories,
        as: "doctor_categories",
        ...(categoryId && {
          where: { coe_id: categoryId },
          required: true
        }),
        include: [
          {
            model: Category,
            as: "category",
            attributes: ["name"]
          }
        ]
      }
    ]
  });
  // ================= Excel =================
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Doctors");

  worksheet.columns = [
    { header: "Name", key: "name", width: 30 },
    { header: "Designation", key: "designation", width: 40 },
    { header: "Experience (Years)", key: "experience", width: 18 },
    { header: "Qualification", key: "qualification", width: 40 },
    { header: "Specialities", key: "specialities", width: 40 },
    { header: "Branches", key: "branches", width: 35 },
    { header: "Languages", key: "languages", width: 25 }
  ];

  // Header Styling
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

  for (const doc of doctors) {
    const specialities = doc.doctor_specialities
      ?.map((s) => s.speciality?.name)
      .filter(Boolean)
      .join(", ");

    const branches = doc.doctor_branches
      ?.map((b) => b.branch?.name)
      .filter(Boolean)
      .join(", ");
    worksheet.addRow({
      name: doc.name,
      designation: doc.designation,
      experience: doc.experience,
      qualification: doc.qualification,
      specialities,
      branches,
      languages: doc.languages
    });
  };

  // Auto wrap text
  worksheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.alignment = { wrapText: true, vertical: "top" };
    });
  });

  return workbook;
};

/* ================= SOFT DELETE DOCTOR ================= */
exports.softDeleteDoctor = async (doctorId) => {
  try {
    await Doctor.update(
      { isDeleted: 1 },
      { where: { id: doctorId } }
    );

    return true;
  } catch (error) {
    console.error('Error deleting doctor:', error.message);
    throw error;
  }
};

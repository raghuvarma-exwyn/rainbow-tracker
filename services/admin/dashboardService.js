const {
    appointments: Appointment,
    patients: Patient,
    users: User,
    doctors: Doctor,
    branches: Branch,
    regions: Region,
    doctor_branches: DoctorBranch,
    user_logins: UserLogin,
    user_usage: UserUsage,
    video_call_logs: VideoCallLog
} = require('../../models');
const ExcelJS = require('exceljs');
const sequelize = require('../../models').sequelize;
const dayjs = require('dayjs');
const { Op, fn, col, literal } = require('sequelize');
const utc = require('dayjs/plugin/utc');
const tz = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(tz);
const calculateTotalMinutes = (logs) => {
    if (!logs || logs.length === 0) return 0;

    return logs.reduce((total, log) => {
        if (!log.start_time || !log.end_time) return total;

        const start = new Date(log.start_time);
        const end = new Date(log.end_time);

        const minutes = (end - start) / 60000;

        return total + (minutes > 0 ? minutes : 0);
    }, 0);
};
/* ======================================================
   DASHBOARD SERVICE
====================================================== */
exports.getDashboardData = async (filters) => {
    const {
        startDate,
        endDate,
        regionId,
        branchId,
        doctorId,
        month,
        year
    } = filters;

    /* ======================================================
       DATE HELPERS
    ====================================================== */
    const todayStart = dayjs().startOf('day');
    const todayEnd = dayjs().endOf('day');

    const lastWeekStart = todayStart.subtract(7, "day");
    const lastWeekEnd = todayStart.subtract(1, "day").endOf("day");

    // Convert to Date ONLY when passing to Sequelize
    const todayStartDate = todayStart.toDate();
    const todayEndDate = todayEnd.toDate();

    const lastWeekStartDate = lastWeekStart.toDate();
    const lastWeekEndDate = lastWeekEnd.toDate();

    const last30DaysDate = dayjs().subtract(30, 'day').toDate();
    /* ======================================================
       1️⃣ FILTERED APPOINTMENT WHERE
    ====================================================== */
    const filteredAppointmentWhere = {
        createdby: 'mobile_app',
        branch_id: {
            [Op.ne]: null
        }
    };
    const chartWhere = {};
    if (branchId) filteredAppointmentWhere.branch_id = branchId;
    if (doctorId) filteredAppointmentWhere.careprovider_code = doctorId;

    if (startDate || endDate) {
        filteredAppointmentWhere.createdAt = {};
        if (startDate) {
            filteredAppointmentWhere.createdAt[Op.gte] =
                dayjs.tz(startDate, 'Asia/Kolkata').startOf('day').toDate();
        }
        if (endDate) {
            filteredAppointmentWhere.createdAt[Op.lte] =
                dayjs.tz(endDate, 'Asia/Kolkata').endOf('day').toDate();
        }
    }

    const ytdWhere = {
        createdby: 'mobile_app'
    };

    if (startDate || endDate) {
        ytdWhere.createdAt = {};
        if (startDate) {
            ytdWhere.createdAt[Op.gte] =
                dayjs.tz(startDate, 'Asia/Kolkata').startOf('day').toDate();
        }
        if (endDate) {
            ytdWhere.createdAt[Op.lte] =
                dayjs.tz(endDate, 'Asia/Kolkata').endOf('day').toDate();
        }
    }

    if (doctorId) ytdWhere.careprovider_code = doctorId;

    if (month && year) {
        chartWhere.createdAt = {
            [Op.and]: [
                sequelize.where(
                    sequelize.literal(`EXTRACT(YEAR FROM "appointments"."createdAt")`),
                    year
                ),
                sequelize.where(
                    sequelize.literal(`EXTRACT(MONTH FROM "appointments"."createdAt")`),
                    month
                )
            ]
        };
    }
    /* ======================================================
       REGION FILTER (USED ONLY FOR FILTERED DATA)
    ====================================================== */
    let branchIncludeFiltered = {
        model: Branch,
        as: 'branch',
        attributes: [],
        required: false
    };

    // 🔹 Case 1: No filters
    if (!regionId && !branchId) {
        // No filtering → LEFT JOIN
        branchIncludeFiltered.required = false;
    }

    // 🔹 Case 2: Only regionId
    if (regionId && !branchId) {
        branchIncludeFiltered.required = true;
        branchIncludeFiltered.include = [
            {
                model: Region,
                as: 'region',
                attributes: [],
                where: { id: regionId },
                required: true
            }
        ];
    }

    // 🔹 Case 3: Only branchId
    // if (!regionId && branchId) {
    //     branchIncludeFiltered.required = true;
    //     branchIncludeFiltered.where = { id: branchId };
    // }

    // 🔹 Case 4: Both regionId & branchId
    if (regionId && branchId) {
        branchIncludeFiltered.required = true;
        branchIncludeFiltered.where = { id: branchId };
        branchIncludeFiltered.include = [
            {
                model: Region,
                as: 'region',
                attributes: [],
                where: { id: regionId },
                required: true
            }
        ];
    }

    /* ======================================================
    🔐 LOGIN & USAGE ANALYTICS
    ====================================================== */

    /* ===== TOTAL LOGINS ===== */
    const totalLogins = await UserLogin.count({
        where: { isDeleted: 0 }
    });

    /* ===== TODAY ACTIVE USERS (DAU) ===== */
    const dailyActiveUsers = await UserUsage.count({
        distinct: true,
        col: 'user_id',
        where: {
            isDeleted: 0,
            last_active_at: {
                [Op.between]: [todayStartDate, todayEndDate]
            }
        }
    });

    /* ===== MONTHLY ACTIVE USERS (MAU) ===== */
    const monthlyActiveUsers = await UserUsage.count({
        distinct: true,
        col: 'user_id',
        where: {
            isDeleted: 0,
            last_active_at: {
                [Op.gte]: last30DaysDate
            }
        }
    });

    /* ===== PLATFORM SPLIT (LAST 30 DAYS) ===== */
    const platformSplit = await UserUsage.findAll({
        attributes: [
            'platform',
            [fn('COUNT', fn('DISTINCT', col('user_id'))), 'count']
        ],
        where: {
            isDeleted: 0,
            last_active_at: {
                [Op.gte]: last30DaysDate
            }
        },
        group: ['platform'],
        raw: true
    });

    /* ===== ROLE SPLIT (PATIENT / DOCTOR) ===== */
    const roleSplitToday = await UserUsage.findAll({
        attributes: [
            'role',
            [fn('COUNT', fn('DISTINCT', col('user_id'))), 'count']
        ],
        where: {
            isDeleted: 0,
            last_active_at: {
                [Op.between]: [todayStartDate, todayEndDate]
            }
        },
        group: ['role'],
        raw: true
    });

    /* ======================================================
       2️⃣ OVERALL APPOINTMENTS (NO FILTERS)
    ====================================================== */
    const overallAppointments = await Appointment.findOne({
        attributes: [
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'total'
            ],
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."consultation_type") = 'physical'
            AND LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'physical'
            ],
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."consultation_type") = 'video'
            AND LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'video'
            ]
        ],
        where: {
            createdby: 'mobile_app',
            branch_id: {
                [Op.ne]: null
            }
        },
        raw: true
    });

    /* ======================================================
       3️⃣ FILTERED APPOINTMENTS
    ====================================================== */
    const filteredAppointments = await Appointment.findOne({
        attributes: [
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'total'
            ],
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."consultation_type") = 'physical'
            AND LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'physical'
            ],
            [
                fn('SUM', literal(`
          CASE 
            WHEN LOWER("appointments"."consultation_type") = 'video'
            AND LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
            THEN 1 ELSE 0 
          END
        `)),
                'video'
            ]
        ],
        include: [branchIncludeFiltered],
        where: filteredAppointmentWhere,
        raw: true
    });

    let ytdChartData = [];

    if (!regionId && !branchId) {
        ytdChartData = await Appointment.findAll({
            attributes: [
                [col('branch.region.name'), 'label'],
                [col('branch.region.region_id'), 'regionId'], // 🔥 ADD THIS
                [
                    fn('SUM', literal(`
                        CASE 
                            WHEN LOWER("appointments"."payment_status") IN ('success','payathospital')
                            AND LOWER("appointments"."status") != 'block'
                            THEN 1 ELSE 0
                        END
                    `)),
                    'value'
                ]
            ],
            include: [{
                model: Branch,
                as: 'branch',
                attributes: [],
                required: true,
                include: [{
                    model: Region,
                    as: 'region',
                    attributes: [],
                    required: true
                }]
            }],
            where: ytdWhere,
            group: ['branch.region.name', 'branch.region.region_id'],
            order: [[literal('value'), 'DESC']],
            raw: true
        });
    }
    if (regionId && !branchId) {
        ytdChartData = await Appointment.findAll({
            attributes: [
                [col('branch.name'), 'label'],
                [col('branch.branch_id'), 'branchId'],
                [
                    fn('SUM', literal(`
                        CASE 
                            WHEN LOWER("appointments"."payment_status") IN ('success','payathospital')
                            AND LOWER("appointments"."status") != 'block'
                            THEN 1 ELSE 0
                        END
                    `)),
                    'value'
                ]
            ],
            include: [{
                model: Branch,
                as: 'branch',
                attributes: [],
                required: true,
                include: [{
                    model: Region,
                    as: 'region',
                    attributes: [],
                    where: { id: regionId },
                    required: true
                }]
            }],
            where: ytdWhere,
            group: ['branch.name', 'branch.branch_id'], // 🔥 IMPORTANT
            order: [[literal('value'), 'DESC']],
            raw: true
        });
    }
    if (regionId && branchId) {
        const consultationSplit = await Appointment.findOne({
            attributes: [
                [
                    fn('SUM', literal(`
                        CASE 
                            WHEN LOWER("consultation_type") = 'physical'
                            AND LOWER("payment_status") IN ('success','payathospital')
                            AND LOWER("status") != 'block'
                            THEN 1 ELSE 0
                        END
                    `)),
                    'physical'
                ],
                [
                    fn('SUM', literal(`
                        CASE 
                            WHEN LOWER("consultation_type") = 'video'
                            AND LOWER("payment_status") IN ('success','payathospital')
                            AND LOWER("status") != 'block'
                            THEN 1 ELSE 0
                        END
                    `)),
                    'video'
                ]
            ],
            where: {
                ...ytdWhere,
                branch_id: branchId
            },
            raw: true
        });

        ytdChartData = [
            { label: 'Physical', value: Number(consultationSplit.physical || 0) },
            { label: 'Video', value: Number(consultationSplit.video || 0) }
        ];
    }

    const currentMonthAppointmentsByCity = await Appointment.findAll({
        attributes: [
            [col('branch.region.name'), 'region'],
            [
                fn(
                    'SUM',
                    literal(`
          CASE 
            WHEN LOWER("appointments"."payment_status") IN ('success','payathospital')
             AND LOWER("appointments"."status") != 'block'
             AND "appointments"."createdAt" BETWEEN
               '${dayjs().startOf("month").toISOString()}'
               AND
               '${dayjs().endOf("month").toISOString()}'
            THEN 1 ELSE 0
          END
        `)
                ),
                'value'
            ]
        ],
        include: [
            {
                model: Branch,
                as: 'branch',
                attributes: [],
                required: true,
                include: [
                    {
                        model: Region,
                        as: 'region',
                        attributes: [],
                        required: true,
                        ...(regionId && { where: { id: regionId } })
                    }
                ]
            }
        ],
        //where: filteredAppointmentWhere,
        group: ['branch.region.name'],
        order: [[literal('value'), 'DESC']],
        raw: true
    });

    let quarterlyAppointmentsByCityRaw = [];

    /* ==========================================================
       1️⃣  NO REGION & NO BRANCH  
           → Quarter → Region wise
           → Physical + Video
    ========================================================== */
    if (!regionId && !branchId) {

        quarterlyAppointmentsByCityRaw = await Appointment.findAll({
            attributes: [
                [col('branch.region.name'), 'label'],
                [col('branch.region.region_id'), 'regionId'],

                [
                    fn('SUM', literal(`
        CASE 
          WHEN LOWER("consultation_type") = 'physical'
          AND LOWER("appointments"."payment_status") IN ('success','payathospital')
          AND LOWER("appointments"."status") != 'block'
          THEN 1 ELSE 0
        END
      `)),
                    'physical'
                ],

                [
                    fn('SUM', literal(`
        CASE 
          WHEN LOWER("consultation_type") = 'video'
          AND LOWER("appointments"."payment_status") IN ('success','payathospital')
          AND LOWER("appointments"."status") != 'block'
          THEN 1 ELSE 0
        END
      `)),
                    'video'
                ]
            ],
            include: [{
                model: Branch,
                as: 'branch',
                attributes: [],
                required: true,
                include: [{
                    model: Region,
                    as: 'region',
                    attributes: [],
                    required: true
                }]
            }],
            where: chartWhere,
            group: [
                'branch.region.name',
                'branch.region.region_id'
            ],
            raw: true
        });
    }


    /* ==========================================================
       2️⃣  REGION SELECTED  
           → Quarter → Branch wise
           → Physical + Video
    ========================================================== */
    if (regionId && !branchId) {

        quarterlyAppointmentsByCityRaw = await Appointment.findAll({
            attributes: [
                [col('branch.name'), 'label'],
                [col('branch.branch_id'), 'branchId'],

                [
                    fn('SUM', literal(`CASE 
        WHEN LOWER("consultation_type") = 'physical'
        AND LOWER("appointments"."payment_status") IN ('success','payathospital')
        AND LOWER("appointments"."status") != 'block'
        THEN 1 ELSE 0
      END`)),
                    'physical'
                ],

                [
                    fn('SUM', literal(`CASE 
        WHEN LOWER("consultation_type") = 'video'
        AND LOWER("appointments"."payment_status") IN ('success','payathospital')
        AND LOWER("appointments"."status") != 'block'
        THEN 1 ELSE 0
      END`)),
                    'video'
                ]
            ],
            include: [{
                model: Branch,
                as: 'branch',
                attributes: [],
                required: true,
                include: [{
                    model: Region,
                    as: 'region',
                    attributes: [],
                    required: true,
                    where: { region_id: regionId }
                }]
            }],
            where: chartWhere,
            group: [
                'branch.name',
                'branch.branch_id'
            ],
            raw: true
        });
    }


    /* ==========================================================
       3️⃣  REGION + BRANCH  
           → Quarter → Physical vs Video (Single branch)
    ========================================================== */
    if (regionId && branchId) {

        quarterlyAppointmentsByCityRaw = await Appointment.findAll({
            attributes: [
                [col('doctor.name'), 'label'],
                [col('doctor.new_doctor_UID'), 'doctorUID'],

                [
                    fn('SUM', literal(`CASE 
          WHEN LOWER("appointments"."consultation_type") = 'physical'
          AND LOWER("appointments"."payment_status") IN ('success','payathospital')
          AND LOWER("appointments"."status") != 'block'
          THEN 1 ELSE 0
        END`)),
                    'physical'
                ],

                [
                    fn('SUM', literal(`CASE 
          WHEN LOWER("appointments"."consultation_type") = 'video'
          AND LOWER("appointments"."payment_status") IN ('success','payathospital')
          AND LOWER("appointments"."status") != 'block'
          THEN 1 ELSE 0
        END`)),
                    'video'
                ]
            ],

            include: [
                {
                    model: Doctor,
                    as: 'doctor',
                    attributes: [],
                    required: true
                }
            ],

            where: {
                ...chartWhere,
                branch_id: branchId
            },

            group: [
                'doctor.name',
                'doctor.new_doctor_UID'
            ],

            order: [[col('doctor.name'), 'ASC']],

            raw: true
        });
        quarterlyAppointmentsByCityRaw = quarterlyAppointmentsByCityRaw.map(d => ({
            ...d,
            physical: Number(d.physical || 0),
            video: Number(d.video || 0)
        }));
    }

    /* ==================================================
           PAYMENTS (SOURCE-WISE FROM APPOINTMENTS)
        ================================================== */
    const paymentStatsBySource = await Appointment.findOne({
        attributes: [
            // -------- MOBILE APP --------
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'mobile_app'
                            AND LOWER(payment_status) = 'success'
                            AND LOWER(status) != 'block'
                            THEN price::numeric ELSE 0 
                        END
                    `)),
                "mobile_app_paid_amount"
            ],
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'mobile_app'
                             AND LOWER(payment_status) = 'failed'
                            THEN price::numeric ELSE 0 
                        END
                    `)),
                "mobile_app_failed_amount"
            ],

            // -------- HIS --------
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'his'
                            THEN price::numeric ELSE 0 
                        END
                    `)),
                "his_amount"
            ]
        ],
        //where: whereClause,
        raw: true
    });

    const paymentCountBySource = await Appointment.findOne({
        attributes: [
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'mobile_app'
                             AND LOWER(payment_status) = 'success'
                            THEN 1 ELSE 0 
                        END
                    `)),
                "mobile_app_success_count"
            ],
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'his'
                             AND LOWER(payment_status) = 'success'
                            THEN 1 ELSE 0 
                        END
                    `)),
                "his_success_count"
            ]
        ],
        //where: whereClause,
        raw: true
    });

    const totalAmountCollectedBySource = await Appointment.findOne({
        attributes: [
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'mobile_app'
                             AND LOWER(payment_status) = 'success'
                            THEN price::numeric ELSE 0 
                        END
                    `)),
                "mobile_app_total_collected"
            ],
            [
                fn("SUM", literal(`
                        CASE 
                            WHEN LOWER(createdby) = 'his'
                             AND LOWER(payment_status) = 'success'
                            THEN price::numeric ELSE 0 
                        END
                    `)),
                "his_total_collected"
            ],
            [
                fn("SUM", literal(`
                        CASE 
                        WHEN LOWER(createdby) = 'mobile_app'
                        AND LOWER(payment_status) = 'success'
                        AND "createdAt" BETWEEN '${todayStartDate.toISOString()}'
                        AND '${todayEndDate.toISOString()}'
                        THEN price::numeric ELSE 0 
                        END
                    `)),
                "mobile_app_today_collected"
            ],
            [
                fn("SUM", literal(`
                        CASE 
                        WHEN LOWER(createdby) = 'his'
                        AND LOWER(payment_status) = 'success'
                        AND "createdAt" BETWEEN '${todayStartDate.toISOString()}'
                        AND '${todayEndDate.toISOString()}'
                        THEN price::numeric ELSE 0 
                        END
                    `)),
                "his_today_collected"
            ]
        ],
        //where: whereClause,
        raw: true
    });
    /* ======================================================
       4️⃣ GLOBAL STATS (NOT FILTERED)
    ====================================================== */
    const patientStats = await Patient.findOne({
        attributes: [
            [fn("COUNT", col("mrn")), "total_patients"],
            [
                fn("SUM", literal(`
                      CASE 
                          WHEN "createdAt" BETWEEN '${todayStart.toISOString()}'
                          AND '${todayEnd.toISOString()}'
                          THEN 1 ELSE 0 
                      END
                  `)),
                "new_patients"
            ]
        ],
        raw: true
    });
    const userStats = await User.findOne({
        attributes: [
            [fn("COUNT", col("id")), "total_users"],
            [
                fn(
                    "SUM",
                    literal(`CASE WHEN LOWER(os) LIKE '%android%'  THEN 1 ELSE 0 END`)
                ),
                "android_users"
            ],

            [
                fn(
                    "SUM",
                    literal(`CASE WHEN LOWER(os) LIKE '%ios%'  THEN 1 ELSE 0 END`)
                ),
                "ios_users"
            ],
            [
                fn("SUM", literal(`
                      CASE 
                          WHEN "createdAt" BETWEEN '${todayStart.toISOString()}'
                          AND '${todayEnd.toISOString()}'
                          THEN 1 ELSE 0 
                      END
                  `)),
                "new_users"
            ]
        ],
        where: {
            role_id: 3
        },
        raw: true
    });
    const docStats = await Doctor.findOne({
        attributes: [
            [fn("COUNT", col("new_doctor_UID")), "total_doctors"],
            [
                fn(
                    "SUM",
                    literal(`CASE WHEN "fcm_token" IS NOT NULL THEN 1 ELSE 0 END`)
                ),
                "downloaded_doctors"
            ]
        ],
        raw: true
    });
    const doctorSupportStats = await Doctor.findOne({
        subQuery: false,
        attributes: [
            // Total doctors
            [
                fn('COUNT', literal('DISTINCT "doctors"."new_doctor_UID"')),
                'total_doctors'
            ],

            // Physical supported doctors
            [
                fn(
                    'COUNT',
                    literal(`
                DISTINCT CASE 
                    WHEN "doctors"."pay_hospital" = '1'    
                    THEN "doctors"."new_doctor_UID"
                END
                `)
                ),
                'physical_supported'
            ],

            // Video supported doctors
            [
                fn(
                    'COUNT',
                    literal(`
                    DISTINCT CASE 
                        WHEN "doctors"."pay_now" = '1' 
                        THEN "doctors"."new_doctor_UID"
                    END
                    `)
                ),
                'video_supported'
            ]
        ],
        include: [
            {
                model: DoctorBranch,
                as: 'doctor_branches',
                attributes: [],
                required: true,
                ...(branchId && {
                    where: { branch_id: branchId }
                }),
                include: [
                    {
                        model: Branch,
                        as: 'branch',
                        attributes: [],
                        required: true,
                        ...(regionId && {
                            include: [
                                {
                                    model: Region,
                                    as: 'region',
                                    attributes: [],
                                    where: { region_id: regionId },
                                    required: true
                                }
                            ]
                        })
                    }
                ]
            }
        ],
        where: {
            isDeleted: 0
        },
        raw: true
    });
    const quarterlyCityChart = {};

    quarterlyAppointmentsByCityRaw.forEach(row => {
        const quarter = row.quarter;
        const city = row.city;
        const value = Number(row.value || 0);

        if (!quarterlyCityChart[quarter]) {
            quarterlyCityChart[quarter] = {};
        }

        quarterlyCityChart[quarter][city] = value;
    });
    const stats = await User.findAll({
        attributes: [
            [
                literal(`TO_CHAR("createdAt", 'DD-MM-YYYY')`),
                'date'
            ],

            [
                fn('COUNT', col('id')),
                'count'
            ],

            [
                fn(
                    'SUM',
                    literal(`
                CASE
                  WHEN LOWER(os) LIKE '%android%'
                  THEN 1 ELSE 0
                END
              `)
                ),
                'android'
            ],

            [
                fn(
                    'SUM',
                    literal(`
                CASE
                  WHEN LOWER(os) LIKE '%ios%'
                  THEN 1 ELSE 0
                END
              `)
                ),
                'ios'
            ]
        ],

        group: [
            literal(`TO_CHAR("createdAt", 'DD-MM-YYYY')`)
        ],

        order: [
            [literal(`MIN("createdAt")`), 'DESC']
        ],

        raw: true,
    });
    const userdByDate = stats.map(item => ({
        date: item.date,
        count: Number(item.count),
        android: Number(item.android),
        ios: Number(item.ios),
    }));
    /* ======================================================
       FINAL RESPONSE
    ====================================================== */
    return {
        overallAppointments: {
            total: Number(overallAppointments.total) || 0,
            physical: Number(overallAppointments.physical) || 0,
            video: Number(overallAppointments.video) || 0
        },

        filteredAppointments: {
            total: Number(filteredAppointments.total) || 0,
            physical: Number(filteredAppointments.physical) || 0,
            video: Number(filteredAppointments.video) || 0
        },
        users: userStats,
        stats: userdByDate,
        patients: {
            total: Number(patientStats.total_patients) || 0,
            today: Number(patientStats.today) || 0
        },
        payments: {
            by_source: paymentStatsBySource,
            counts: paymentCountBySource,
            all_time: totalAmountCollectedBySource
        },
        doctors: docStats,
        filteredDoctors: doctorSupportStats,
        /* 🔐 NEW: LOGIN & USAGE */
        login_usage: {
            total_logins: totalLogins,
            dau: dailyActiveUsers,
            mau: monthlyActiveUsers,
            platform_split: platformSplit,
            role_split_today: roleSplitToday
        },
        charts: {
            ytd_by_city: ytdChartData,
            current_month_by_city: currentMonthAppointmentsByCity,
            quarterly_by_city: quarterlyAppointmentsByCityRaw
        }
    };
};

exports.doctorUsageReport = async (filters) => {
    try {
        const { date } = filters;

        const startOfDay = new Date(date + " 00:00:00");
        const endOfDay = new Date(date + " 23:59:59");

        const report = await VideoCallLog.findAll({
            attributes: [
                'name',
                'start_time',
                'end_time',
                [
                    literal(`EXTRACT(EPOCH FROM (end_time - start_time))/60`),
                    'minutes'
                ]
            ],

            include: [
                {
                    model: Appointment,
                    as: 'appointment',
                    attributes: [
                        'his_booking_id',
                        'branch_id',
                        'careprovider_code',
                        'consultation_type',
                        'status',
                        'date',
                        'time'
                    ],
                    required: true,
                    include: [
                        {
                            model: Patient,
                            as: 'patient',
                            attributes: ['id', 'mrn', 'first_name', 'last_name', 'mobile_no'],
                            required: false
                        },
                    ]
                }
            ],

            where: {
                user_type: 'doctor',
                start_time: {
                    [Op.between]: [startOfDay, endOfDay]
                },
                isDeleted: 0
            },
            //group: ['appointment.his_booking_id'],
            raw: true,
            nest: true // ✅ important for structured response
        });

        return report;

    } catch (err) {
        console.error(err);
        throw err; // ✅ throw instead of res
    }
};
exports.getVideoCallLogsByDate = async ({ date }) => {
    try {
        const start = new Date(`${date} 00:00:00`);
        const end = new Date(`${date} 23:59:59`);

        const logs = await VideoCallLog.findAll({
            where: {
                isDeleted: 0,
                start_time: {
                    [Op.between]: [start, end]
                }
            },
            include: [
                {
                    model: Appointment,
                    as: "appointment",
                    required: true,
                    where: {
                        date,
                        consultation_type: "Video"
                    },
                    include: [
                        {
                            model: Doctor,
                            as: "doctor",
                            attributes: ["name"]
                        },
                        {
                            model: Patient,
                            as: "patient",
                            attributes: ["first_name", "last_name", "mrn"]
                        }
                    ]
                }
            ]
        });

        // ✅ GROUP doctor & patient logs
        const grouped = {};

        logs.forEach(log => {
            const id = log.booking_uid;

            if (!grouped[id]) {
                grouped[id] = {
                    booking_id: id,
                    doctor_name: log.appointment?.doctor?.name,
                    patient_name: `${log.appointment?.patient?.first_name} ${log.appointment?.patient?.last_name}`,
                    doctor_logs: [],
                    patient_logs: []
                };
            }

            if (log.user_type === "doctor") {
                grouped[id].doctor_logs.push(log);
            } else {
                grouped[id].patient_logs.push(log);
            }
        });

        // ✅ ADD duration
        const result = Object.values(grouped).map(item => {
            const doctorMinutes = calculateTotalMinutes(item.doctor_logs);
            const patientMinutes = calculateTotalMinutes(item.patient_logs);

            return {
                booking_id: item.booking_id,
                doctor_name: item.doctor_name,
                patient_name: item.patient_name,

                doctor_duration: Math.round(doctorMinutes),
                patient_duration: Math.round(patientMinutes),
                total_duration: Math.round(Math.max(doctorMinutes, patientMinutes)),

                timeline: [
                    ...item.doctor_logs.map(log => ({
                        user: "Doctor",
                        name: log.name,
                        start: log.start_time,
                        end: log.end_time,
                        platform: log.platform
                    })),
                    ...item.patient_logs.map(log => ({
                        user: "Patient",
                        name: log.name,
                        start: log.start_time,
                        end: log.end_time,
                        platform: log.platform
                    }))
                ].sort((a, b) => new Date(a.start) - new Date(b.start)) // 🔥 timeline order
            };
        });

        return result;

    } catch (err) {
        console.error(err);
        throw err;
    }
};
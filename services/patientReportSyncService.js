const httpClient = require('../utils/httpClient');
const fs = require("fs");
const path = require("path");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");

dayjs.extend(utc);
dayjs.extend(timezone);

const UPLOAD_ROOT = path.join(__dirname, "../uploads/reports");
const UPLOAD_PUBLIC = "uploads/reports";

const {
  patient_visits: PatientVisit,
  patient_transactions: PatientTransaction,
  patient_reports: PatientReport
} = require("../models");

const { HIS_URL } = require("../config/config");

/* ================================
   HELPERS
================================ */

function ensureDirSync(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

const sanitizeFileName = (name = "") => {
  return name
    .replace(/[\/\\:*?"<>|]/g, "")
    .replace(/\s+/g, "_")
    .trim();
};

/* ================================
   MAIN FUNCTION
================================ */
async function processTransaction({
  txn,
  mrn,
  transactionUID,
  transactionType,
  reportName,
  result
}) {
  if (!transactionUID) {
    console.log("⚠️ Skipping transaction with null UID", txn);
    return;
  }
  await PatientTransaction.upsert({
    patient_uid: txn.PatientUID,
    patient_visit_uid: txn.PatientVisitUID,
    transaction_uid: transactionUID,
    transaction_type: transactionType,
    transaction_number: txn?.TransactionNumber || '' ,
    raw_payload: txn
  });

  const existing = await PatientReport.findOne({
    where: { transaction_uid: transactionUID }
  });

  if (existing) {

    if (reportName && existing.document_name !== reportName) {

      await PatientReport.update(
        { document_name: reportName },
        { where: { transaction_uid: transactionUID } }
      );

      console.log("✏️ Updated report name:", reportName);
    }

    return;
  }

  let pdfRes;

  try {

    pdfRes = await httpClient.post(`${HIS_URL}/ViewPDF`, {
      OrgUID: txn.OrgUID,
      PatientUID: txn.PatientUID,
      PatientvisitUID: txn.PatientVisitUID,
      TransactionUID: transactionUID,
      TransactionType: transactionType
    });

  } catch (err) {

    console.log("⚠️ PDF fetch failed:", err.message);
    return;

  }

  const fileData = pdfRes?.data?.file;

  if (!fileData) return;

  const base64Data = fileData.includes(",")
    ? fileData.split(",")[1]
    : fileData;

  const fileName =
    `${sanitizeFileName(transactionType)}_${transactionUID}.pdf`;

  ensureDirSync(path.join(UPLOAD_ROOT, mrn));

  const diskPath = path.join(UPLOAD_ROOT, mrn, fileName);
  const publicPath = `${UPLOAD_PUBLIC}/${mrn}/${fileName}`;

  fs.writeFileSync(diskPath, Buffer.from(base64Data, "base64"));

  await PatientReport.upsert({
    patient_uid: txn.PatientUID,
    patient_visit_uid: txn.PatientVisitUID,
    transaction_uid: transactionUID,
    report_type: transactionType,
    document_name : reportName,
    file_name: fileName,
    file_path: publicPath,
    report_date: new Date()
  });

  result.reportsSaved++;

}
exports.syncPatientReports = async (mrn, startDate, endDate) => {

  const result = {
    mrn,
    visitsFetched: 0,
    transactionsFetched: 0,
    reportsSaved: 0,
    attachmentsSaved: 0
  };

  try {

    const fromdate = dayjs(startDate)
      .startOf("day")
      .utc()
      .toISOString();

    const todate = dayjs(endDate)
      .endOf("day")
      .utc()
      .toISOString();

    let page = 1;
    const limit = 20;

    while (true) {

      const visitRes = await httpClient.post(`${HIS_URL}/PatientVisit`, {
        mrn,
        fromdate,
        todate,
        page,
        limit
      });

      const visits = Array.isArray(visitRes.data)
        ? visitRes.data
        : [];

      if (page === 1 && visits.length === 0) {
        console.log("⚡ No visits found for MRN:", mrn);
        return result;
      }

      if (!visits.length) break;

      result.visitsFetched += visits.length;

      for (const visit of visits) {

        await PatientVisit.upsert({
          mrn,
          patient_uid: visit.PatientUID,
          patient_visit_uid: visit.PatientVisitUID,
          visit_id: visit.VisitID,
          visit_start_dttm: visit.VisitStartDttm,
          visit_end_dttm: visit.VisitEndDttm,
          org_uid: visit.OrgUID,
          org_code: visit.OrgCode
        });

        const txnRes = await httpClient.post(
          `${HIS_URL}/GetTransactions`,
          { PatientVisitUID: visit.PatientVisitUID }
        );

        const transactions = Array.isArray(txnRes.data)
          ? txnRes.data
          : [];

        result.transactionsFetched += transactions.length;

        for (const txn of transactions) {

          // 🔹 CASE 1: Lab transactions (PatientOrderItems)
          if (Array.isArray(txn.PatientOrderItems)) {

            for (const item of txn.PatientOrderItems) {

              const transactionUID = item.TransactionUID;
              const transactionType = item.TransactionType;

              await processTransaction({
                txn,
                mrn,
                transactionUID,
                transactionType,
                reportName: item.PatientOrderItemName,
                result
              });

            }

          }

          // 🔹 CASE 2: Invoice or other transactions
          else if (txn.TransactionUID) {

            await processTransaction({
              txn,
              mrn,
              transactionUID: txn.TransactionUID,
              transactionType: txn.TransactionType,
              reportName: txn.TransactionType,
              result
            });

          }
          else if (Array.isArray(txn.Attachments)) {

            for (const att of txn.Attachments) {

              const transactionUID = att.TransactionUID;
              const transactionType = att.TransactionType;

              await processTransaction({
                txn,
                mrn,
                transactionUID,
                transactionType,
                reportName: att.AttachmentsFileName,
                result
              });

              result.attachmentsSaved++;

            }

          }

        }

      }

      if (page >= Number(visits[0]?.totalPages || 1)) break;

      page++;

    }

    return result;

  } catch (error) {

    console.error("❌ syncPatientReports failed:", error.message);
    throw error;

  }
};
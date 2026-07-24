const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const bwipjs = require("bwip-js");
function drawLabelValue(doc, label, value, x, y) {
  doc
    .font("Helvetica-Bold")
    .text(label, x, y, { continued: true })
    .font("Helvetica")
    .text(value || "");
}
function drawAmountRow(doc, label, amount, y) {
  doc.font("Helvetica-Bold");

  doc.text(label, 380, y, {
    width: 120,
    align: "right",
  });

  doc.text(Number(amount).toFixed(2), 500, y, {
    width: 60,
    align: "right",
  });
}
const invoiceTemplate = async (data, outputPath) => {
  fs.mkdirSync(path.dirname(outputPath), {
    recursive: true,
  });

  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
  });

  const stream = fs.createWriteStream(outputPath);
  doc.pipe(stream);

  const paidAmount = Number(data.paidAmount || 0);
  const totalAmount = Number(data.totalAmount || 0);
  const discountAmount = Number(data.discountAmount || 0);
  const deposit = Number(data.deposit || 0);

  const logoPath = path.join(
    __dirname,
    "../../uploads/rainbow-logo.png"
  );

  // =========================
  // BARCODE
  // =========================

  let barcodeBuffer = null;

  try {
    barcodeBuffer = await bwipjs.toBuffer({
      bcid: "code128",
      text: String(data.billNumber || ""),
      scale: 2,
      height: 8,
      includetext: false,
    });
  } catch (err) {
    console.error("Barcode generation failed", err);
  }

  // =========================
  // OUTER BORDER
  // =========================

  doc.rect(20, 20, 555, 800).stroke();

  // =========================
  // HEADER
  // =========================

  doc.rect(20, 20, 80, 80).stroke();

  if (data.logo) {
    doc.image(data.logo, 25, 25, {
      fit: [70, 70],
    });
  } else if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 25, 25, {
      fit: [70, 70],
    });
  }

  doc.rect(100, 20, 475, 80).stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(
      "RAINBOW CHILDREN'S MEDICARE LIMITED",
      100,
      25,
      {
        width: 475,
        align: "center",
      }
    );
  doc.moveTo(100, 40).lineTo(575, 40).stroke();
  doc
    .font("Helvetica")
    .fontSize(8)
    .text(
      data.hospitalAddress || "",
      110,
      45,
      {
        width: 220,
      }
    );
  doc.moveTo(330, 40).lineTo(330, 100).stroke();  
  doc.text(
    data.registeredOffice || "",
    340,
    45,
    {
      width: 220,
    }
  );

  // =========================
  // TITLE
  // =========================

  doc.rect(20, 100, 555, 25).stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(
      "Outpatient(OP) Bill Of Supply",
      20,
      107,
      {
        width: 555,
        align: "center",
      }
    );

  // =========================
  // BILL INFO
  // =========================

  doc.rect(20, 125, 180, 35).stroke();
  doc.rect(200, 125, 130, 35).stroke();
  doc.rect(330, 125, 245, 35).stroke();

  doc.font("Helvetica").fontSize(9);

  drawLabelValue(doc, "Bill Number : ", data.billNumber, 30, 138);
drawLabelValue(doc, "Bill Date : ", data.billDate, 210, 138);
drawLabelValue(doc, "UHID : ", data.uhid, 340, 138);

  if (barcodeBuffer) {
    doc.image(barcodeBuffer, 470, 130, {
      width: 90,
    });
  }

  // =========================
  // PATIENT DETAILS
  // =========================

  doc.rect(20, 160, 555, 70).stroke();

  doc.text(
    `Medical Service Provided To : ${data.patientName || ""}`,
    30,
    170
  );

  doc.text(
    `Age/Sex : ${data.ageSex || ""}`,
    420,
    170
  );
  doc.rect(20, 185, 555, 70).stroke();
  doc.text(
    `Address : ${data.address || ""}`,
    30,
    190
  );

  doc.text(
    `Phone : ${data.phone || ""}`,
    30,
    210
  );

  doc.text(
    `Payor : ${data.payor || ""}`,
    180,
    210
  );

  doc.text(
    `AADHAR : ${data.aadhar || ""}`,
    420,
    210
  );

  // =========================
  // DOCTOR DETAILS
  // =========================

  doc.rect(20, 230, 555, 30).stroke();

  doc.text(
    `Doctor : ${data.doctorName || ""} ( Reg : ${data.doctorRegNo || ""} )`,
    30,
    240
  );

  doc.text(
    `Speciality : ${data.speciality || ""}`,
    350,
    240
  );

  // =========================
  // SERVICES TABLE
  // =========================

  const tableTop = 260;
  const rowHeight = 25;

  const tableHeight = Math.max(
    200,
    (data.services?.length || 1) * 22 + 40
  );

  doc.rect(20, tableTop, 555, tableHeight).stroke();

  const columns = [
    20,
    55,
    210,
    285,
    350,
    400,
    470,
    575,
    600
  ];

  columns.forEach((x) => {
    doc.moveTo(x, tableTop)
      .lineTo(x, tableTop + tableHeight)
      .stroke();
  });

  doc.moveTo(20, tableTop + rowHeight)
    .lineTo(575, tableTop + rowHeight)
    .stroke();

  doc.font("Helvetica-Bold").fontSize(8);

  doc.text("S.No", 25, tableTop + 8);
  doc.text("Services", 70, tableTop + 8);
  doc.text("SAC Code", 220, tableTop + 8);
  doc.text("Internal Code", 295, tableTop + 8);
  doc.text("Qty", 360, tableTop + 8);
  doc.text("Price", 410, tableTop + 8);
  doc.text("Discount", 475, tableTop + 8);
  doc.text("Amount(RS)", 520, tableTop + 8);

  doc.font("Helvetica").fontSize(8);

  let y = tableTop + rowHeight + 8;

  (data.services || []).forEach((service, index) => {
    doc.text(String(index + 1), 25, y);
    doc.text(service.service || "", 70, y);
    doc.text(service.sacCode || "", 220, y);
    doc.text(service.internalCode || "", 295, y);
    doc.text(String(service.qty || ""), 360, y);
    doc.text(Number(service.price || 0).toFixed(2), 410, y);
    doc.text(Number(service.discount || 0).toFixed(2), 475, y);
    doc.text(Number(service.amount || 0).toFixed(2), 520, y);

    y += 20;
  });

  // =========================
  // RECEIPT
  // =========================

  const receiptY = tableTop + tableHeight + 20;

  doc.fontSize(9);

  doc.text(
    `Received with thanks the sum of Rs : ${paidAmount.toFixed(
      2
    )} (${data.amountInWords || ""}) from ${data.patientName || ""
    }`,
    25,
    receiptY,
    {
      width: 320,
    }
  );

  // =========================
  // TOTALS
  // =========================

  drawAmountRow(doc, "Total Amount :", totalAmount, receiptY);
  drawAmountRow(doc, "Discount Amount :", discountAmount, receiptY + 20);
  drawAmountRow(doc, "Deposit :", deposit, receiptY + 40);
  drawAmountRow(doc, "Paid Amount :", paidAmount, receiptY + 60);

  doc.text("RAINBOW CHILDREN'S MEDICARE LIMITED", 310, 610, {
    width: 240,
    align: "center",
  });
  
  doc.font("Helvetica-Bold");
  doc.text(data.cashierName, 310, 635, {
    width: 240,
    align: "center",
  });
  
  doc.font("Helvetica");
  doc.text(
    `Printed on : ${data.printedOn} By ${data.printedBy}`,
    30,
    635
  );
  
  doc.text(
    data.note,
    30,
    662,
    {
      width: 520,
    }
  );
  doc.text(
    "Page 1 of 1",
    500,
    790
  );

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on("finish", () => resolve(outputPath));
    stream.on("error", reject);
  });
};

module.exports = {
  invoiceTemplate,
};
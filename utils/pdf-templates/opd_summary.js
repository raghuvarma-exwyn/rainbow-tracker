const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const bwipjs = require("bwip-js");

/**
 * Generate Rainbow OPD Summary PDF (Dynamic, A4, Pixel-Perfect)
 * @param {Object} data - dynamic content from DB
 * @param {string} outputPath - where to save the file
 */
const generateOpdSummary = async (data, outputPath) => {
  const doc = new PDFDocument({
    size: "A4",
    margin: 20,
  });

  const stream = fs.createWriteStream(outputPath);
  doc.pipe(stream);

  // ===== CONSTANTS =====
  const pageWidth = doc.page.width;
  const margin = 20;
  const rectWidth = pageWidth - margin * 2;
  const sectionGap = 20; // uniform vertical spacing between sections
  const lineGap = 8; // smaller spacing between line + title

  // ===== HEADER =====
  const logoWidth = (pageWidth - margin * 2) * 0.20;
  const textWidth = (pageWidth - margin * 2) * 0.80;
  const logoPath = path.join(__dirname, "../../uploads/rainbow-logo.png");

  // Left (Logo)
  doc.image(logoPath, margin, 20, { width: logoWidth });

  // Right (Text)
  const textX = margin + logoWidth;
  const textY = 20;
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(data.branch.name + " - " + data.branch.region.name, textX, textY, {
      width: textWidth,
      align: "center",
    })
    .font("Helvetica")
    .fontSize(9)
    .text("Rainbow Children's Hospital - " + data.branch.name, textX, textY + 15, {
      width: textWidth,
      align: "center",
    })
    .text(data.branch.address, textX, textY + 30, {
      width: textWidth,
      align: "center",
    });

  // ===== FULL-WIDTH LINE =====
  const lineY = doc.y + lineGap;
  doc
    .moveTo(0, lineY)
    .lineTo(pageWidth, lineY)
    .strokeColor("#000")
    .lineWidth(1)
    .stroke();

  // ===== TITLE =====
  const titleY = lineY + 6;
  doc
    .rect(margin, titleY, rectWidth, 20)
    .fillAndStroke("#f2f2f2", "#000")
    .fillColor("black")
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("OPD Summary", 0, titleY + 5, { align: "center" });

  // ===== PATIENT INFO =====
  let y = titleY + 10 + sectionGap;
  const usableWidth = rectWidth;
  const colWidths = [90, 170, 90, usableWidth - (90 + 170 + 90)];
  const cellHeight = 20;

  const drawRow = (y, cells) => {
    let x = margin;
    cells.forEach((text, i) => {
      doc.rect(x, y, colWidths[i], cellHeight).stroke("#000");
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#000")
        .text(text || "", x + 4, y + 5, {
          width: colWidths[i] - 8,
          height: cellHeight - 4,
        });
      x += colWidths[i];
    });
  };

  drawRow(y, ["UHID", data.uhid, "Consultation Date", data.consultation_date]);
  drawRow((y += cellHeight), ["Patient Name", data.patient_name, "Consultation Type", data.consultation_type]);
  drawRow((y += cellHeight), ["DOB / Age / Sex", data.dob_age_sex, "Consultation", data.consultation]);

  // ===== Doctor Name Row with Barcode =====
  y += cellHeight;

  // Generate and draw barcode
  try {
    const barcodeBuffer = await bwipjs.toBuffer({
      bcid: "code128",               // Barcode type
      text: data.uhid || "UHID12345", // Text to encode
      scale: 2,                      // 2x scaling
      height: 4,                    // bar height (mm)
      includetext: false,
      textxalign: "center",
    });

    // Draw the row first
    let x = margin;

    // Left cell (Doctor Name label)
    doc.rect(x, y, colWidths[0], cellHeight).stroke("#000");
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#000")
      .text("Doctor Name", x + 4, y + 5, {
        width: colWidths[0] - 8,
        height: cellHeight - 4,
      });
    x += colWidths[0];

    // Second cell (Doctor’s Name)
    doc.rect(x, y, 260, cellHeight).stroke("#000");
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#000")
      .text(data.doctor || "-", x + 4, y + 5, {
        width: 260,
        height: cellHeight - 4,
      });
    x += 260;

    // Merge last two cells for barcode
    const barcodeCellWidth = colWidths[3];
    doc.rect(x, y, barcodeCellWidth, cellHeight).stroke("#000");

    const barcodeWidth = barcodeCellWidth - 8;
    const barcodeX = x + 4;
    const barcodeY = y + 2;
    doc.image(barcodeBuffer, barcodeX, barcodeY, { width: barcodeWidth });
  } catch (err) {
    console.error("Barcode generation failed:", err);
  }

  drawRow((y += cellHeight), ["Department", data.department, "Specialization", data.specialization]);

  y += sectionGap;

  // ===== VITALS =====
  if (data.availableVitals.length > 0) {
    // doc.font("Helvetica-Bold").text("Vitals:", margin, y);
    y += 14;

    let x = margin;
    const colGap = 110;
    data.availableVitals.forEach((v, i) => {
      if (i > 0 && i % 5 === 0) {
        y += 16;
        x = margin;
      }
      doc.font("Helvetica-Bold").text(`${v.label}:`, x, y);
      const labelWidth = doc.widthOfString(`${v.label}: `);
      doc.font("Helvetica").text(`${v.value}`, x + labelWidth + 4, y);
      x += colGap;
    });

  }
  y += sectionGap;

  const addSection = (label, value) => {
    if (!value) return;

    doc.font("Helvetica-Bold").text(`${label}:`, margin, y);
    y += 12;

    doc.font("Helvetica");
    const textHeight = doc.heightOfString(value, { width: 480 });
    doc.text(value, margin, y, { width: 480 });
    y += textHeight + 12; // add spacing after text
  };

  // Usage:
  addSection("Chief Complaints", data.complaints);
  addSection("Examination", data.examination);
  addSection("Recommendations", data.recommendations);

  // ===== MEDICATIONS =====
  if (data.medications?.length > 0) {
    doc.font("Helvetica-Bold").fontSize(10).text("Medications:", margin, y);
    y += 16;

    const medTable = {
      headers: ["#", "Name", "Dosage", "Frequency", "Route", "Duration", "Remarks"],
      colWidths: [25, 130, 70, 70, 60, 70, usableWidth - (25 + 130 + 70 + 70 + 60 + 70)],
      rowHeight: 20,
    };

    const drawMedRow = (y, values, isHeader = false) => {
      let x = margin;
      values.forEach((text, i) => {
        if (isHeader) {
          doc.rect(x, y, medTable.colWidths[i], medTable.rowHeight).fillAndStroke("#f2f2f2", "#000");
        } else {
          doc.rect(x, y, medTable.colWidths[i], medTable.rowHeight).stroke("#000");
        }

        doc
          .font(isHeader ? "Helvetica-Bold" : "Helvetica")
          .fontSize(9)
          .fillColor("#000")
          .text(text || "", x + 4, y + 5, {
            width: medTable.colWidths[i] - 8,
          });

        x += medTable.colWidths[i];
      });
    };

    drawMedRow(y, medTable.headers, true);
    y += medTable.rowHeight;

    data.medications.forEach((m, i) => {
      drawMedRow(y, [
        i + 1,
        m.name,
        m.dosage,
        m.frequency,
        m.route || "",
        m.duration || "",
        m.remarks || "",
      ]);
      y += medTable.rowHeight;
    });

    y += sectionGap;
  }

  // ===== SIGNATURE =====
  y += 40;
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .text(data.doctor, margin, y, { align: "right" })
    .font("Helvetica")
    .fontSize(9)
    .text(data.doctor_qualifications || "", margin, y + 14, { align: "right" })
    .text(data.doctor_specialization || "", margin, y + 26, { align: "right" })
    .text(data.doctor_regno || "", margin, y + 38, { align: "right" });

  doc.end();
  return new Promise((resolve) => stream.on("finish", () => resolve(outputPath)));
};

module.exports = { generateOpdSummary };

const fs = require('fs');
const PDFDocument = require('pdfkit');
const opdSummaryTemplate = require('../utils/pdf-templates/opd_summary');
const invoiceTemplate = require('../utils/pdf-templates/invoiceTemplate');

const templates = {
  opd_summary: opdSummaryTemplate,
  invoice: invoiceTemplate,
};

function generatePdf(templateName, data, outputPath) {
  //console.log("--------------------",templateName);
  const template = templates[templateName];
  if (!template) throw new Error(`Template "${templateName}" not found`);

  const doc = new PDFDocument({ margin: 40 });
  const writeStream = fs.createWriteStream(outputPath);
  doc.pipe(writeStream);

  template(doc, data);

  return new Promise((resolve, reject) => {
    writeStream.on('finish', () => resolve(outputPath));
    writeStream.on('error', reject);
  });
}

module.exports = { generatePdf };

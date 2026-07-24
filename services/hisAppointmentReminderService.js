const ExcelJS = require('exceljs');
const axios = require('axios');

exports.readExcelFromUrl = async (fileUrl) => {
  const response = await axios.get(fileUrl, {
    responseType: 'arraybuffer'
  });

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(response.data);

  const worksheet = workbook.getWorksheet(1);

  const rows = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header

    rows.push({
      name: row.getCell(1).value,
      mobile: row.getCell(2).value,
      message: row.getCell(3).value,
    });
  });

  return rows;
}
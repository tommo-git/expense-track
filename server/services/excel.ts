import ExcelJS from "exceljs";
import { Receipt } from "@shared/schema";

export async function createWeeklyWorkbook(userId: string, isoWeek: string, receipts: Receipt[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(`Week ${isoWeek}`);

  // Set up headers
  worksheet.columns = [
    { header: "Date", key: "date", width: 12 },
    { header: "Time", key: "time", width: 8 },
    { header: "Merchant", key: "merchant", width: 20 },
    { header: "Category", key: "category", width: 15 },
    { header: "Net Amount", key: "net", width: 12 },
    { header: "VAT", key: "vat", width: 10 },
    { header: "Gross Amount", key: "gross", width: 12 },
    { header: "Currency", key: "currency", width: 10 },
    { header: "Receipt ID", key: "id", width: 15 },
  ];

  // Style headers
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE3F2FD" }
  };

  // Add data rows
  receipts.forEach((receipt) => {
    worksheet.addRow({
      date: receipt.date,
      time: receipt.time,
      merchant: receipt.merchant,
      category: receipt.category,
      net: parseFloat(receipt.net),
      vat: parseFloat(receipt.vat),
      gross: parseFloat(receipt.gross),
      currency: receipt.currency,
      id: receipt.id,
    });
  });

  // Add totals row
  if (receipts.length > 0) {
    const totalRow = worksheet.addRow({
      date: "",
      time: "",
      merchant: "TOTAL",
      category: "",
      net: { formula: `SUM(E2:E${receipts.length + 1})` },
      vat: { formula: `SUM(F2:F${receipts.length + 1})` },
      gross: { formula: `SUM(G2:G${receipts.length + 1})` },
      currency: receipts[0].currency,
      id: "",
    });

    totalRow.font = { bold: true };
    totalRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFCE4EC" }
    };
  }

  // Format currency columns
  ["E", "F", "G"].forEach(col => {
    worksheet.getColumn(col).numFmt = '"£"#,##0.00';
  });

  // Add borders
  worksheet.eachRow((row, rowNumber) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });
  });

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export function getISOWeek(date: Date): string {
  const year = date.getFullYear();
  const startDate = new Date(year, 0, 1);
  const days = Math.floor((date.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000));
  const week = Math.ceil((days + startDate.getDay() + 1) / 7);
  return `${year}-W${week.toString().padStart(2, "0")}`;
}

export function getCurrentISOWeek(): string {
  return getISOWeek(new Date());
}

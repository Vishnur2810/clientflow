import PDFDocument from 'pdfkit';
import { displayDate, today } from './dates';

export interface Report {
  type: string;
  title: string;
  columns: string[];
  summary: [string, number][];
  rows: { id: string; sample: boolean; cells: string[] }[];
}

/** Quotes the value, and stops spreadsheets from running text such as "=1+1" as a formula. Phone numbers stay as they are. */
function csvCell(value: string) {
  const risky = /^[=+\-@\t\r]/.test(value) && !/^\+?[\d\s()-]+$/.test(value);
  return `"${(risky ? `'${value}` : value).replaceAll('"', '""')}"`;
}

export function toCsv(report: Report) {
  const lines = [[...report.columns, 'Sample record'], ...report.rows.map((r) => [...r.cells, r.sample ? 'Yes' : 'No'])];
  // The first character tells Excel that the file is UTF-8.
  return '\uFEFF' + lines.map((line) => line.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const PINK = '#BE185D';
const INK = '#2B1620';
const MUTED = '#76606A';

export function toPdf(report: Report, out: NodeJS.WritableStream) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true, info: { Title: `ClientFlow ${report.title}` } });
  doc.pipe(out);
  const left = 36;
  const width = doc.page.width - left * 2;
  const bottom = doc.page.height - 54;
  const weights = report.columns.map((c, i) => (i < 2 ? 1.6 : c === 'Email' || c === 'Services' || c === 'Service' ? 1.4 : 0.95));
  const unit = width / weights.reduce((a, b) => a + b, 0);
  const x = (i: number) => left + weights.slice(0, i).reduce((a, b) => a + b, 0) * unit;

  doc.font('Helvetica-Bold').fontSize(18).fillColor(PINK).text(report.title, left, 36);
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`BASIXERA TECH, ClientFlow. Created ${displayDate(today())}`, left, 60);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(report.summary.map(([name, n]) => `${name}: ${n}`).join('     '), left, 80);

  const header = (y: number) => {
    doc.rect(left, y, width, 20).fill(PINK);
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
    report.columns.forEach((c, i) => doc.text(c, x(i) + 5, y + 6, { width: weights[i] * unit - 10, lineBreak: false }));
    return y + 20;
  };

  let y = header(102);
  report.rows.forEach((row, index) => {
    const cells = row.cells.map((c, i) => (i === 0 && row.sample ? `${c} (sample)` : c));
    doc.font('Helvetica').fontSize(8);
    const height = Math.max(...cells.map((c, i) => doc.heightOfString(c || ' ', { width: weights[i] * unit - 10 }))) + 10;
    if (y + height > bottom) {
      doc.addPage();
      y = header(36);
    }
    if (index % 2) doc.rect(left, y, width, height).fill('#FDF2F8');
    doc.font('Helvetica').fontSize(8).fillColor(INK);
    cells.forEach((c, i) => doc.text(c, x(i) + 5, y + 5, { width: weights[i] * unit - 10 }));
    y += height;
  });
  if (!report.rows.length) doc.font('Helvetica').fontSize(10).fillColor(MUTED).text('No records match these filters.', left, y + 12);

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    // Without this, writing inside the bottom margin would start a new page.
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(`Page ${i + 1} of ${count}`, left, doc.page.height - 30, { width, align: 'right' });
  }
  doc.end();
}

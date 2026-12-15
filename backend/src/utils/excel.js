import ExcelJS from 'exceljs';

export async function generarExcelBuffer({ sheetName = 'Datos', columns = [], rows = [] }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Abarrotec POS';
  wb.created = new Date();

  const ws = wb.addWorksheet(sheetName.slice(0, 31));
  ws.columns = columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width || Math.max(14, String(c.header).length + 4),
  }));

  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5E35B1' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const r of rows) {
    const clean = {};
    for (const c of columns) {
      clean[c.key] = r[c.key] ?? '';
    }
    ws.addRow(clean);
  }

  columns.forEach((c, idx) => {
    if (c.numFmt) {
      ws.getColumn(idx + 1).numFmt = c.numFmt;
    }
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generarCsvBuffer({ columns = [], rows = [] }) {
  const esc = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [columns.map((c) => esc(c.header)).join(',')];
  for (const r of rows) {
    lines.push(columns.map((c) => esc(r[c.key])).join(','));
  }
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

export async function enviarArchivoTabla(res, { formato = 'xlsx', filenameBase = 'reporte', sheetName = 'Reporte', columns, rows }) {
  const fmt = String(formato).toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  if (fmt === 'csv') {
    const buf = generarCsvBuffer({ columns, rows });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
    return res.send(buf);
  }
  const buf = await generarExcelBuffer({ sheetName, columns, rows });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.xlsx"`);
  return res.send(buf);
}

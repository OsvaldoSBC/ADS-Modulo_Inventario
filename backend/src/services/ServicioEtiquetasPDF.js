import PDFDocument from 'pdfkit';
import bwipjs from 'bwip-js';

function esEan13Valido(codigo) {
  if (!/^\d{13}$/.test(codigo)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const d = Number(codigo[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(codigo[12]);
}

async function renderBarcodePng(codigo) {
  const bcid = esEan13Valido(codigo) ? 'ean13' : 'code128';
  try {
    return await bwipjs.toBuffer({
      bcid,
      text: String(codigo),
      scale: 2,
      height: 11,
      includetext: true,
      textxalign: 'center',
      textsize: 9,
      paddingwidth: 4,
      paddingheight: 2,
    });
  } catch {
    return await bwipjs.toBuffer({
      bcid: 'code128',
      text: String(codigo),
      scale: 2,
      height: 11,
      includetext: true,
      textxalign: 'center',
      textsize: 9,
      paddingwidth: 4,
      paddingheight: 2,
    });
  }
}

export async function generarEtiquetasPdfBuffer({
  items = [],
  formato = 'ADHESIVA_58',
  incluirPrecio = true,
  incluirUnidad = true,
}) {
  const fmt = ['ADHESIVA_58', 'ADHESIVA_80', 'CENEFA'].includes(String(formato).toUpperCase())
    ? String(formato).toUpperCase()
    : 'ADHESIVA_58';

  const expanded = [];
  for (const it of items) {
    const copias = Math.max(1, Math.min(200, Number(it.copias || 1)));
    const img = await renderBarcodePng(it.codigo);
    for (let c = 0; c < copias; c += 1) {
      expanded.push({ ...it, img });
    }
  }

  if (fmt === 'CENEFA') {
    const doc = new PDFDocument({ size: 'LETTER', margin: 24 });
    const chunks = [];
    doc.on('data', (d) => chunks.push(d));

    const cols = 2;
    const rowsPerPage = 6;
    const cardW = 268;
    const cardH = 108;
    const gapX = 16;
    const gapY = 12;

    expanded.forEach((it, idx) => {
      if (idx > 0 && idx % (cols * rowsPerPage) === 0) doc.addPage();
      const slot = idx % (cols * rowsPerPage);
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const x = 24 + col * (cardW + gapX);
      const y = 24 + row * (cardH + gapY);

      doc.roundedRect(x, y, cardW, cardH, 6).lineWidth(0.8).stroke('#CBD5E1');
      doc.fillColor('#121926').font('Helvetica-Bold').fontSize(10).text(it.descripcion, x + 10, y + 8, {
        width: cardW - 20,
        height: 24,
        ellipsis: true,
      });

      doc.image(it.img, x + 12, y + 36, { fit: [148, 56] });

      if (incluirPrecio) {
        doc.fillColor('#5E35B1').font('Helvetica-Bold').fontSize(18).text(`$${Number(it.precio_venta).toFixed(2)}`, x + 164, y + 40, {
          width: cardW - 174,
          align: 'right',
        });
      }
      if (incluirUnidad) {
        doc.fillColor('#4B5565').font('Helvetica').fontSize(8.5).text(it.unidad_venta || '', x + 164, y + 66, {
          width: cardW - 174,
          align: 'right',
        });
      }
    });

    return await new Promise((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.end();
    });
  }

  // Etiqueta adhesiva termica 58mm (164pt) o 80mm (226pt)
  const wPt = fmt === 'ADHESIVA_80' ? 226.77 : 164.41;
  const hPt = fmt === 'ADHESIVA_80' ? 124 : 104;
  const doc = new PDFDocument({ autoFirstPage: false });
  const chunks = [];
  doc.on('data', (d) => chunks.push(d));

  for (const it of expanded) {
    doc.addPage({ size: [wPt, hPt], margin: 8 });
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(fmt === 'ADHESIVA_80' ? 9.5 : 8).text(it.descripcion, 8, 7, {
      width: wPt - 16,
      height: 20,
      align: 'center',
      ellipsis: true,
    });

    doc.image(it.img, 10, 28, { fit: [wPt - 20, 44], align: 'center' });

    const pie = [
      incluirPrecio ? `$${Number(it.precio_venta).toFixed(2)}` : '',
      incluirUnidad ? String(it.unidad_venta || '') : '',
    ]
      .filter(Boolean)
      .join(' · ');

    if (pie) {
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(fmt === 'ADHESIVA_80' ? 11 : 9.5).text(pie, 8, hPt - 22, {
        width: wPt - 16,
        align: 'center',
      });
    }
  }

  return await new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.end();
  });
}

export async function generarListaPreciosPdfBuffer({
  items = [],
  incluirMayoreo = true,
  incluirPromociones = true,
  agruparPorDepto = false,
}) {
  const doc = new PDFDocument({ size: 'LETTER', margin: 36 });
  const chunks = [];
  doc.on('data', (d) => chunks.push(d));

  doc.rect(36, 30, 540, 44).fill('#5E35B1');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text('Abarrotec · Lista Comercial de Precios', 48, 40);
  doc.font('Helvetica').fontSize(9).text(`Generada: ${new Date().toISOString().slice(0, 10)}`, 48, 59);

  let y = 92;

  const drawHeader = () => {
    doc.rect(36, y, 540, 20).fill('#EDE7F6');
    doc.fillColor('#364152').font('Helvetica-Bold').fontSize(8.5);
    doc.text('Código', 42, y + 6, { width: 88 });
    doc.text('Producto', 132, y + 6, { width: 175 });
    doc.text('Unidad', 310, y + 6, { width: 48 });
    doc.text('Precio', 360, y + 6, { width: 58, align: 'right' });
    if (incluirMayoreo || incluirPromociones) {
      doc.text('Escalas / Promoción', 426, y + 6, { width: 144 });
    }
    y += 24;
  };

  const ordered = agruparPorDepto
    ? [...items].sort((a, b) => a.departamento.localeCompare(b.departamento) || a.descripcion.localeCompare(b.descripcion))
    : items;

  drawHeader();
  let lastDepto = null;

  for (const it of ordered) {
    if (y > 725) {
      doc.addPage();
      y = 40;
      drawHeader();
    }

    if (agruparPorDepto && it.departamento !== lastDepto) {
      lastDepto = it.departamento;
      doc.rect(36, y, 540, 16).fill('#F8FAFC');
      doc.fillColor('#5E35B1').font('Helvetica-Bold').fontSize(8.5).text(lastDepto, 42, y + 4);
      y += 18;
    }

    const extraParts = [];
    if (incluirMayoreo && it.mayoreo_texto) extraParts.push(it.mayoreo_texto);
    if (incluirPromociones && it.promocion_texto) extraParts.push(it.promocion_texto);

    doc.fillColor('#121926').font('Helvetica').fontSize(8.5);
    doc.text(it.codigo_barras_principal || it.sku, 42, y + 2, { width: 88, ellipsis: true });
    doc.text(it.descripcion, 132, y + 2, { width: 175, ellipsis: true });
    doc.text(it.unidad_venta, 310, y + 2, { width: 48 });
    doc.font('Helvetica-Bold').text(`$${Number(it.precio_venta).toFixed(2)}`, 360, y + 2, { width: 58, align: 'right' });
    if (incluirMayoreo || incluirPromociones) {
      doc.font('Helvetica').fillColor('#4B5565').text(extraParts.join(' | ') || '—', 426, y + 2, {
        width: 144,
        ellipsis: true,
      });
    }

    y += 18;
    doc.moveTo(36, y - 2).lineTo(576, y - 2).lineWidth(0.4).stroke('#E3E8EF');
  }

  return await new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.end();
  });
}

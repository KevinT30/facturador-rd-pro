import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Database } from "@/integrations/supabase/types";
import { formatFecha, formatRD, padId } from "@/lib/format";

export type Invoice = Database["public"]["Views"]["v_facturas"]["Row"];
export type InvoiceLine = Database["public"]["Views"]["v_factura_lineas"]["Row"];

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const result: string[] = [];
  for (const paragraph of text.replace(/\r/g, "").split("\n")) {
    let line = "";
    for (const char of paragraph) {
      if (line && font.widthOfTextAtSize(line + char, size) > width) {
        const space = line.lastIndexOf(" ");
        if (space > 0) {
          result.push(line.slice(0, space));
          line = line.slice(space + 1);
        } else {
          result.push(line);
          line = "";
        }
      }
      line += char;
    }
    result.push(line.trimEnd());
  }
  return result;
}

/** Builds from saved invoice data; no screenshots or invoice mutations. */
export async function createInvoicePDF(invoice: Invoice, lines: InvoiceLine[], fontBytes: Uint8Array) {
  if (invoice.id === null) throw new Error("La factura no tiene identificador.");
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  pdf.setTitle(`Factura #${padId(invoice.id)} · FacturaPro`);
  pdf.setAuthor("FacturaPro");
  let page: PDFPage = pdf.addPage([595.28, 841.89]);
  let y = 792;
  const text = (value: string, x: number, at: number, size = 10) =>
    page.drawText(value, { x, y: at, size, font });
  const right = (value: string, x: number, at: number, size = 10) =>
    text(value, x - font.widthOfTextAtSize(value, size), at, size);
  const newPage = () => {
    page = pdf.addPage([595.28, 841.89]);
    y = 790;
    text(`FacturaPro · Factura #${padId(invoice.id ?? 0)}`, 44, y, 11);
    y -= 30;
  };
  const block = (value: string, size = 10) => {
    for (const line of wrap(value, font, size, 507)) {
      if (y < 65) newPage();
      text(line, 44, y, size);
      y -= size + 6;
    }
  };
  block("FacturaPro", 23);
  block("República Dominicana", 10);
  y -= 10;
  block(`Factura #${padId(invoice.id)} · ${invoice.estado ?? ""}`, 15);
  block(`Fecha: ${formatFecha(invoice.fecha)}`);
  y -= 10;
  block(`Cliente: ${invoice.cliente ?? ""}`);
  block(`RNC/Cédula: ${invoice.rnc_cedula ?? ""}`);
  block(`Condición de pago: ${invoice.condicion ?? ""}`);
  if (invoice.fecha_vencimiento) block(`Vencimiento: ${formatFecha(invoice.fecha_vencimiento)}`);
  block(`Vendedor: ${invoice.vendedor ?? ""}`);
  y -= 18;

  const tableHeader = () => {
    text("#", 44, y);
    text("Artículo", 70, y);
    right("Cant.", 350, y);
    right("Precio", 448, y);
    right("Subtotal", 551, y);
    y -= 10;
    page.drawLine({ start: { x: 44, y }, end: { x: 551, y }, thickness: 0.6 });
    y -= 18;
  };
  if (y < 100) newPage();
  tableHeader();
  lines.forEach((line, index) => {
    const description = wrap(line.articulo ?? "", font, 9, 236);
    const height = Math.max(28, description.length * 14 + 12);
    if (y - Math.min(height, 620) < 65) { newPage(); tableHeader(); }
    text(String(index + 1), 44, y, 9);
    right(String(line.cantidad ?? 0), 350, y, 9);
    right(formatRD(Number(line.precio)), 448, y, 9);
    right(formatRD(Number(line.subtotal)), 551, y, 9);
    for (const part of description) {
      if (y < 65) { newPage(); tableHeader(); }
      text(part, 70, y, 9);
      y -= 14;
    }
    y -= 14;
  });
  if (y < 110) newPage();
  page.drawLine({ start: { x: 44, y }, end: { x: 551, y }, thickness: 0.6 });
  y -= 28;
  text("Total", 44, y, 14);
  right(formatRD(Number(invoice.total)), 551, y, 14);
  y -= 32;
  if (invoice.comentario) block(`Comentario: ${invoice.comentario}`);
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`Página ${i + 1} de ${pages.length}`, { x: 44, y: 35, size: 8, font }));
  return pdf.save();
}
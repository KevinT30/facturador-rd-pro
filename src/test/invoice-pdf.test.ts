import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { createInvoicePDF, type Invoice, type InvoiceLine } from "@/lib/invoice-pdf";

const fontBytes = new Uint8Array(readFileSync("public/fonts/invoice.ttf"));
const invoice: Invoice = {
  id: 12, cliente: "Comercial Muñoz", cliente_id: 1, rnc_cedula: "123456789",
  comentario: "Entrega en recepción. Gracias por su compra.", comision: 250, comision_pct: 5,
  condicion: "A crédito 30 días", condicion_id: 1, created_at: null, created_by: null,
  dias: 30, estado: "Emitida", fecha: "2026-12-10", fecha_vencimiento: "2027-01-09",
  total: 5000, vendedor: "José Pérez", vendedor_id: 1,
};
const line: InvoiceLine = {
  id: 1, factura_id: 12, articulo: "Artículo de facturación", articulo_id: 1,
  cantidad: 2, precio: 2500, subtotal: 5000, cliente: invoice.cliente, cliente_id: 1,
  condicion: invoice.condicion, condicion_id: 1, estado: "Emitida", fecha: invoice.fecha,
  vendedor: invoice.vendedor, vendedor_id: 1,
};

describe("Invoice PDF generation", () => {
  it("produces a readable A4 PDF from a saved invoice", async () => {
    const bytes = await createInvoicePDF(invoice, [line], fontBytes);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPages()[0]?.getSize()).toEqual({ width: 595.28, height: 841.89 });
  });

  it("paginates a long invoice instead of clipping its lines", async () => {
    const lines = Array.from({ length: 80 }, (_, i) => ({ ...line, id: i + 1 }));
    const pdf = await PDFDocument.load(await createInvoicePDF(invoice, lines, fontBytes));
    expect(pdf.getPageCount()).toBeGreaterThan(3);
  });

  it("rejects an invoice without a saved identifier", async () => {
    await expect(createInvoicePDF({ ...invoice, id: null }, [line], fontBytes)).rejects.toThrow();
  });
});
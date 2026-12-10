import { useEffect, useState } from "react";
import { Download, LoaderCircle, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deliverFile } from "@/lib/download";
import { padId } from "@/lib/format";
import type { Invoice, InvoiceLine } from "@/lib/invoice-pdf";

export function InvoiceDownload({ invoice, lines }: { invoice: Invoice; lines: InvoiceLine[] }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setBlob(null);
    setError(false);
    async function prepare() {
      try {
        const [{ createInvoicePDF }, response] = await Promise.all([
          import("@/lib/invoice-pdf"),
          fetch("/fonts/invoice.ttf"),
        ]);
        if (!response.ok) throw new Error("No se pudo cargar la fuente del PDF.");
        const bytes = await createInvoicePDF(invoice, lines, new Uint8Array(await response.arrayBuffer()));
        if (!cancelled) setBlob(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      } catch {
        if (!cancelled) {
          setError(true);
          toast.error("No se pudo preparar el PDF. Intenta de nuevo.");
        }
      }
    }
    void prepare();
    return () => { cancelled = true; };
  }, [invoice, lines, attempt]);

  return (
    <Button
      variant="outline"
      disabled={!blob && !error}
      onClick={() => {
        if (error) { setAttempt((value) => value + 1); return; }
        if (!blob || invoice.id === null) return;
        void deliverFile(blob, `factura-${padId(invoice.id)}.pdf`).catch(() =>
          toast.error("No se pudo descargar el PDF. Intenta de nuevo."),
        );
      }}
    >
      {error ? <RotateCw className="h-4 w-4" /> : blob ? <Download className="h-4 w-4" /> : <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
      {error ? "Reintentar PDF" : blob ? "Descargar PDF" : "Preparando PDF…"}
    </Button>
  );
}
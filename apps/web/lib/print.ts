// Universal browser print & PDF preview helper: loads receipt, KOT, or
// report HTML into an in-app preview dialog with direct "Save as PDF / Print"
// and "Download" actions — zero physical/USB thermal printer hardware required.
import { canPrintOnDevice, printHtmlOnDevice } from "@/lib/device-print";
import { toast } from "@/lib/toast";
import type { KotTicket } from "@/hooks/use-kds";

export interface PrintPreviewDocument {
  id: string;
  title: string;
  filename: string;
  html: string;
  wide?: boolean;
}

type PreviewListener = (doc: PrintPreviewDocument | null) => void;

const listeners = new Set<PreviewListener>();
let currentDoc: PrintPreviewDocument | null = null;

function notify(doc: PrintPreviewDocument | null) {
  currentDoc = doc;
  for (const l of listeners) l(doc);
}

export function subscribePrintPreview(listener: PreviewListener): () => void {
  listeners.add(listener);
  listener(currentDoc);
  return () => {
    listeners.delete(listener);
  };
}

export function closePrintPreview() {
  notify(null);
}

export function openHtmlPreview(opts: {
  title: string;
  filename: string;
  html: string;
  wide?: boolean;
}) {
  if (canPrintOnDevice()) {
    void printHtmlOnDevice(opts.html, opts.title);
    return;
  }
  notify({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: opts.title,
    filename: opts.filename,
    html: opts.html,
    wide: opts.wide,
  });
}

/** Bill figures the cashier has typed but not yet saved (see receipt route). */
export type BillQuery = Record<string, string | number | undefined>;

export function billQueryString(adj: BillQuery = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(adj)) {
    if (v !== undefined && v !== "" && v !== 0) q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `&${s}` : "";
}

function fetchAndPreview(url: string, opts: { title: string; filename: string; wide?: boolean }) {
  void fetch(url, { credentials: "include" })
    .then(async (r) => {
      if (!r.ok) {
        const text = await r.text().catch(() => "");
        let msg = `Could not load ${opts.title.toLowerCase()} (${r.status})`;
        try {
          const parsed = JSON.parse(text) as { message?: string };
          if (parsed?.message) msg = parsed.message;
        } catch {
          // ignore non-JSON body
        }
        throw new Error(msg);
      }
      return r.text();
    })
    .then((html) => {
      if (canPrintOnDevice()) {
        return printHtmlOnDevice(html, opts.title);
      }
      openHtmlPreview({
        title: opts.title,
        filename: opts.filename,
        html,
        wide: opts.wide,
      });
    })
    .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Could not load document preview"));
}

/** Browser PDF preview of the bill (open order) or receipt (paid order). */
export function openReceiptPrint(orderId: string, branchId: string, adj: BillQuery = {}) {
  const url = `/api/v1/orders/${orderId}/receipt?branchId=${branchId}${billQueryString(adj)}&t=${Date.now()}`;
  fetchAndPreview(url, {
    title: "Bill / Receipt (PDF)",
    filename: `urbanbite-bill-${orderId.slice(0, 8)}.html`,
  });
}

/** Browser PDF preview of the Kitchen Order Ticket (KOT). */
export function openKotPrint(orderId: string, branchId: string) {
  const url = `/api/v1/orders/${orderId}/kot?branchId=${branchId}&t=${Date.now()}`;
  fetchAndPreview(url, {
    title: "Kitchen Order Ticket (PDF)",
    filename: `urbanbite-kot-${orderId.slice(0, 8)}.html`,
  });
}

function escHtml(v: string | number | null | undefined): string {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** Builds a clean printable Kitchen Ticket HTML directly from KDS ticket data (no USB printer needed). */
export function openKotTicketPreview(ticket: KotTicket) {
  const customerName = ticket.order.customer?.name || ticket.order.guestName || null;
  const customerPhone = ticket.order.customer?.phone || null;
  const whereLabel = ticket.order.table
    ? `Table ${ticket.order.table.name ?? ticket.order.table.number}`
    : ticket.order.type.replaceAll("_", " ");
  const created = new Date(ticket.createdAt).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const itemRows = ticket.items
    .map((item) => {
      const mods = item.orderItem.modifiers
        .map((m) => `<div class="sub">+ ${escHtml(m.nameSnapshot)}</div>`)
        .join("");
      const note = item.orderItem.kitchenNote
        ? `<div class="note">Note: ${escHtml(item.orderItem.kitchenNote)}</div>`
        : "";
      return `<tr><td class="qty">${item.orderItem.quantity}×</td><td><strong>${escHtml(item.orderItem.nameSnapshot)}</strong>${mods}${note}</td></tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Kitchen Ticket #${escHtml(ticket.order.orderNumber)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; color: #111; background: #fff; }
  .ticket { width: 100%; max-width: 80mm; margin: 0 auto; }
  h1 { margin: 0; font-size: 16px; text-align: center; letter-spacing: 0.04em; text-transform: uppercase; }
  .meta { font-size: 12px; color: #444; margin: 6px 0; line-height: 1.45; }
  .badge { display: inline-block; border: 1px solid #111; padding: 1px 6px; font-size: 11px; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; }
  hr { border: 0; border-top: 1px dashed #999; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 5px 0; vertical-align: top; }
  .qty { width: 38px; font-size: 15px; font-weight: 700; }
  .sub { font-size: 11px; color: #444; margin-top: 2px; }
  .note { font-size: 11px; font-weight: 600; color: #9a3412; margin-top: 2px; }
  .footer { text-align: center; font-size: 11px; color: #666; margin-top: 8px; }
  @page { size: 80mm auto; margin: 4mm; }
</style>
</head>
<body>
  <div class="ticket">
    <h1>UrbanBite · Kitchen Ticket</h1>
    <div style="text-align:center;margin-top:4px;">
      ${ticket.isPriority ? '<span class="badge">PRIORITY</span> ' : ""}
      <span class="badge">${escHtml(ticket.status)}</span>
    </div>
    <hr>
    <div class="meta">
      <strong>Order #${escHtml(ticket.order.orderNumber)}</strong> · ${escHtml(whereLabel)}<br>
      Ticket: #${escHtml(ticket.ticketNumber)}${ticket.station ? ` · ${escHtml(ticket.station.name)}` : ""}<br>
      ${customerName ? `Guest: ${escHtml(customerName)}${customerPhone ? ` (${escHtml(customerPhone)})` : ""}<br>` : ""}
      ${ticket.prepMinutes ? `Prep Target: ${escHtml(ticket.prepMinutes)} min<br>` : ""}
      Time: ${escHtml(created)}
    </div>
    ${ticket.order.notes ? `<hr><div class="note">Order Note: ${escHtml(ticket.order.notes)}</div>` : ""}
    <hr>
    <table><tbody>${itemRows}</tbody></table>
    <hr>
    <div class="footer">UrbanBite Dhaka · Kitchen Copy</div>
  </div>
</body>
</html>`;

  openHtmlPreview({
    title: `Kitchen Ticket · #${ticket.order.orderNumber}`,
    filename: `urbanbite-kot-${ticket.order.orderNumber}.html`,
    html,
  });
}

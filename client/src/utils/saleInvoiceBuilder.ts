const ADJ_LABELS: Record<string, string> = {
  Freight: "Freight Charges (+)", Loading: "Loading/Unloading (+/-)",
  RoundOff: "Round Off (+/-)", Discount: "Discount (−)",
};

export interface InvoiceOpts {
  branchName: string;
  branchGst: string;
  billNo: string | number;
  billDate: string;
  isReprint?: boolean;
  customerLabel: string;
  customerType: string;
  gstin?: string;
  billingAddr?: string;
  shippingAddr?: string;
  locationLabel?: string;
  saleType: string;
  narration?: string;
  items: { name: string; qty: number; rate: number; taxable: number; taxPct: number; taxAmt: number; total: number }[];
  adjRows: { label: string; isAdd: boolean; amount: number }[];
  subtotal: number;
  taxTotal: number;
  netAmount: number;
  cashPaid: number;
  creditAmt: number;
  showGst: boolean;
}

export function buildInvoiceHTML(opts: InvoiceOpts): string {
  const f = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const colSpan = opts.showGst ? 7 : 5;
  const stLabel = opts.saleType === "FullCash" ? "Full Cash" : opts.saleType === "FullCredit" ? "Full Credit" : "Part Cash + Credit";
  const stBg    = opts.saleType === "FullCash" ? "#16a34a" : opts.saleType === "FullCredit" ? "#dc2626" : "#d97706";

  const itemRows = opts.items.map((r, i) => `
    <tr>
      <td class="tc bd">${i + 1}</td>
      <td class="bd">${r.name}</td>
      <td class="tr bd">${r.qty}</td>
      <td class="tr bd">₹${f(r.rate)}</td>
      ${opts.showGst ? `<td class="tr bd">₹${f(r.taxable)}</td><td class="tc bd">${r.taxPct}%</td><td class="tr bd">₹${f(r.taxAmt)}</td>` : ""}
      <td class="tr bd fw">₹${f(r.total)}</td>
    </tr>`).join("");

  const adjHTML = opts.adjRows.map(a => `
    <tr style="background:#fffdf0">
      <td colspan="${colSpan - 1}" class="tr bd si">${ADJ_LABELS[a.label] ?? a.label}</td>
      <td class="tr bd" style="color:${a.isAdd ? "#16a34a" : "#dc2626"};font-weight:600">${a.isAdd ? "+" : "−"}₹${f(a.amount)}</td>
    </tr>`).join("");

  return `<!DOCTYPE html><html><head>
    <meta charset="utf-8">
    <title>Tax Invoice #${opts.billNo}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:'Segoe UI',Arial,sans-serif;font-size:12.5px;color:#111;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .page{max-width:800px;margin:0 auto;padding:24px 28px}
      .lh{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:12px;border-bottom:3px solid #1e3a8a;margin-bottom:0}
      .lh-left .co-name{font-size:17px;font-weight:800;color:#1e3a8a;text-transform:uppercase;letter-spacing:.5px}
      .lh-left .co-gstin{font-size:11px;color:#6b7280;margin-top:3px}
      .lh-right{text-align:right}
      .lh-right .inv-title{font-size:20px;font-weight:800;color:#1e3a8a;letter-spacing:1px}
      .lh-right .inv-title .reprint{font-size:12px;font-weight:400;color:#9ca3af;margin-left:6px}
      .bill-strip{background:#1e3a8a;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:7px 14px;font-size:12px;margin-bottom:12px}
      .bill-strip .bno{font-size:16px;font-weight:800;letter-spacing:.5px}
      .sale-badge{display:inline-block;padding:2px 10px;border-radius:4px;font-size:11px;font-weight:700;background:${stBg};color:#fff;margin-left:10px}
      .party-row{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #d1d5db;margin-bottom:12px}
      .party-cell{padding:10px 14px}
      .party-cell:first-child{border-right:1px solid #d1d5db}
      .party-cell .ph{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#6b7280;margin-bottom:5px;border-bottom:1px solid #e5e7eb;padding-bottom:4px}
      .party-cell .pname{font-size:13px;font-weight:700;color:#111;margin-bottom:3px}
      .party-cell .pinfo{font-size:11px;color:#4b5563;line-height:1.6}
      table{width:100%;border-collapse:collapse;margin-bottom:0}
      thead tr{background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      thead th{color:#fff;padding:8px 10px;font-size:11px;font-weight:700;letter-spacing:.4px;white-space:nowrap;border:1px solid #1e3a8a}
      tbody tr:nth-child(even) td{background:#f8fafc}
      tbody td{padding:7px 10px;font-size:12px;vertical-align:middle}
      tfoot td{padding:6px 10px;font-size:12px}
      .bd{border:1px solid #d1d5db}
      .tc{text-align:center}.tr{text-align:right}.fw{font-weight:700}.si{font-style:italic;color:#6b7280}
      .summary-row{display:flex;justify-content:flex-end;border:1px solid #d1d5db;border-top:none;margin-bottom:14px}
      .summary-box{width:260px;border-left:1px solid #d1d5db;padding:10px 14px}
      .srow{display:flex;justify-content:space-between;padding:3px 0;font-size:12px;border-bottom:1px dotted #e5e7eb}
      .srow:last-child{border-bottom:none}
      .srow.sub{color:#4b5563}.srow.tax{color:#b45309}
      .srow.net{font-size:14px;font-weight:800;color:#1e3a8a;border-top:2px solid #1e3a8a;padding-top:7px;margin-top:5px}
      .srow.cash{color:#16a34a;font-weight:600}.srow.credit{color:#dc2626;font-weight:600}
      .footer{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding-top:12px;border-top:1px dashed #d1d5db}
      .footer .note{font-size:10.5px;color:#6b7280;line-height:1.7}
      .footer .sign{text-align:right;font-size:11px;color:#6b7280}
      .footer .sig-line{margin-top:32px;border-top:1px solid #9ca3af;padding-top:4px;font-size:11px;font-weight:700;color:#374151}
      @media print{body{padding:0}.page{padding:12px 16px}button{display:none}}
    </style>
  </head><body><div class="page">
    <div class="lh">
      <div class="lh-left">
        <div class="co-name">${opts.branchName}</div>
        ${opts.branchGst ? `<div class="co-gstin">GSTIN: ${opts.branchGst}</div>` : ""}
      </div>
      <div class="lh-right">
        <div class="inv-title">TAX INVOICE${opts.isReprint ? `<span class="reprint">(Reprint)</span>` : ""}</div>
      </div>
    </div>
    <div class="bill-strip">
      <span>Bill No: <span class="bno">#${opts.billNo}</span><span class="sale-badge">${stLabel}</span></span>
      <span class="bdate">Date: ${opts.billDate}</span>
    </div>
    <div class="party-row">
      <div class="party-cell">
        <div class="ph">Bill To</div>
        <div class="pname">${opts.customerLabel || "Cash Customer"}</div>
        <div class="pinfo">
          ${opts.customerType ? `Type: ${opts.customerType}` : ""}
          ${opts.gstin ? `<br>GSTIN: ${opts.gstin}` : ""}
          ${opts.billingAddr ? `<br>${opts.billingAddr}` : ""}
        </div>
      </div>
      <div class="party-cell">
        <div class="ph">Invoice Details</div>
        <div class="pinfo" style="line-height:2">
          ${opts.locationLabel ? `<b>Location:</b> ${opts.locationLabel}<br>` : ""}
          ${opts.shippingAddr ? `<b>Ship To:</b> ${opts.shippingAddr}<br>` : ""}
        </div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th class="tc" style="width:32px">#</th>
          <th style="text-align:left">Item Description</th>
          <th class="tr">Qty</th>
          <th class="tr">Rate</th>
          ${opts.showGst ? '<th class="tr">Taxable</th><th class="tc">GST%</th><th class="tr">Tax Amt</th>' : ""}
          <th class="tr">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
      <tfoot>
        <tr style="background:#f1f5f9">
          <td colspan="${colSpan - 1}" class="tr bd" style="font-weight:600;color:#374151">Sub-total</td>
          <td class="tr bd fw">₹${f(opts.subtotal)}</td>
        </tr>
        ${opts.showGst && opts.taxTotal > 0 ? `<tr style="background:#fffbeb">
          <td colspan="${colSpan - 1}" class="tr bd si">Total GST</td>
          <td class="tr bd" style="color:#b45309;font-weight:600">₹${f(opts.taxTotal)}</td>
        </tr>` : ""}
        ${adjHTML}
      </tfoot>
    </table>
    <div class="summary-row">
      <div style="flex:1;padding:10px 14px;font-size:11px;color:#6b7280;border:1px solid #d1d5db;border-top:none;border-right:none">
        ${opts.narration ? `<b>Narration:</b> ${opts.narration}` : ""}
      </div>
      <div class="summary-box">
        <div class="srow sub"><span>Sub-total</span><span>₹${f(opts.subtotal)}</span></div>
        ${opts.showGst && opts.taxTotal > 0 ? `<div class="srow tax"><span>Total GST</span><span>₹${f(opts.taxTotal)}</span></div>` : ""}
        ${opts.adjRows.map(a => `<div class="srow"><span style="font-style:italic">${ADJ_LABELS[a.label] ?? a.label}</span><span style="color:${a.isAdd ? "#16a34a" : "#dc2626"}">${a.isAdd ? "+" : "−"}₹${f(a.amount)}</span></div>`).join("")}
        <div class="srow net"><span>Net Bill Amount</span><span>₹${f(opts.netAmount)}</span></div>
        ${opts.cashPaid > 0 ? `<div class="srow cash"><span>Cash Paid</span><span>₹${f(opts.cashPaid)}</span></div>` : ""}
        ${opts.creditAmt > 0 ? `<div class="srow credit"><span>Balance Due</span><span>₹${f(opts.creditAmt)}</span></div>` : ""}
      </div>
    </div>
    <div class="footer">
      <div class="note">
        Thank you for your business.<br>
        This is a computer-generated invoice.<br>
        E&amp;OE — Errors &amp; Omissions Excepted.
      </div>
      <div class="sign"><div class="sig-line">Authorised Signatory</div></div>
    </div>
  </div><script>window.onload=function(){window.print();window.onafterprint=function(){window.close();}}<\/script></body></html>`;
}

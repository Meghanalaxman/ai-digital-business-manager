import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { getPrimaryProduct } from "@/lib/db/repositories";
import { importKdpSalesReport } from "@/lib/agents/sales-analytics-agent";

const SAMPLE_KDP_TEMPLATE = `Royalty Date,Title,Author Name,ASIN,Marketplace,Transaction Type,Units Sold,Units Refunded,Net Units Sold,KENP Pages Read,Royalty,Currency
2026-12-10,ZERO TO AI AGENCY OWNER,Meghana Laxman,B0HVPF5QV3,Amazon.in,Kindle eBook,4,0,4,0,837.20,INR
2026-12-11,ZERO TO AI AGENCY OWNER,Meghana Laxman,B0HVPF5QV3,Amazon.in,Kindle eBook,6,0,6,145,1255.80,INR
2026-12-12,ZERO TO AI AGENCY OWNER,Meghana Laxman,B0HVPF5QV3,Amazon.com,Kindle eBook,2,0,2,80,4.18,USD
`;

export async function GET() {
  return new NextResponse(SAMPLE_KDP_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sample-amazon-kdp-template.csv"',
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const contentType = req.headers.get("content-type") || "";
    let productId = (await getPrimaryProduct())?.id || "";
    let filename = "kdp-report.csv";
    let content = "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      const pid = form.get("productId");
      if (typeof pid === "string" && pid) productId = pid;
      if (file instanceof File) {
        filename = file.name || filename;
        content = await file.text();
      }
    } else {
      const body = (await req.json()) as { productId?: string; filename?: string; content?: string };
      if (body.productId) productId = body.productId;
      if (body.filename) filename = body.filename;
      if (body.content) content = body.content;
    }

    if (!productId || !content.trim()) {
      return NextResponse.json({ error: "Product ID and CSV/TSV file content are required." }, { status: 400 });
    }

    const result = await importKdpSalesReport({ productId, filename, content });
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import KDP report" },
      { status: 400 }
    );
  }
}

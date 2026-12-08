import { NextRequest, NextResponse } from "next/server";
import { statusLicenca } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await statusLicenca());
}

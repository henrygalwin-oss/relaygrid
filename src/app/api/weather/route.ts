import { NextResponse } from "next/server";
import { getHyderabadWeather } from "@/services/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const weather = await getHyderabadWeather();
  return NextResponse.json(weather, { status: 200 });
}

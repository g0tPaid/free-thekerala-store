import { upiAvailable } from "@/lib/payment-settings";

export const dynamic = "force-dynamic";
export async function GET() {
  let upi = false;
  try {
    upi = await upiAvailable();
  } catch {
    console.error("Could not read payment settings");
  }
  return Response.json({ upi }, { headers: { "Cache-Control": "no-store" } });
}

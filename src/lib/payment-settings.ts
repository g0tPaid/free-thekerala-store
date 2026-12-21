import { prisma } from "@/lib/prisma";
import { cashfreeConfigured } from "@/lib/cashfree";

export async function upiAvailable() {
  if (!cashfreeConfigured()) return false;
  const settings = await prisma.siteSettings.findUnique({
    where: { id: "default" },
    select: { upiEnabled: true },
  });
  return settings?.upiEnabled === true;
}

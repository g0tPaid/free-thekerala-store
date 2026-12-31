"use server";

import { revalidatePath } from "next/cache";

import { OrderStatus } from "@/generated/prisma";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deliverOrderInvoice } from "@/lib/order-invoice";

export async function updateOrderStatus(id: string, formData: FormData) {
  await requireAdmin();
  const status = formData.get("status");

  if (typeof status !== "string") {
    return;
  }

  await prisma.order.update({
    where: { id },
    data: {
      status: status as OrderStatus,
    },
  });

  revalidatePath("/manage/orders");
  revalidatePath(`/manage/orders/${id}`);
}

export async function sendInvoice(id: string) {
  await requireAdmin();
  await deliverOrderInvoice(id);
  revalidatePath('/manage/orders/' + id);
}

ALTER TABLE "orders"
  ADD COLUMN "invoicePdf" BYTEA,
  ADD COLUMN "invoiceWhatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "invoiceDeliveryStartedAt" TIMESTAMP(3),
  ADD COLUMN "invoiceSentAt" TIMESTAMP(3),
  ADD COLUMN "invoiceDeliveryChannel" TEXT,
  ADD COLUMN "invoiceDeliveryError" TEXT,
  ADD COLUMN "invoiceWhatsappStartedAt" TIMESTAMP(3),
  ADD COLUMN "invoiceWhatsappSentAt" TIMESTAMP(3),
  ADD COLUMN "invoiceWhatsappError" TEXT;

ALTER TABLE "Subscription" ADD COLUMN "currentPeriodEnd" TIMESTAMP(3);
UPDATE "Subscription" SET "currentPeriodEnd" = "createdAt" + INTERVAL '30 days';
ALTER TABLE "Subscription" ALTER COLUMN "currentPeriodEnd" SET NOT NULL;

-- CreateTable
CREATE TABLE "Model" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "families" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "family" TEXT,
    "quantizationLevel" TEXT,
    "parameterSize" TEXT,
    "size" BIGINT,
    "modelModifiedAt" TIMESTAMP(3),
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contextLength" BIGINT,
    "provider" TEXT,
    "harness" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "runningExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Model_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Model_code_provider_key" ON "Model"("code", "provider");

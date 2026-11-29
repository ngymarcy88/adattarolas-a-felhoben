ALTER TABLE "ProcessingJob"
    ADD COLUMN "imageWidth" INTEGER,
    ADD COLUMN "imageHeight" INTEGER,
    ADD COLUMN "imageCapturedAt" VARCHAR(19),
    ADD CONSTRAINT "ProcessingJob_image_metadata_shape_check" CHECK (
        CASE WHEN "processorKey" = 'image-metadata' AND "state" = 'SUCCEEDED' THEN
            "imageWidth" IS NOT NULL AND "imageHeight" IS NOT NULL
            AND "imageWidth" BETWEEN 1 AND 20000 AND "imageHeight" BETWEEN 1 AND 20000
            AND "imageWidth"::bigint * "imageHeight" <= 40000000
            AND ("imageCapturedAt" IS NULL OR "imageCapturedAt" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$')
        ELSE "imageWidth" IS NULL AND "imageHeight" IS NULL AND "imageCapturedAt" IS NULL END
    );

BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';

SELECT json_build_object(
  'event', 'upload_confirmed_total',
  'confirmedUploads', count(DISTINCT "resourceId")
)
FROM public."AuditEvent"
WHERE "action" = 'UPLOAD_CONFIRMED'
  AND "resourceType" = 'FILE_OBJECT';

COMMIT;

import { HttpException } from '@nestjs/common';

const apiErrors = {
  IMPORT_NOT_FOUND: { status: 404, message: 'Az import nem található.' },
  TRANSFER_NOT_FOUND: { status: 404, message: 'A feltöltési művelet nem található.' },
  IMPORT_FILE_LIMIT: { status: 409, message: 'Az import elérte a fájlkorlátot.' },
  ACTIVE_IMPORT_LIMIT: { status: 409, message: 'Túl sok nyitott import van.' },
  PART_ALREADY_UPLOADED: { status: 409, message: 'Ez a rész már megérkezett.' },
  TRANSFER_SOURCE_MISMATCH: { status: 409, message: 'A kiválasztott fájl eltér az eredetitől.' },
  TRANSFER_STATE_CONFLICT: { status: 409, message: 'A feltöltés ebben az állapotban nem folytatható.' },
  UPLOAD_PARTS_INCOMPLETE: { status: 409, message: 'Még nem érkezett meg minden fájlrész.' },
  TRANSFER_PARTS_INVALID: { status: 409, message: 'A feltöltött részek mérete vagy azonossága hibás.' },
  UPLOAD_CANCELLED: { status: 410, message: 'A feltöltési műveletet megszakították.' },
  PROCESSING_UNAVAILABLE: { status: 503, message: 'A képfeldolgozás átmenetileg nem érhető el.' },
  THUMBNAIL_NOT_READY: { status: 409, message: 'A kiskép még nem érhető el.' },
  PROCESSING_RETRY_NOT_ALLOWED: { status: 409, message: 'A feldolgozás ebben az állapotban nem próbálható újra.' },
  PREVIEW_NOT_ALLOWED: { status: 415, message: 'Ehhez a fájlhoz nem érhető el képelőnézet.' },
  CURSOR_INVALID: { status: 400, message: 'A lapozási azonosító érvénytelen. Frissítsd a listát.' },
  FILE_NOT_FOUND: { status: 404, message: 'A fájl nem található.' },
  SHARE_LINK_INVALID_OR_EXPIRED: { status: 404, message: 'A megosztási link érvénytelen vagy lejárt.' },
  SHARE_EXPIRY_INVALID: { status: 400, message: 'A megosztás 1 órától 7 napig lehet érvényes.' },
  RESTORE_NOT_ALLOWED: { status: 409, message: 'A fájl már nem állítható vissza a Kukából.' },
  UPLOAD_NOT_READY: { status: 409, message: 'A fájl még nem érkezett meg a tárolóba.' },
  UPLOAD_VERIFICATION_UNAVAILABLE: { status: 503, message: 'A feltöltés ellenőrzése átmenetileg nem érhető el.' },
  INVALID_FILE_NAME: { status: 400, message: 'A fájlnév érvénytelen.' },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, message: 'A fájl vagy a kérés tartalomtípusa nem támogatott.' },
  FILE_TOO_LARGE: { status: 413, message: 'A fájl mérete meghaladja a megengedett határt.' },
  QUOTA_EXCEEDED: { status: 409, message: 'Nincs elegendő szabad tárhely.' },
  IDEMPOTENCY_CONFLICT: { status: 409, message: 'Ez a műveletkulcs már más feltöltéshez tartozik.' },
  RESOURCE_STATE_CONFLICT: { status: 409, message: 'A művelet ebben az állapotban nem végezhető el.' },
  UPLOAD_EXPIRED: { status: 410, message: 'A feltöltési művelet lejárt.' },
  UPLOAD_VALIDATION_FAILED: { status: 422, message: 'A feltöltött fájl ellenőrzése sikertelen.' },
  DATABASE_UNAVAILABLE: { status: 503, message: 'Az adatbázis átmenetileg nem érhető el.' },
  STORAGE_UNAVAILABLE: { status: 503, message: 'A fájltároló átmenetileg nem érhető el.' },
  TUS_STAGING_FULL: { status: 503, message: 'A képfeltöltés átmeneti tárhelye megtelt.' },
  INVALID_CREDENTIALS: { status: 401, message: 'Hibás e-mail-cím vagy jelszó.' },
  AUTH_REQUIRED: { status: 401, message: 'A művelethez bejelentkezés szükséges.' },
  VALIDATION_ERROR: { status: 400, message: 'A megadott adatok érvénytelenek.' },
  EMAIL_ALREADY_EXISTS: { status: 409, message: 'Ezzel az e-mail-címmel már létezik fiók.' },
  RATE_LIMITED: { status: 429, message: 'Túl sok kérés érkezett. Próbáld újra később.' },
  SERVICE_UNAVAILABLE: { status: 503, message: 'A szolgáltatás átmenetileg nem érhető el.' },
  ORIGIN_NOT_ALLOWED: { status: 403, message: 'Ez a kérési forrás nem engedélyezett.' },
} as const;

export class ApiError extends HttpException {
  readonly code: keyof typeof apiErrors;

  constructor(code: keyof typeof apiErrors) {
    const definition = apiErrors[code];
    super(definition.message, definition.status);
    this.code = code;
  }
}

export type ApiErrorCode = keyof typeof apiErrors;

export const INTERMEDIARY_UPLOAD_MAX_SIZE_MB = 200;
export const INTERMEDIARY_UPLOAD_MAX_SIZE_BYTES = INTERMEDIARY_UPLOAD_MAX_SIZE_MB * 1024 * 1024;

export const INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS = 'PDF、DOC、DOCX、XLSX';
export const INTERMEDIARY_SIGNATURE_UPLOAD_ACCEPTED_FORMATS = 'PDF、DOC、DOCX';

export const INTERMEDIARY_UPLOAD_HELPER_TEXT = `支持 ${INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS} 格式，单文件最大 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB`;
export const INTERMEDIARY_SIGNATURE_UPLOAD_HELPER_TEXT = `支持 ${INTERMEDIARY_SIGNATURE_UPLOAD_ACCEPTED_FORMATS} 格式，单文件最大 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB`;

export function validateIntermediaryUploadSize(sizeMb: number) {
  if (!Number.isFinite(sizeMb) || sizeMb <= 0) {
    return { valid: false, message: '请填写有效的文件大小' };
  }

  if (sizeMb > INTERMEDIARY_UPLOAD_MAX_SIZE_MB) {
    return { valid: false, message: `单文件不能超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB` };
  }

  return { valid: true };
}

export function validateIntermediaryUploadFile(file: File) {
  if (file.size > INTERMEDIARY_UPLOAD_MAX_SIZE_BYTES) {
    return { valid: false, message: `单文件不能超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB` };
  }

  return { valid: true };
}

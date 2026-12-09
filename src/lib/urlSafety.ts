export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const DOCUMENT_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export function validateUploadFile(
  file: File,
  kind: 'avatar' | 'attachment'
): string | null {
  const maxBytes = kind === 'avatar' ? 5 * 1024 * 1024 : 25 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return kind === 'avatar'
      ? 'Image must be smaller than 5 MB.'
      : 'Attachment must be smaller than 25 MB.';
  }

  if (kind === 'avatar') {
    if (!IMAGE_TYPES.has(file.type)) {
      return 'Only JPG, PNG, WEBP, or GIF images are allowed.';
    }
    return null;
  }

  if (!IMAGE_TYPES.has(file.type) && !DOCUMENT_TYPES.has(file.type)) {
    return 'Only JPG, PNG, WEBP, GIF, PDF, TXT, or Word documents are allowed.';
  }
  return null;
}

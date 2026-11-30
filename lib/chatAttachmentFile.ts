export interface ChatAttachmentSnapshot {
  name: string;
  size: string;
  type: "image" | "pdf";
  url: string;
  file: File;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectFileTypeFromBytes(bytes: ArrayBuffer): { type: "pdf" | "image"; mime: string; ext: string } | null {
  if (bytes.byteLength < 4) return null;
  const header = new Uint8Array(bytes.slice(0, 16));

  // PDF magic number: %PDF- (0x25 0x50 0x44 0x46)
  if (header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46) {
    return { type: "pdf", mime: "application/pdf", ext: "pdf" };
  }

  // JPEG magic number: 0xFF 0xD8 0xFF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { type: "image", mime: "image/jpeg", ext: "jpg" };
  }

  // PNG magic number: 0x89 0x50 0x4E 0x47 (0x89 'P' 'N' 'G')
  if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
    return { type: "image", mime: "image/png", ext: "png" };
  }

  // WebP: RIFF (bytes 0-3) + WEBP (bytes 8-11)
  if (
    bytes.byteLength >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return { type: "image", mime: "image/webp", ext: "webp" };
  }

  return null;
}

/**
 * Copy a picker file into memory before the input is cleared.
 * Android Drive/content URIs often report size 0 or application/octet-stream,
 * and clearing the input can detach the original File object in Android WebView.
 */
export async function snapshotChatAttachment(file: File): Promise<ChatAttachmentSnapshot> {
  if (!file) {
    throw new Error("No file selected.");
  }

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error("This file could not be read. Please select it again.");
  }

  if (!bytes || bytes.byteLength <= 0) {
    throw new Error("The selected file is empty.");
  }

  const rawName = (file.name || "").trim();
  const lowerName = rawName.toLowerCase();
  const rawType = (file.type || "").toLowerCase().trim();

  // 1. Check filename extension
  const isExtPdf = lowerName.endsWith(".pdf");
  const isExtJpg = lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg");
  const isExtPng = lowerName.endsWith(".png");
  const isExtWebp = lowerName.endsWith(".webp");
  const isExtImage = isExtJpg || isExtPng || isExtWebp;

  // 2. Check MIME type
  const isMimePdf = rawType === "application/pdf";
  const isMimeJpg = rawType === "image/jpeg" || rawType === "image/jpg";
  const isMimePng = rawType === "image/png";
  const isMimeWebp = rawType === "image/webp";
  const isMimeImage = isMimeJpg || isMimePng || isMimeWebp || rawType.startsWith("image/");

  // 3. Inspect magic bytes if MIME/extension is ambiguous or generic
  const magic = detectFileTypeFromBytes(bytes);

  let finalType: "pdf" | "image";
  let finalMime: string;
  let defaultExt: string;

  if (isMimePdf || isExtPdf || magic?.type === "pdf") {
    finalType = "pdf";
    finalMime = "application/pdf";
    defaultExt = "pdf";
  } else if (isMimeImage || isExtImage || magic?.type === "image") {
    finalType = "image";
    if (isMimeJpg || isExtJpg || magic?.mime === "image/jpeg") {
      finalMime = "image/jpeg";
      defaultExt = "jpg";
    } else if (isMimePng || isExtPng || magic?.mime === "image/png") {
      finalMime = "image/png";
      defaultExt = "png";
    } else if (isMimeWebp || isExtWebp || magic?.mime === "image/webp") {
      finalMime = "image/webp";
      defaultExt = "webp";
    } else {
      finalMime = magic?.mime || (rawType.startsWith("image/") ? rawType : "image/jpeg");
      defaultExt = magic?.ext || "jpg";
    }
  } else {
    throw new Error("Please select a PDF document or an image (JPEG, PNG, WebP).");
  }

  // Ensure file has a filename with valid extension
  let resolvedName = rawName;
  if (!resolvedName) {
    resolvedName = finalType === "pdf" ? `document.${defaultExt}` : `image.${defaultExt}`;
  } else if (!resolvedName.includes(".")) {
    resolvedName = `${resolvedName}.${defaultExt}`;
  }

  const snapshot = new File([bytes], resolvedName, {
    type: finalMime,
    lastModified: file.lastModified || Date.now(),
  });

  return {
    name: resolvedName,
    size: formatFileSize(bytes.byteLength),
    type: finalType,
    url: URL.createObjectURL(snapshot),
    file: snapshot,
  };
}

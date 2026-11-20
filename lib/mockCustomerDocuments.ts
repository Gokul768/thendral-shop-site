/**
 * Isolated Mock Customer Documents Service
 *
 * Provides realistic sample document data and viewer utilities for Shop vendors
 * to inspect customer-submitted attachments (Aadhaar, Ration Card, Photo, etc.)
 * when backend presigned URLs or storage links are pending integration.
 */

export interface CustomerDocumentItem {
  id: string;
  name: string;
  type:
    | "aadhaar_front"
    | "aadhaar_back"
    | "ration_card"
    | "photo"
    | "signature"
    | "address_proof"
    | "income_cert"
    | "invoice"
    | "acknowledgment"
    | "deliverable"
    | "other";
  label: string;
  fileName: string;
  fileSize: string;
  uploadedAt: string;
  status: "verified" | "submitted" | "pending_review";
  mimeType: "image/svg+xml" | "image/jpeg" | "image/png" | "application/pdf";
  /** Data URL or preview SVG string */
  previewUrl: string;
  isPdf?: boolean;
}

const DOCS_STORAGE_PREFIX = "tb_order_docs_";

function getDocsStorageKey(requestId: string): string {
  return `${DOCS_STORAGE_PREFIX}${requestId}`;
}

// Generate realistic SVG document previews so the vendor can view, zoom, and inspect real-looking dummy files
export function createSvgDocument(
  title: string,
  details: { label: string; value: string }[],
  color = "#1677FF"
): string {
  const detailRows = details
    .map(
      (d, i) =>
        `<text x="40" y="${160 + i * 36}" font-family="system-ui, sans-serif" font-size="14" fill="#64748B">${d.label}:</text>
         <text x="180" y="${160 + i * 36}" font-family="system-ui, sans-serif" font-size="14" font-weight="bold" fill="#0F172A">${d.value}</text>`
    )
    .join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 360" width="100%" height="100%">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#F8FAFC" />
        <stop offset="100%" stop-color="#EFF6FF" />
      </linearGradient>
      <linearGradient id="headerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${color}" />
        <stop offset="100%" stop-color="#0E63D8" />
      </linearGradient>
    </defs>
    <rect width="500" height="360" rx="16" fill="url(#bgGrad)" stroke="#CBD5E1" stroke-width="2" />
    <path d="M 0 16 Q 0 0 16 0 L 484 0 Q 500 0 500 16 L 500 70 L 0 70 Z" fill="url(#headerGrad)" />
    <text x="30" y="44" font-family="system-ui, sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">GOVERNMENT OF TAMIL NADU</text>
    <text x="30" y="115" font-family="system-ui, sans-serif" font-size="16" font-weight="bold" fill="#1E293B">${title.toUpperCase()}</text>
    <line x1="30" y1="128" x2="470" y2="128" stroke="#E2E8F0" stroke-width="1.5" />
    ${detailRows}
    <rect x="360" y="145" width="100" height="120" rx="8" fill="#E2E8F0" stroke="#94A3B8" stroke-dasharray="3 3" />
    <text x="410" y="210" font-family="system-ui, sans-serif" font-size="11" fill="#64748B" text-anchor="middle">OFFICIAL</text>
    <rect x="30" y="300" width="440" height="40" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
    <text x="250" y="325" font-family="monospace" font-size="12" fill="#475569" text-anchor="middle">OFFICIAL RECORD • VERIFIED VIA TAMIL NADU E-SEVAI PORTAL</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getDefaultMockDocuments(requestId: string, customerName = "Applicant"): CustomerDocumentItem[] {
  const shortId = requestId.slice(0, 6).toUpperCase();

  return [
    {
      id: `doc-${requestId}-aadhaar`,
      name: "Aadhaar Card (Front & Back)",
      type: "aadhaar_front",
      label: "Identity Proof",
      fileName: `aadhaar_${customerName.toLowerCase().replace(/\s+/g, "_")}.pdf`,
      fileSize: "1.4 MB",
      uploadedAt: "Uploaded today at 10:15 AM",
      status: "verified",
      mimeType: "image/svg+xml",
      isPdf: true,
      previewUrl: createSvgDocument("Unique Identification Authority of India (Aadhaar)", [
        { label: "Name", value: customerName },
        { label: "Aadhaar No", value: "XXXX-XXXX-4921" },
        { label: "DOB", value: "14/08/1992" },
        { label: "Gender", value: "Male" },
        { label: "State", value: "Tamil Nadu" },
      ]),
    },
    {
      id: `doc-${requestId}-ration`,
      name: "Smart Family Card / Ration Card",
      type: "ration_card",
      label: "Family Proof",
      fileName: `smart_card_${shortId}.png`,
      fileSize: "850 KB",
      uploadedAt: "Uploaded today at 10:16 AM",
      status: "submitted",
      mimeType: "image/svg+xml",
      isPdf: false,
      previewUrl: createSvgDocument(
        "Tamil Nadu Smart Family Card",
        [
          { label: "Card Holder", value: customerName },
          { label: "Card No", value: `03/G/${shortId}/8812` },
          { label: "Taluk", value: "Coimbatore South" },
          { label: "Family Units", value: "4 (Adults: 2, Children: 2)" },
          { label: "FPS Code", value: "FP-44120" },
        ],
        "#059669"
      ),
    },
    {
      id: `doc-${requestId}-photo`,
      name: "Passport Size Photograph",
      type: "photo",
      label: "Applicant Photo",
      fileName: `photo_${shortId}.jpg`,
      fileSize: "320 KB",
      uploadedAt: "Uploaded today at 10:18 AM",
      status: "verified",
      mimeType: "image/svg+xml",
      isPdf: false,
      previewUrl: createSvgDocument(
        "Applicant Photograph & Signature",
        [
          { label: "Applicant", value: customerName },
          { label: "Photo Format", value: "3.5cm x 4.5cm Studio JPEG" },
          { label: "Background", value: "Light Grey / Plain White" },
          { label: "Signature", value: "Verified on File" },
        ],
        "#7C3AED"
      ),
    },
    {
      id: `doc-${requestId}-address`,
      name: "Proof of Address (Electricity Bill / EB)",
      type: "address_proof",
      label: "Address Proof",
      fileName: `tneb_bill_${shortId}.pdf`,
      fileSize: "1.1 MB",
      uploadedAt: "Uploaded today at 10:20 AM",
      status: "submitted",
      mimeType: "image/svg+xml",
      isPdf: true,
      previewUrl: createSvgDocument(
        "TANGEDCO Electricity Consumer Bill",
        [
          { label: "Consumer Name", value: customerName },
          { label: "Service No", value: `04-122-${shortId}-9` },
          { label: "Address", value: "12/A, Gandhi Street, RS Puram, Coimbatore" },
          { label: "Status", value: "Paid - Verified" },
        ],
        "#D97706"
      ),
    },
  ];
}

export function getMockDocumentsForRequest(requestId: string, customerName = "Applicant"): CustomerDocumentItem[] {
  const defaults = getDefaultMockDocuments(requestId, customerName);
  if (typeof window === "undefined") return defaults;

  try {
    const raw = localStorage.getItem(getDocsStorageKey(requestId));
    if (!raw) return defaults;
    const customDocs: CustomerDocumentItem[] = JSON.parse(raw);
    if (!Array.isArray(customDocs)) return defaults;

    // Merge custom documents (avoiding duplicate IDs)
    const existingIds = new Set(defaults.map((d) => d.id));
    const merged = [...defaults];
    for (const doc of customDocs) {
      if (!existingIds.has(doc.id)) {
        merged.push(doc);
        existingIds.add(doc.id);
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function addMockDocumentForRequest(requestId: string, doc: CustomerDocumentItem): CustomerDocumentItem[] {
  if (typeof window === "undefined") return [doc];

  try {
    const key = getDocsStorageKey(requestId);
    const raw = localStorage.getItem(key);
    const existing: CustomerDocumentItem[] = raw ? JSON.parse(raw) : [];
    const filtered = existing.filter((d) => d.id !== doc.id);
    const updated = [...filtered, doc];
    localStorage.setItem(key, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to add mock document:", err);
    return [doc];
  }
}

export type OrgKind = "COACHING_CENTRE" | "PRIVATE_TUTOR";

const ORG_STOP_WORDS = new Set([
  "of",
  "the",
  "and",
  "for",
  "institute",
  "academy",
  "coaching",
  "centre",
  "center",
  "classes",
  "classroom",
  "tuition",
  "tutorial",
  "tutorials",
  "school",
  "college",
  "prof",
  "dr",
  "mr",
  "mrs",
  "ms",
  "sir",
  "madam",
]);

/**
 * Extracts a clean uppercase alphanumeric token representing an institute or tutor name.
 */
export function extractInstituteToken(name: string, maxLen = 10): string {
  const words = name
    .replace(/&/g, " ")
    .split(/[^a-zA-Z0-9]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const meaningful = words.filter((w) => !ORG_STOP_WORDS.has(w.toLowerCase()));
  const chosen = (meaningful.length > 0 ? meaningful : words)
    .join("")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

  if (!chosen) return "ORG";
  return chosen.slice(0, maxLen);
}

/**
 * Extracts a compact uppercase token for an academic class (e.g. "Class 11" -> "C11", "Dropper" -> "DROP").
 */
export function extractClassToken(className: string): string {
  const trimmed = className.trim();
  if (!trimmed) return "CLS";

  const classNumMatch = trimmed.match(/^(?:class|grade|std|standard)\s*[-:]?\s*(\d{1,2}[a-z]?)$/i);
  if (classNumMatch) {
    return `C${classNumMatch[1].toUpperCase()}`;
  }

  if (/dropper/i.test(trimmed)) return "DROP";
  if (/foundation/i.test(trimmed)) return "FND";
  if (/repeater/i.test(trimmed)) return "RPT";

  const clean = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (clean || "CLS").slice(0, 6);
}

/**
 * Extracts a compact uppercase token for a batch code or name.
 */
export function extractBatchToken(batchCodeOrName?: string): string {
  if (!batchCodeOrName || !batchCodeOrName.trim()) return "GEN";
  const clean = batchCodeOrName.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!clean) return "GEN";
  return clean.slice(0, 8);
}

export function clientRandomCode4(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function buildOrgCode(
  type: OrgKind,
  instituteName: string,
  suffix: string
): string {
  const prefix = type === "COACHING_CENTRE" ? "CC" : "PT";
  const inst = extractInstituteToken(instituteName, 10);
  return `${prefix}-${inst}-${suffix.toUpperCase()}`;
}

export function buildOrgAdminUsername(
  instituteName: string,
  suffix: string
): string {
  const inst = extractInstituteToken(instituteName, 10).toLowerCase();
  return `${inst}_admin_${suffix.toLowerCase()}`;
}

export function buildStudentRollId(params: {
  instituteName: string;
  className: string;
  batchCodeOrName?: string;
  suffix: string;
}): string {
  const inst = extractInstituteToken(params.instituteName, 8);
  const cls = extractClassToken(params.className);
  const batch = extractBatchToken(params.batchCodeOrName);
  return `${inst}-${cls}-${batch}-${params.suffix.toUpperCase()}`;
}

export function buildStudentUsername(params: {
  instituteName: string;
  className: string;
  batchCodeOrName?: string;
  suffix: string;
}): string {
  const inst = extractInstituteToken(params.instituteName, 8).toLowerCase();
  const cls = extractClassToken(params.className).toLowerCase();
  const batch = extractBatchToken(params.batchCodeOrName).toLowerCase();
  return `${inst}_${cls}_${batch}_${params.suffix.toLowerCase()}`;
}

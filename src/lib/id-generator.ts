import crypto from "node:crypto";
import { Organization, Student, User, type OrganizationType } from "@/models";
import {
  buildOrgAdminUsername,
  buildOrgCode,
  extractInstituteToken,
} from "./id-format";

export function randomHex4(): string {
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}

export function generateTemporaryPassword(length = 10): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%";
  const all = upper + lower + digits + special;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    special[crypto.randomInt(special.length)],
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export async function generateUniqueOrgCode(
  type: OrganizationType,
  instituteName: string
): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const candidate = buildOrgCode(type, instituteName, randomHex4());
    const exists = await Organization.findOne({ orgCode: candidate }).select("_id").lean();
    if (!exists) return candidate;
  }
  return buildOrgCode(
    type,
    instituteName,
    crypto.randomBytes(3).toString("hex").toUpperCase()
  );
}

/**
 * Generates a permanent, globally unique Admin ID including the organization's prefix & name token.
 */
export async function generatePermanentAdminId(params: {
  type: OrganizationType;
  instituteName: string;
  orgCode?: string;
}): Promise<{ adminId: string; username: string }> {
  const prefix = params.type === "COACHING_CENTRE" ? "ADM-CC" : "ADM-PT";
  const inst = extractInstituteToken(params.instituteName, 8);

  for (let i = 0; i < 12; i++) {
    const tail = randomHex4();
    const adminId = `${prefix}-${inst}-${tail}`.toUpperCase();
    const username = adminId.toLowerCase();

    const [dupOrg, dupUser] = await Promise.all([
      Organization.findOne({ adminCode: adminId }).select("_id").lean(),
      User.findOne({ $or: [{ username }, { permanentId: adminId }] })
        .select("_id")
        .lean(),
    ]);
    if (!dupOrg && !dupUser) {
      return { adminId, username };
    }
  }

  const fallback = crypto.randomBytes(3).toString("hex").toUpperCase();
  const adminId = `${prefix}-${inst}-${fallback}`;
  return { adminId, username: adminId.toLowerCase() };
}

export async function generateUniqueOrgAdminUsername(
  instituteName: string
): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = buildOrgAdminUsername(instituteName, randomHex4().toLowerCase());
    const exists = await User.findOne({ username: candidate }).select("_id").lean();
    if (!exists) return candidate;
  }
  return buildOrgAdminUsername(
    instituteName,
    crypto.randomBytes(3).toString("hex").toLowerCase()
  );
}

/**
 * Generates a permanent, globally unique Student ID across the entire HSCBT platform
 * using a structured organization code prefix + unique identifier.
 */
export async function generateUniqueStudentIds(params: {
  organizationId: string;
  orgCode?: string;
  instituteName: string;
  className?: string;
  batchCodeOrName?: string;
  sequenceHint?: number;
}): Promise<{ rollNumber: string; username: string }> {
  const { organizationId, orgCode, instituteName, sequenceHint } = params;

  const orgPrefix = orgCode
    ? orgCode.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 16)
    : `ORG-${extractInstituteToken(instituteName, 8)}`;

  const baseCount =
    sequenceHint ?? (await Student.countDocuments({ organizationId })) + 1;

  for (let offset = 0; offset < 16; offset++) {
    const seqPart =
      offset < 3
        ? `${String(baseCount + offset).padStart(4, "0")}${crypto
            .randomBytes(1)
            .toString("hex")
            .toUpperCase()}`
        : crypto.randomBytes(3).toString("hex").toUpperCase();

    const rollNumber = `STD-${orgPrefix}-${seqPart}`.toUpperCase();
    const username = rollNumber.toLowerCase();

    const [dupRoll, dupUser] = await Promise.all([
      Student.findOne({ rollNumber }).select("_id").lean(),
      User.findOne({ $or: [{ username }, { permanentId: rollNumber }] })
        .select("_id")
        .lean(),
    ]);

    if (!dupRoll && !dupUser) {
      return { rollNumber, username };
    }
  }

  const fallback = crypto.randomBytes(4).toString("hex").toUpperCase();
  const rollNumber = `STD-${orgPrefix}-${fallback}`;
  return { rollNumber, username: rollNumber.toLowerCase() };
}

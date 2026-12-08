import { AuditLog } from "@/models";
import type { Types } from "mongoose";

export async function recordAuditLog(params: {
  organizationId?: string | Types.ObjectId;
  actorUserId?: string | Types.ObjectId;
  actorRole: "PLATFORM_OWNER" | "ORG_ADMIN" | "STUDENT" | "SYSTEM";
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  ipAddress?: string;
}): Promise<void> {
  try {
    await AuditLog.create({
      organizationId: params.organizationId,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      details: params.details?.slice(0, 990),
      ipAddress: params.ipAddress,
    });
  } catch (err) {
    console.error("[AuditLog] Failed to record:", err);
  }
}

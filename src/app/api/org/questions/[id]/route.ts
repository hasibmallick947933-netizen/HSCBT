import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { Question, Subject } from "@/models";
import {
  csrfForbiddenResponse,
  sanitizeHtmlContent,
  verifyCsrfOrigin,
} from "@/lib/security";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const body = await req.json();

  if (typeof body.prompt === "string") body.prompt = sanitizeHtmlContent(body.prompt);
  if (typeof body.explanation === "string") {
    body.explanation = sanitizeHtmlContent(body.explanation);
  }
  if (Array.isArray(body.options)) {
    body.options = body.options.map((o: { key: string; text: string; imageUrl?: string }) => ({
      ...o,
      text: sanitizeHtmlContent(o.text),
    }));
  }
  if (typeof body.subjectId === "string" && body.subjectId.trim()) {
    const subj = await Subject.findOne({
      _id: body.subjectId.trim(),
      organizationId: guard.ctx.organizationId,
    }).lean();
    if (!subj) {
      return NextResponse.json({ error: "Invalid subject for organization." }, { status: 400 });
    }
    body.subjectId = subj._id;
    body.subjectName = subj.name;
  } else if (body.subjectId === "" || body.subjectId === null) {
    body.subjectId = undefined;
    body.subjectName = "General";
  }

  delete body.organizationId;

  const updated = await Question.findOneAndUpdate(
    { _id: id, organizationId: guard.ctx.organizationId },
    { $set: body },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  return NextResponse.json({ question: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const deleted = await Question.findOneAndDelete({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!deleted) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

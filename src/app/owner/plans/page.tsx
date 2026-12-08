"use client";

import * as React from "react";
import Link from "next/link";
import { PackageCheck, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function OwnerPlansPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <PackageCheck className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Subscription Plans (Future Module)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Placeholder architecture for capacity-based subscription tiers and future QR-code payment verification.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {[
          {
            name: "Private Tutor Capacity Slot",
            scope: "Independent Private Tuition Teachers",
            note: "Owner-assigned student capacity (pricing TBD).",
          },
          {
            name: "Coaching Institute Capacity Slot",
            scope: "Multi-class & multi-batch Coaching Centres",
            note: "Owner-assigned student capacity (pricing TBD).",
          },
          {
            name: "QR / Manual Verification Gateway",
            scope: "Future Billing Integration",
            note: "Currently handled via manual Paid/Unpaid verification in Payments.",
          },
        ].map((item) => (
          <Card key={item.name}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{item.name}</CardTitle>
                <Badge variant="neutral">Future</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p className="font-medium text-navy-900">{item.scope}</p>
              <p className="text-xs">{item.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button asChild>
        <Link href="/owner/payments">
          Go to Manual Capacity &amp; Payment Controls
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

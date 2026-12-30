"use client";

import * as React from "react";
import Link from "next/link";
import { PackageCheck, ArrowRight, Users, CalendarDays } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SUBSCRIPTION_TIERS, formatInr } from "@/lib/subscription";

export default function OwnerPlansPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <PackageCheck className="h-6 w-6 text-blue-600" aria-hidden="true" />
          HSCBT Subscription Plans
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Active Razorpay-powered capacity &amp; duration tiers for Coaching Centres and Private Tuition Teachers.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {SUBSCRIPTION_TIERS.map((tier) => (
          <Card key={tier.id} className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg font-bold text-navy-900">
                  {formatInr(tier.amountInr)}
                </CardTitle>
                <Badge variant={tier.badge ? "success" : "blue"}>
                  {tier.badge ?? `${tier.durationMonths} Month`}
                </Badge>
              </div>
              <p className="text-xs font-medium text-slate-500">{tier.name}</p>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm text-slate-700">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>
                  {tier.durationMonths} {tier.durationMonths === 1 ? "Month" : "Months"} ({tier.durationDays} days)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Up to {tier.maxStudents} students</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button asChild>
        <Link href="/owner/payments">
          Go to Payment &amp; Capacity Controls
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

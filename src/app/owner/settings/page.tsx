"use client";

import * as React from "react";
import { Settings, Upload, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function OwnerSettingsPage() {
  const [platformName, setPlatformName] = React.useState("ExamGrid");
  const [platformTagline, setPlatformTagline] = React.useState(
    "Multi-Tenant CBT Examination Platform"
  );
  const [platformLogoUrl, setPlatformLogoUrl] = React.useState("");
  const [primaryColor, setPrimaryColor] = React.useState("#0b1b3d");
  const [accentColor, setAccentColor] = React.useState("#2563eb");

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/owner/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.branding) {
          setPlatformName(j.branding.platformName ?? "ExamGrid");
          setPlatformTagline(j.branding.platformTagline ?? "");
          setPlatformLogoUrl(j.branding.platformLogoUrl ?? "");
          setPrimaryColor(j.branding.primaryColor ?? "#0b1b3d");
          setAccentColor(j.branding.accentColor ?? "#2563eb");
        }
      });
  }, []);

  const uploadLogo = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/owner/uploads", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) setPlatformLogoUrl(json.file.url);
  };

  const saveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/owner/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platformName,
        platformTagline,
        platformLogoUrl,
        primaryColor,
        accentColor,
      }),
    });
    if (res.ok) setMsg("Platform branding updated across login & owner pages.");
    else setErr("Failed to save branding.");
  };

  const changePass = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/owner/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await res.json();
    if (res.ok) {
      setMsg("Platform Owner password updated.");
      setCurrentPassword("");
      setNewPassword("");
    } else {
      setErr(json.error || "Failed to update password.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <Settings className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Platform Branding &amp; Security Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure platform name, logo, colors, and Platform Owner credentials.
        </p>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {err}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Configurable SaaS Identity</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBranding} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="plat-name" className="text-sm font-medium text-slate-800">
                  Platform Name
                </label>
                <Input
                  id="plat-name"
                  required
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="plat-tag" className="text-sm font-medium text-slate-800">
                  Tagline
                </label>
                <Input
                  id="plat-tag"
                  value={platformTagline}
                  onChange={(e) => setPlatformTagline(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="plat-pc" className="text-sm font-medium text-slate-800">
                    Primary Color
                  </label>
                  <Input
                    id="plat-pc"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="plat-ac" className="text-sm font-medium text-slate-800">
                    Accent Color
                  </label>
                  <Input
                    id="plat-ac"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs font-medium text-slate-700">Platform Logo</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="visually-hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadLogo(f);
                    }}
                  />
                </label>
              </div>

              <Button type="submit">Save Platform Branding</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Platform Owner Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePass} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="cur-pw" className="text-sm font-medium text-slate-800">
                  Current Password
                </label>
                <Input
                  id="cur-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-pw" className="text-sm font-medium text-slate-800">
                  New Password (min 8 chars)
                </label>
                <Input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button type="submit">Update Owner Password</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

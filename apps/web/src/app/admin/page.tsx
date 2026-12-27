'use client';

import React from "react";
import { AppShell, Breadcrumb } from "../../components";
import { AdminDashboardShell } from "../../components/admin/AdminDashboardShell";
import { useAuth } from "../../components/auth/AuthProvider";

export default function AdminDashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell activePath="/admin" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Admin Console" }]} />
        <AdminDashboardShell />
      </div>
    </AppShell>
  );
}

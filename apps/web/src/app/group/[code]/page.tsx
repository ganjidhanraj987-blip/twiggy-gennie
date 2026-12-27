"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import type { GroupOrderView } from "@twiggy/contracts";
import { Alert, AppShell, Breadcrumb, GroupOrderRoom } from "../../../components";
import { useAuth } from "../../../components/auth/AuthProvider";
import { groupOrdersApi } from "../../../lib/api";

export default function GroupInviteJoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { user } = useAuth();
  const [group, setGroup] = useState<GroupOrderView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    groupOrdersApi
      .join({ inviteCode: code })
      .then(setGroup)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not join group invite."))
      .finally(() => setLoading(false));
  }, [code, user]);

  return (
    <AppShell activePath="/group" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Group Ordering", href: "/group" },
            { label: code },
          ]}
        />

        {!user ? (
          <Alert variant="info" title="Sign in to join this group order">
            <Link
              href={`/login?next=${encodeURIComponent(`/group/${code}`)}`}
              className="font-bold underline"
            >
              Sign in with your Twiggy account
            </Link>{" "}
            so your personal dietary &amp; allergen guardrails protect your items in this shared
            cart.
          </Alert>
        ) : error ? (
          <Alert variant="danger" title="Invite unavailable">
            {error}
          </Alert>
        ) : loading || !group ? (
          <div className="h-72 animate-pulse rounded-card border border-slate-200 bg-white" />
        ) : (
          <GroupOrderRoom initialGroup={group} />
        )}
      </div>
    </AppShell>
  );
}

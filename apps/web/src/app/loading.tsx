import React from "react";
import { TwiggyCinematicLoader } from "../components/feedback/TwiggyCinematicLoader";

export default function GlobalAppLoadingPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
      <TwiggyCinematicLoader
        title="Loading Twiggy Genie"
        subtitle="Syncing live restaurant menus, dietary safety shields, and real food photography..."
      />
    </div>
  );
}

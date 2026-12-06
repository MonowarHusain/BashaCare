"use client";

import React from "react";
import DashboardView from "@/components/DashboardView";
import TicketsView from "@/components/TicketsView";

interface TicketWorkspaceProps {
  mode?: "dashboard" | "tickets";
}

export default function TicketWorkspace({ mode = "dashboard" }: TicketWorkspaceProps) {
  return mode === "tickets" ? <TicketsView /> : <DashboardView />;
}

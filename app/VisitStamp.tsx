"use client";

import { useEffect } from "react";
import { visitTicket } from "@/lib/visitTicket";

// Takes this browser's visitor number for the day on whatever page the visit starts.
export function VisitStamp() {
  useEffect(() => {
    void visitTicket();
  }, []);
  return null;
}

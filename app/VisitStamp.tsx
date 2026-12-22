"use client";

import { useEffect } from "react";
import { visitTicket } from "@/lib/visitTicket";

// Takes this browser's visitor number for the day on whatever page the visit starts, and tells
// FreshLoad that the page has come alive.
export function VisitStamp() {
  useEffect(() => {
    (window as { __marutiAwake?: boolean }).__marutiAwake = true;
    void visitTicket();
  }, []);
  return null;
}

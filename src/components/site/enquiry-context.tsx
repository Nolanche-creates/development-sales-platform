"use client";

import { createContext, use, useState, type ReactNode } from "react";

type Enquiry = { standIds: string[]; toggleStand: (id: string) => void };

const EnquiryContext = createContext<Enquiry | null>(null);

/** Shares the stands a visitor picked on the plan with the registration form. */
export function EnquiryProvider({ children }: { children: ReactNode }) {
  const [standIds, setStandIds] = useState<string[]>([]);
  const toggleStand = (id: string) =>
    setStandIds((current) => (current.includes(id) ? current.filter((s) => s !== id) : [...current, id]));
  return <EnquiryContext value={{ standIds, toggleStand }}>{children}</EnquiryContext>;
}

export function useEnquiry(): Enquiry {
  const value = use(EnquiryContext);
  if (!value) throw new Error("useEnquiry must be used inside EnquiryProvider");
  return value;
}

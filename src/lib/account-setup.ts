import { z } from "zod";
import type { ConsoleSnapshot } from "./console-types";

export const referralUsername = (value: string = "") => value.trim().replace(/^@/, "").toLowerCase().slice(0, 20);
export const signupDetails = (input: { name: string; username: string; referralUsername?: string }) => ({
  display_name: input.name.trim(),
  username: input.username.trim().toLowerCase(),
  referral_username: referralUsername(input.referralUsername),
});

export function accountSetup(data: Pick<ConsoleSnapshot, "leader" | "kycStatus" | "deposits" | "roles">) {
  if (data.roles.includes("admin")) return [];
  const reviewing = ["submitted", "under_review"].includes(data.kycStatus);
  return [
    { key: "team", label: "Join a team", to: "/console/referrals" as const, done: Boolean(data.leader), note: data.leader ? `@${data.leader.username}` : "Apply and join a leader's team, or accept their invitation." },
    { key: "kyc", label: "Verify your identity", to: "/console/kyc" as const, done: data.kycStatus === "approved", note: reviewing ? "Documents awaiting review" : data.kycStatus === "approved" ? "Verified" : data.kycStatus === "rejected" ? "Submit a new document" : "Submit your identity document" },
    { key: "fund", label: "Fund your account", to: "/console/funding" as const, done: data.deposits.some(d => ["confirmed", "completed", "approved"].includes(d.status) && d.amount > 0), note: "Your Bitkern wallet" },
  ];
}

export const needsTeamReminder = (data: Pick<ConsoleSnapshot, "leader" | "roles">) => !data.leader && !data.roles.includes("admin");
export const needsSetupReminder = (data: Parameters<typeof accountSetup>[0]) => accountSetup(data).some(step => !step.done);
export const kycFileError = (file: { size: number; type: string }) => {
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) return "Choose a JPG, PNG or PDF document.";
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) return "Your document must be no larger than 10 MB.";
  return "";
};
export const kycSelfieFileError = (file: { size: number; type: string }) => {
  if (!["image/jpeg", "image/png"].includes(file.type)) return "Your holding-ID photo must be a JPG or PNG image.";
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) return "Your photo must be no larger than 10 MB.";
  return "";
};
export const kycReferenceSchema = z.object({
  frontDocumentRef: z.string().trim().min(1).max(200).regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}-front\.(jpg|png|pdf)$/i),
  selfieDocumentRef: z.string().trim().min(1).max(200).regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}-selfie\.(jpg|png)$/i),
}).strict().refine(value => value.frontDocumentRef !== value.selfieDocumentRef, "Upload two separate files.");
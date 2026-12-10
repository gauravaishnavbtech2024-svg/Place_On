"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AlertCircle,
  GraduationCap,
  Landmark,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ALLOWED_STUDENT_DOMAIN } from "@/lib/constants";
import { AppHeader } from "./AppHeader";

interface GoogleSignInCardProps {
  role: "student" | "admin" | "leadership";
  errorCode?: string;
}

const ERROR_MESSAGES: Record<string, string> = {
  invalid_domain: `Access denied. Only @${ALLOWED_STUDENT_DOMAIN} Google accounts are allowed for Student login.`,
  unauthorized_admin:
    "Access denied. This Google email is not authorized as a PlaceOn Placement Officer. Contact the Placement Cell to get whitelisted.",
  unauthorized_leadership:
    "Access denied. This Google email is not authorized for the Dean / Director / HoD portal.",
  oauth_failed:
    "Google sign-in could not be completed. Please try again or check your popup/cookie settings.",
};

export function GoogleSignInCard({ role, errorCode }: GoogleSignInCardProps) {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isStudent = role === "student";
  const isAdmin = role === "admin";
  const isLeadership = role === "leadership";
  const displayError =
    localError || (errorCode ? ERROR_MESSAGES[errorCode] : null);

  async function handleGoogleLogin() {
    setLoading(true);
    setLocalError(null);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?role=${role}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: isStudent
            ? { hd: ALLOWED_STUDENT_DOMAIN, prompt: "select_account" }
            : { prompt: "select_account" },
        },
      });

      if (error) {
        setLocalError(error.message);
        setLoading(false);
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to initialize Google sign-in."
      );
      setLoading(false);
    }
  }

  const portalLabel = isStudent
    ? "Student Portal"
    : isAdmin
    ? "Placement Officer Portal"
    : "Dean / Director / HoD";

  const heading = isStudent
    ? "Student Google Sign-In"
    : isAdmin
    ? "Placement Officer Google Sign-In"
    : "Leadership Google Sign-In";

  return (
    <div className="min-h-screen bg-[#fdfeff] bg-gradient-to-br from-[#fdfeff] via-[#2f228c]/[0.03] to-[#d7201c]/[0.04] flex flex-col">
      <AppHeader
        sticky={false}
        subtitle={portalLabel}
        rightContent={
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#2f228c] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Change role
          </Link>
        }
      />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-8 shadow-xl shadow-[#2f228c]/[0.08]">
          <div className="mb-6 flex items-center gap-3">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
                isAdmin
                  ? "bg-[#d7201c]/[0.08] text-[#d7201c] border-[#d7201c]/20"
                  : "bg-[#2f228c]/[0.08] text-[#2f228c] border-[#2f228c]/20"
              }`}
            >
              {isStudent ? (
                <GraduationCap className="h-6 w-6" />
              ) : isAdmin ? (
                <ShieldCheck className="h-6 w-6" />
              ) : (
                <Landmark className="h-6 w-6" />
              )}
            </div>
            <div>
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isAdmin
                    ? "bg-[#d7201c]/10 text-[#d7201c]"
                    : "bg-[#2f228c]/10 text-[#2f228c]"
                }`}
              >
                {portalLabel}
              </span>
              <h1 className="mt-1 text-xl font-bold text-[#18162b]">
                {heading}
              </h1>
            </div>
          </div>

          <p className="mb-6 text-sm leading-relaxed text-slate-600">
            {isStudent ? (
              <>
                Sign in with your official university Google account ending in{" "}
                <span className="font-semibold text-[#2f228c]">
                  @{ALLOWED_STUDENT_DOMAIN}
                </span>{" "}
                to access your academic profile and placement drives.
              </>
            ) : isAdmin ? (
              <>
                Restricted to authorized Placement Officers. Only{" "}
                <span className="font-semibold text-[#d7201c]">
                  whitelisted Placement Officer email IDs
                </span>{" "}
                can access the PlaceOn Placement Officer dashboard.
              </>
            ) : (
              <>
                Executive oversight portal for{" "}
                <span className="font-semibold text-[#2f228c]">
                  Dean, Director &amp; HoD
                </span>
                . Review coordinator postings, student placement interest
                counts, and company shortlists.
              </>
            )}
          </p>

          {displayError && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#d7201c]/30 bg-[#d7201c]/[0.06] p-3.5 text-sm text-[#b31915]">
              <AlertCircle className="h-5 w-5 shrink-0 text-[#d7201c] mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-[#fdfeff] px-4 py-3 text-sm font-semibold text-[#18162b] shadow-sm transition-all hover:border-[#2f228c]/40 hover:bg-[#2f228c]/[0.03] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#2f228c]" />
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            )}
            <span>
              {loading ? "Redirecting to Google..." : "Continue with Google"}
            </span>
          </button>

          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            {isStudent
              ? "Personal Gmail accounts are automatically blocked."
              : isLeadership
              ? "Authorized Dean, Director & HoD accounts only."
              : "Unauthorized accounts will be signed out automatically."}
          </div>
        </div>
      </div>
    </div>
  );
}

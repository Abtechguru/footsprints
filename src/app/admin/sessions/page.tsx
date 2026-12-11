import { supabaseAdmin } from "@/lib/supabase-admin";
import { ExternalLink, Sparkles } from "lucide-react";
import Link from "next/link";
import SessionClient from "./SessionClient";

export const revalidate = 0;

export default async function AdminSessionsPage() {
  let sessions: any[] = [];
  let fetchError = null;

  try {
    const { data, error } = await supabaseAdmin
      .from("media_sessions")
      .select("*")
      .order("date", { ascending: false });

    if (error) {
      fetchError = error.message;
    } else {
      sessions = data || [];
    }
  } catch (err: any) {
    fetchError = err.message;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-2xl border border-[#1D1D1D]/5 p-6 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FD630A] bg-[#FD630A]/10 px-2.5 py-1 rounded-full mb-1">
            <Sparkles size={12} />
            <span>Operations &amp; Gallery Studio</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1D1D1D] tracking-tight">
            Interactive &amp; Media Sessions
          </h1>
          <p className="text-sm text-[#1D1D1D]/60">
            Publish trade operations, inspection logs, and HD photo/video galleries directly to your website.
          </p>
        </div>
        <Link
          href="/sessions"
          target="_blank"
          className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D1D1D] hover:text-white bg-[#F7F3E6] hover:bg-[#FD630A] border border-[#1D1D1D]/10 hover:border-[#FD630A] px-4 py-2.5 rounded-xl transition-all shrink-0"
        >
          <span>View Public Sessions Page</span>
          <ExternalLink size={14} />
        </Link>
      </div>

      {fetchError && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm font-medium">
          Could not query &apos;media_sessions&apos; table. Make sure the SQL migration schema has been applied in Supabase. Details: {fetchError}
        </div>
      )}

      <SessionClient initialSessions={sessions} />
    </div>
  );
}

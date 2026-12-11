"use client";

import { useState } from "react";
import { Send, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { submitContactInquiry } from "@/app/actions";

export default function ContactForm({ fallbackEmail }: { fallbackEmail: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === "sending") return;

    setStatus("sending");
    setFeedback("");

    try {
      const fd = new FormData();
      fd.append("name", name);
      fd.append("email", email);
      fd.append("subject", subject);
      fd.append("message", message);

      const res = await submitContactInquiry(fd);
      if (res?.success) {
        setStatus("success");
        setFeedback(
          "Thank you! Your inquiry has been received by our global trade desk. We will respond shortly."
        );
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      } else {
        setStatus("error");
        setFeedback(res?.error || `Could not submit inquiry. You can also email us at ${fallbackEmail}.`);
      }
    } catch (err: any) {
      setStatus("error");
      setFeedback(err?.message || `Unexpected error. Please email us directly at ${fallbackEmail}.`);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-[#1D1D1D]/40 uppercase tracking-widest ml-1">
          Name *
        </label>
        <input
          type="text"
          name="name"
          required
          disabled={status === "sending"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="w-full bg-[#F7F3E6]/30 border border-[#1D1D1D]/10 rounded-sm px-6 py-4 focus:outline-none focus:border-[#FD630A] transition-colors font-medium text-[#1D1D1D]"
        />
      </div>
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-[#1D1D1D]/40 uppercase tracking-widest ml-1">
          E-mail *
        </label>
        <input
          type="email"
          name="email"
          required
          disabled={status === "sending"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          className="w-full bg-[#F7F3E6]/30 border border-[#1D1D1D]/10 rounded-sm px-6 py-4 focus:outline-none focus:border-[#FD630A] transition-colors font-medium text-[#1D1D1D]"
        />
      </div>
      <div className="md:col-span-2 space-y-2">
        <label className="text-[10px] font-bold text-[#1D1D1D]/40 uppercase tracking-widest ml-1">
          Subject
        </label>
        <input
          type="text"
          name="subject"
          disabled={status === "sending"}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Commodity inquiry, partnership, or quotation request"
          className="w-full bg-[#F7F3E6]/30 border border-[#1D1D1D]/10 rounded-sm px-6 py-4 focus:outline-none focus:border-[#FD630A] transition-colors font-medium text-[#1D1D1D]"
        />
      </div>
      <div className="md:col-span-2 space-y-2">
        <label className="text-[10px] font-bold text-[#1D1D1D]/40 uppercase tracking-widest ml-1">
          Message *
        </label>
        <textarea
          rows={5}
          name="message"
          required
          disabled={status === "sending"}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your target volume, specifications, or destination port..."
          className="w-full bg-[#F7F3E6]/30 border border-[#1D1D1D]/10 rounded-sm px-6 py-4 focus:outline-none focus:border-[#FD630A] transition-colors font-medium text-[#1D1D1D] resize-none"
        />
      </div>

      {status === "success" && (
        <div className="md:col-span-2 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex items-center gap-2.5">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {status === "error" && (
        <div className="md:col-span-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm font-bold flex items-center gap-2.5">
          <AlertCircle size={18} className="text-red-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="md:col-span-2 pt-4">
        <button
          type="submit"
          disabled={status === "sending"}
          className="bg-[#FD630A] text-white px-16 py-5 rounded-sm font-bold hover:bg-[#1D1D1D] disabled:opacity-65 transition-all duration-500 flex items-center justify-center space-x-4 group w-full sm:w-auto"
        >
          {status === "sending" ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Sending Inquiry...</span>
            </>
          ) : (
            <>
              <span>Inquire Now</span>
              <Send
                size={18}
                className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform"
              />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { saveTeamMemberRecord, deleteTeamMember } from "@/app/actions";
import {
  uploadFileDirectWithProgress,
  formatFileSize,
} from "@/lib/direct-upload";
import {
  UserCheck,
  Edit3,
  Trash2,
  Mail,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
} from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string | null;
  image: string;
}

export default function TeamClient({ initialTeam }: { initialTeam: TeamMember[] }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [teamList, setTeamList] = useState<TeamMember[]>(initialTeam);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [loadedBytes, setLoadedBytes] = useState(0);

  const setSelectedFile = (file: File | null) => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setUploadPercent(0);
    setLoadedBytes(0);
  };

  const handleEditClick = (member: TeamMember) => {
    setEditingMember(member);
    setName(member.name);
    setRole(member.role);
    setEmail(member.email || "");
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setStatus("idle");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingMember(null);
    setName("");
    setRole("");
    setEmail("");
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setStatus("idle");
    setMessage("");
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === "loading") return;

    if (!editingMember && !imageFile) {
      setStatus("error");
      setMessage("Profile picture is required for new team members.");
      return;
    }

    setStatus("loading");
    setMessage("");
    setUploadPercent(imageFile ? 1 : 100);

    try {
      let finalImageUrl = editingMember?.image || "";

      if (imageFile) {
        const uploaded = await uploadFileDirectWithProgress(
          imageFile,
          ({ percent, loadedBytes: loaded }) => {
            setUploadPercent(percent);
            setLoadedBytes(loaded);
          },
          "team"
        );
        finalImageUrl = uploaded.publicUrl;
      }

      const res = await saveTeamMemberRecord({
        id: editingMember?.id,
        name,
        role,
        email,
        imageUrl: finalImageUrl,
      });

      if (!res.success || !res.member) {
        throw new Error(res.error || "Failed to save team member.");
      }

      if (editingMember) {
        setTeamList((prev) =>
          prev.map((m) => (m.id === res.member.id ? res.member : m))
        );
        setEditingMember(null);
        setMessage(`100% Complete — "${res.member.name}" updated successfully!`);
      } else {
        setTeamList((prev) => [...prev, res.member]);
        setMessage(`100% Complete — "${res.member.name}" uploaded and added successfully!`);
      }

      setName("");
      setRole("");
      setEmail("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setStatus("success");
      router.refresh();
    } catch (err: any) {
      setStatus("error");
      setMessage(err?.message || "Upload failed. Please try again.");
    }
  };

  const handleDeleteClick = async (id: string) => {
    if (!confirm("Are you sure you want to delete this team member?")) return;
    await deleteTeamMember(id);
    setTeamList((prev) => prev.filter((m) => m.id !== id));
    router.refresh();
  };

  return (
    <div className="space-y-12">
      {/* Editor Section */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#1D1D1D]/10">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-[#1D1D1D] flex items-center gap-2">
            <UserCheck size={20} className="text-[#FD630A]" />
            {editingMember ? "Edit Team Member" : "Add Team Member"}
          </h2>
          {editingMember && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="flex items-center space-x-1 text-xs text-[#1D1D1D]/60 hover:text-red-500 font-bold border border-[#1D1D1D]/10 px-3 py-1.5 rounded-lg bg-gray-50"
            >
              <X size={14} />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleFormSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Full Name</label>
            <input
              type="text"
              name="name"
              value={name}
              disabled={status === "loading"}
              onChange={(e) => setName(e.target.value)}
              required
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-3 focus:outline-none focus:border-[#FD630A] text-sm"
              placeholder="e.g. Akin Tunmbi"
            />
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Role / Designation</label>
            <input
              type="text"
              name="role"
              value={role}
              disabled={status === "loading"}
              onChange={(e) => setRole(e.target.value)}
              required
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-3 focus:outline-none focus:border-[#FD630A] text-sm"
              placeholder="e.g. Executive Director"
            />
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Email Address</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1D1D1D]/40">
                <Mail size={16} />
              </span>
              <input
                type="email"
                name="email"
                value={email}
                disabled={status === "loading"}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#1D1D1D]/15 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-[#FD630A] text-sm"
                placeholder="e.g. akin@footprintsenergy.com"
              />
            </div>
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">
              Profile Picture {editingMember && "(Optional — Leave empty to keep existing)"}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              name="imageFile"
              accept="image/*"
              disabled={status === "loading"}
              required={!editingMember}
              onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FD630A] bg-white file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#1D1D1D]/5 file:text-[#1D1D1D] hover:file:bg-[#1D1D1D]/10 transition-all cursor-pointer text-sm"
            />
            {(previewUrl || editingMember?.image) && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F3E6]/40 border border-[#1D1D1D]/10">
                <img
                  src={previewUrl || editingMember?.image || ""}
                  alt="Preview"
                  className="w-11 h-11 rounded-lg object-cover border border-[#1D1D1D]/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1D1D1D] truncate">
                    {imageFile ? imageFile.name : "Current profile photo"}
                  </p>
                  {imageFile && (
                    <p className="text-[11px] text-[#1D1D1D]/55">
                      {formatFileSize(imageFile.size)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Upload Progress Bar */}
          {status === "loading" && (
            <div className="md:col-span-2 p-4 rounded-xl bg-[#FD630A]/5 border border-[#FD630A]/30 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#1D1D1D]">
                <span className="flex items-center gap-2">
                  <Loader2 size={15} className="animate-spin text-[#FD630A]" />
                  <span>
                    {imageFile
                      ? uploadPercent < 100
                        ? `Uploading ${imageFile.name}...`
                        : "100% Uploaded — Saving team member..."
                      : "Saving changes..."}
                  </span>
                </span>
                <span className="text-[#FD630A]">{uploadPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-black/5">
                <div
                  className="h-full bg-[#FD630A] transition-all duration-150 rounded-full"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
              {imageFile && (
                <p className="text-[11px] text-[#1D1D1D]/60 font-medium">
                  {formatFileSize(loadedBytes)} / {formatFileSize(imageFile.size)}
                </p>
              )}
            </div>
          )}

          {/* Success & Error Banners */}
          {status === "success" && (
            <div className="md:col-span-2 flex items-center justify-between gap-3 bg-emerald-50 text-emerald-900 border border-emerald-300 p-4 rounded-xl text-sm font-bold">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <span>{message}</span>
              </div>
              <button type="button" onClick={() => setStatus("idle")}>
                <X size={16} />
              </button>
            </div>
          )}

          {status === "error" && (
            <div className="md:col-span-2 flex items-center justify-between gap-3 bg-red-50 text-red-900 border border-red-300 p-4 rounded-xl text-sm font-bold">
              <div className="flex items-center gap-2.5">
                <AlertCircle size={18} className="text-red-600 shrink-0" />
                <span>{message}</span>
              </div>
              <button type="button" onClick={() => setStatus("idle")}>
                <X size={16} />
              </button>
            </div>
          )}

          <div className="md:col-span-2 pt-2">
            <button
              type="submit"
              disabled={status === "loading"}
              className="bg-[#1D1D1D] text-white px-8 py-3.5 rounded-xl font-bold hover:bg-[#FD630A] disabled:opacity-65 transition-colors text-sm inline-flex items-center gap-2"
            >
              {status === "loading" ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>
                    {imageFile ? `Uploading (${uploadPercent}%)...` : "Saving Changes..."}
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud size={17} />
                  <span>{editingMember ? "Save Changes" : "Upload & Add Member"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Directory Table Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#1D1D1D]/10 overflow-hidden">
        <div className="p-6 border-b border-[#1D1D1D]/5 bg-[#F7F3E6]/30 flex items-center space-x-2">
          <h2 className="text-lg font-bold text-[#1D1D1D]">
            Active Team Members ({teamList.length})
          </h2>
        </div>
        <table className="w-full text-left border-collapse text-sm font-medium font-sans">
          <thead>
            <tr className="bg-[#F7F3E6] text-[#1D1D1D] text-xs uppercase tracking-wider font-bold">
              <th className="p-4 border-b border-[#1D1D1D]/5">Image</th>
              <th className="p-4 border-b border-[#1D1D1D]/5">Name</th>
              <th className="p-4 border-b border-[#1D1D1D]/5">Role</th>
              <th className="p-4 border-b border-[#1D1D1D]/5">Email</th>
              <th className="p-4 border-b border-[#1D1D1D]/5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {teamList.map((member) => (
              <tr key={member.id} className="hover:bg-[#F7F3E6]/50 transition-colors">
                <td className="p-4 border-b border-[#1D1D1D]/5">
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#1D1D1D]/5 shadow-sm">
                    <Image
                      src={member.image}
                      alt={member.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 font-bold text-[#1D1D1D]">
                  {member.name}
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 text-[#1D1D1D]/60">
                  {member.role}
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 text-[#1D1D1D]/60 font-sans">
                  {member.email ? (
                    <span className="flex items-center gap-1.5">
                      <Mail size={14} className="text-[#FD630A]/60" />
                      <span>{member.email}</span>
                    </span>
                  ) : (
                    <span className="text-[#1D1D1D]/30 italic text-xs">No email set</span>
                  )}
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 text-right space-x-3">
                  <button
                    type="button"
                    onClick={() => handleEditClick(member)}
                    className="inline-flex items-center space-x-1 bg-[#1D1D1D] text-white hover:bg-[#FD630A] text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <Edit3 size={12} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(member.id)}
                    className="inline-flex items-center text-red-500 hover:text-red-700 font-bold text-xs bg-red-50 hover:bg-red-100 p-2 rounded-lg transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
            {teamList.length === 0 && (
              <tr>
                <td colSpan={5} className="p-12 text-center text-[#1D1D1D]/40 font-bold">
                  No active team members registered in database.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

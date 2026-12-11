"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { saveProductRecord, deleteProduct } from "@/app/actions";
import {
  uploadFileDirectWithProgress,
  formatFileSize,
} from "@/lib/direct-upload";

export default function ProductClient({ initialProducts }: { initialProducts: any[] }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<any[]>(initialProducts);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [size, setSize] = useState("medium");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [loadedBytes, setLoadedBytes] = useState(0);
  const [phaseText, setPhaseText] = useState("");
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const handleFileChange = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setUploadPercent(0);
    setLoadedBytes(0);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!name.trim() || !category.trim() || !imageFile) {
      setNotice({
        type: "error",
        message: "Please provide product name, category, and an image.",
      });
      return;
    }

    setIsSubmitting(true);
    setNotice(null);
    setUploadPercent(1);
    setPhaseText(`Uploading ${imageFile.name}...`);

    try {
      const uploaded = await uploadFileDirectWithProgress(
        imageFile,
        ({ percent, loadedBytes: loaded }) => {
          setUploadPercent(percent);
          setLoadedBytes(loaded);
        },
        "products"
      );

      setPhaseText("100% Uploaded — Saving product...");
      const res = await saveProductRecord({
        name: name.trim(),
        category: category.trim(),
        size,
        imageUrl: uploaded.publicUrl,
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to save product.");
      }

      if (res.product) {
        setProducts((prev) => [res.product, ...prev]);
      }

      const addedName = name.trim();
      setName("");
      setCategory("");
      setSize("medium");
      handleFileChange(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      setNotice({
        type: "success",
        message: `100% Complete — "${addedName}" uploaded and published successfully!`,
      });
      router.refresh();
    } catch (err: any) {
      setNotice({
        type: "error",
        message: err?.message || "Upload failed. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
      setPhaseText("");
    }
  };

  const handleDelete = async (id: string, productName: string) => {
    if (!confirm(`Delete "${productName}"?`)) return;
    await deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setNotice({
      type: "success",
      message: `"${productName}" deleted.`,
    });
    router.refresh();
  };

  return (
    <div className="space-y-10">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#1D1D1D]/10">
        <h2 className="text-xl font-bold text-[#1D1D1D] mb-6">Add New Product</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Product Name</label>
            <input
              type="text"
              required
              disabled={isSubmitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-3 focus:outline-none focus:border-[#FD630A]"
              placeholder="e.g. Premium Rice"
            />
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Category</label>
            <input
              type="text"
              required
              disabled={isSubmitting}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-3 focus:outline-none focus:border-[#FD630A]"
              placeholder="e.g. Grains"
            />
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Product Image</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              required={!imageFile}
              disabled={isSubmitting}
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FD630A] bg-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#1D1D1D]/5 file:text-[#1D1D1D] hover:file:bg-[#1D1D1D]/10 transition-all cursor-pointer text-sm"
            />
            {imageFile && previewUrl && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F3E6]/40 border border-[#1D1D1D]/10">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-12 h-12 rounded-lg object-cover border border-[#1D1D1D]/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1D1D1D] truncate">
                    {imageFile.name}
                  </p>
                  <p className="text-[11px] text-[#1D1D1D]/55">
                    {formatFileSize(imageFile.size)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-sm font-bold text-[#1D1D1D]/70">Display Size</label>
            <select
              value={size}
              disabled={isSubmitting}
              onChange={(e) => setSize(e.target.value)}
              className="border border-[#1D1D1D]/15 rounded-xl px-4 py-3 focus:outline-none focus:border-[#FD630A] bg-white"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
              <option value="tall">Tall</option>
            </select>
          </div>

          {/* Live Upload Progress Bar */}
          {isSubmitting && (
            <div className="md:col-span-2 p-4 rounded-xl bg-[#FD630A]/5 border border-[#FD630A]/30 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#1D1D1D]">
                <span className="flex items-center gap-2">
                  <Loader2 size={15} className="animate-spin text-[#FD630A]" />
                  <span>{phaseText || "Uploading..."}</span>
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

          {/* Success / Error Feedback */}
          {notice && (
            <div
              className={`md:col-span-2 p-4 rounded-xl border flex items-center justify-between gap-3 ${
                notice.type === "success"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-red-50 border-red-300 text-red-900"
              }`}
            >
              <div className="flex items-center gap-2.5 text-sm font-bold">
                {notice.type === "success" ? (
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle size={18} className="text-red-600 shrink-0" />
                )}
                <span>{notice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="opacity-60 hover:opacity-100"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="md:col-span-2 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#1D1D1D] hover:bg-[#FD630A] disabled:opacity-65 text-white px-8 py-3.5 rounded-xl font-bold transition-colors inline-flex items-center gap-2 text-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Uploading ({uploadPercent}%)...</span>
                </>
              ) : (
                <>
                  <UploadCloud size={17} />
                  <span>Upload &amp; Add Product</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#1D1D1D]/10 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F7F3E6] text-[#1D1D1D] text-xs uppercase tracking-wider font-bold">
              <th className="p-4 border-b border-[#1D1D1D]/5">Image</th>
              <th className="p-4 border-b border-[#1D1D1D]/5">Name</th>
              <th className="p-4 border-b border-[#1D1D1D]/5">Category</th>
              <th className="p-4 border-b border-[#1D1D1D]/5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products?.map((product) => (
              <tr key={product.id} className="hover:bg-[#F7F3E6]/50 transition-colors">
                <td className="p-4 border-b border-[#1D1D1D]/5">
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#1D1D1D]/10">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 font-bold text-[#1D1D1D]">
                  {product.name}
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 text-[#1D1D1D]/60">
                  {product.category}
                </td>
                <td className="p-4 border-b border-[#1D1D1D]/5 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(product.id, product.name)}
                    className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg font-bold text-xs transition-colors"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </td>
              </tr>
            ))}
            {(!products || products.length === 0) && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[#1D1D1D]/50 font-medium">
                  No products found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

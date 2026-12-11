import { supabaseAdmin } from "@/lib/supabase-admin";
import ProductClient from "./ProductClient";

export const revalidate = 0;

export default async function AdminProducts() {
  const { data: products } = await supabaseAdmin
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div>
      <h1 className="text-3xl font-bold text-[#1D1D1D] mb-8">Manage Products</h1>
      <ProductClient initialProducts={products || []} />
    </div>
  );
}

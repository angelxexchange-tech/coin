import { redirect } from "next/navigation";

// Middleware sends visitors without a session to /admin/login
export default function AdminPage() {
  redirect("/admin/dashboard");
}

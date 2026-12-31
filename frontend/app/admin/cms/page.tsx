import type { Metadata } from "next";
import { AdminSiteContent } from "../../../components/admin-site-content";

export const metadata: Metadata = {
  title: "Home page content | WorkBit Admin",
};

export default function AdminCMSPage() {
  return <AdminSiteContent />;
}

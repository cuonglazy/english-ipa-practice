import type { Metadata } from "next";
import { OrganizationSelector } from "@/components/portal/OrganizationSelector";

export const metadata: Metadata = { title: "Select Center" };
export default function SelectOrganizationPage() { return <OrganizationSelector />; }

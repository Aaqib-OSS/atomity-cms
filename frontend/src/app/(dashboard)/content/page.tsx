import type { Metadata } from "next";
import { ContentListCanvas } from "@/modules/content/ContentListCanvas";

export const metadata: Metadata = { title: "Content · Atomity CMS" };

// The list keeps its state in the URL (/content?type=news&page=2), so it is rendered per request. A prerendered
// (static) page is cached once for every /content?... URL: after loading the list with a query string, Next's router
// then ends navigations between list URLs on the URL the page was first loaded with (a clamped page stayed put, and
// returning from the editor lost the current filters).
export const dynamic = "force-dynamic";

export default function ContentPage() {
  return <ContentListCanvas />;
}

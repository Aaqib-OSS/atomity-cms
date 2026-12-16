import type { Metadata } from "next";
import { ContentEditorCanvas } from "@/modules/content/ContentEditorCanvas";
import { sanitizeReturnTo } from "@/modules/content/listParams";

export const metadata: Metadata = { title: "Edit content · Atomity CMS" };

export default async function EditContentPage(props: PageProps<"/content/[id]">) {
  const { id } = await props.params;
  const { returnTo } = await props.searchParams;
  // `?returnTo=` is the list view the user came from. Anything that is not a /content URL (or a repeated parameter) is ignored.
  return <ContentEditorCanvas contentId={id} listHref={sanitizeReturnTo(returnTo) ?? undefined} />;
}

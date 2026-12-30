// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ContentDoc } from "@/types/content";
import { RichTextEditor } from "./RichTextEditor";

vi.mock("@/modules/media/MediaPickerModal", () => ({
  MediaPickerModal: () => null,
}));

let origGetClientRects: PropertyDescriptor | undefined;
let origGetBoundingClientRect: PropertyDescriptor | undefined;

beforeAll(() => {
  origGetClientRects = Object.getOwnPropertyDescriptor(Range.prototype, "getClientRects");
  origGetBoundingClientRect = Object.getOwnPropertyDescriptor(Range.prototype, "getBoundingClientRect");
  const zeroRect = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [zeroRect] as unknown as DOMRectList,
  });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => zeroRect,
  });
});

afterAll(() => {
  if (origGetClientRects) Object.defineProperty(Range.prototype, "getClientRects", origGetClientRects);
  else delete (Range.prototype as unknown as Record<string, unknown>).getClientRects;
  if (origGetBoundingClientRect) Object.defineProperty(Range.prototype, "getBoundingClientRect", origGetBoundingClientRect);
  else delete (Range.prototype as unknown as Record<string, unknown>).getBoundingClientRect;
});

afterEach(() => cleanup());

const HINT = "Enter a valid https:// or http:// URL, mailto: address, /path, or #section.";

type TiptapDomNode = HTMLElement & {
  editor?: {
    commands: {
      setTextSelection: (range: { from: number; to: number }) => boolean;
    };
    getJSON: () => ContentDoc;
  };
};

function paragraphDoc(text: string, href?: string): ContentDoc {
  const marks = href ? [{ type: "link", attrs: { href } }] : undefined;
  return {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text, ...(marks ? { marks } : {}) }] }],
  };
}

async function openLinkDialog(doc: ContentDoc, selectAll = true) {
  const onChange = vi.fn();
  render(<RichTextEditor value={doc} onChange={onChange} />);

  const textbox = await screen.findByRole("textbox", { name: "Content" });
  await waitFor(() => {
    expect((textbox as TiptapDomNode).editor).toBeDefined();
  });

  if (selectAll) {
    const editor = (textbox as TiptapDomNode).editor!;
    const end = doc.content![0]!.content![0]!.text!.length + 1;
    await act(async () => {
      editor.commands.setTextSelection({ from: 1, to: end });
    });
  }

  fireEvent.click(screen.getByRole("button", { name: "Link (Ctrl+K)" }));
  const dialog = screen.getByRole("dialog");
  const input = screen.getByLabelText("URL") as HTMLInputElement;
  const apply = screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement;
  return { dialog, input, apply, onChange, textbox };
}

describe("RichTextEditor LinkDialog", () => {
  // Assertions that fail on main
  it.each(["https://", "http://", "mailto:", "#", "//example.com", "/\\example.com"])(
    "rejects invalid URL %j, disables Apply, shows the hint, and does not submit on Enter",
    async (badUrl) => {
      const { input, apply } = await openLinkDialog(paragraphDoc("Read more"));

      fireEvent.change(input, { target: { value: badUrl } });

      expect(apply.disabled).toBe(true);
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByText(HINT)).toBeTruthy();

      fireEvent.submit(input.closest("form")!);
      expect(screen.getByRole("dialog")).toBeTruthy();
    },
  );

  // Regression guards
  it.each([
    ["  https://example.com  ", "https://example.com"],
    ["http://example.com/a", "http://example.com/a"],
    ["mailto:test@example.com?subject=Hi", "mailto:test@example.com?subject=Hi"],
    ["/docs", "/docs"],
    ["/", "/"],
    ["#section", "#section"],
  ])("accepts valid URL %j and applies the trimmed href", async (entered, expected) => {
    const { input, apply, textbox } = await openLinkDialog(paragraphDoc("Read more"));

    fireEvent.change(input, { target: { value: entered } });

    expect(apply.disabled).toBe(false);
    expect(input.getAttribute("aria-invalid")).toBe("false");

    fireEvent.click(apply);
    expect(screen.queryByRole("dialog")).toBeNull();

    const json = (textbox as TiptapDomNode).editor!.getJSON();
    const mark = json.content?.[0]?.content?.[0]?.marks?.find((m) => m.type === "link");
    expect(mark?.attrs?.href).toBe(expected);
  });

  it("removes an existing link when cleared and applied", async () => {
    const { input, apply, textbox } = await openLinkDialog(paragraphDoc("Read more", "https://example.com"));

    expect(input.value).toBe("https://example.com");
    fireEvent.change(input, { target: { value: "   " } });
    expect(apply.disabled).toBe(false);
    expect(input.getAttribute("aria-invalid")).toBe("false");

    fireEvent.click(apply);
    expect(screen.queryByRole("dialog")).toBeNull();

    const json = (textbox as TiptapDomNode).editor!.getJSON();
    expect(json.content?.[0]?.content?.[0]?.marks).toBeUndefined();
  });

  it("removes an existing link with the Remove link button", async () => {
    const { textbox } = await openLinkDialog(paragraphDoc("Read more", "https://example.com"));

    fireEvent.click(screen.getByRole("button", { name: "Remove link" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    const json = (textbox as TiptapDomNode).editor!.getJSON();
    expect(json.content?.[0]?.content?.[0]?.marks).toBeUndefined();
  });

  it("leaves an existing link unchanged when Cancel is clicked", async () => {
    const { input, textbox } = await openLinkDialog(paragraphDoc("Read more", "https://example.com"));

    fireEvent.change(input, { target: { value: "https://changed.example" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    const json = (textbox as TiptapDomNode).editor!.getJSON();
    const mark = json.content?.[0]?.content?.[0]?.marks?.find((m) => m.type === "link");
    expect(mark?.attrs?.href).toBe("https://example.com");
  });
});

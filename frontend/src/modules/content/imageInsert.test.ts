// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { GapCursor } from "@tiptap/pm/gapcursor";
import { afterEach, describe, expect, it } from "vitest";
import { editorExtensions } from "./extensions";
import { insertImage } from "./insertImage";

/** Top-level block layout, e.g. ["paragraph:intro", "image:a", "horizontalRule"]. */
function blocks(editor: Editor): string[] {
  const out: string[] = [];
  editor.state.doc.forEach((node) => {
    if (node.type.name === "image") out.push(`image:${node.attrs.mediaId as string}`);
    else if (node.isTextblock) out.push(`${node.type.name}:${node.textContent}`);
    else out.push(node.type.name);
  });
  return out;
}

const attrs = (id: string) => ({ src: `/api/v1/media/${id}/file`, alt: id, mediaId: id });

function mediaIds(editor: Editor): string[] {
  const ids: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "image") ids.push(node.attrs.mediaId as string);
  });
  return ids;
}

describe("insertImage", () => {
  let editor: Editor;

  afterEach(() => editor?.destroy());

  function createEditor() {
    editor = new Editor({
      extensions: editorExtensions,
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });
  }

  it("keeps the image when the user types right after inserting it", () => {
    createEditor();
    insertImage(editor, attrs("a"));
    editor.commands.insertContent("hello");

    expect(mediaIds(editor)).toEqual(["a"]);
    expect(editor.getText()).toContain("hello");
  });

  it("keeps every image when two are inserted one after the other", () => {
    createEditor();
    insertImage(editor, attrs("a"));
    insertImage(editor, attrs("b"));

    expect(mediaIds(editor)).toEqual(["a", "b"]);
  });

  it("keeps all images and the typed text across image, text, image", () => {
    createEditor();
    insertImage(editor, attrs("a"));
    editor.commands.insertContent("between");
    insertImage(editor, attrs("b"));
    editor.commands.insertContent("end");

    expect(mediaIds(editor)).toEqual(["a", "b"]);
    expect(editor.getText()).toContain("between");
    expect(editor.getText()).toContain("end");
  });

  it("leaves a text cursor, not a selected image, after inserting", () => {
    createEditor();
    insertImage(editor, attrs("a"));

    expect(editor.state.selection.constructor.name).not.toBe("NodeSelection");
    expect(editor.state.selection.empty).toBe(true);
  });

  describe("with existing blocks after the cursor", () => {
    const existing = {
      image: { type: "image", attrs: { src: "/api/v1/media/z/file", alt: "z", mediaId: "z" } },
      divider: { type: "horizontalRule" },
    };

    function createEditorBefore(next: (typeof existing)[keyof typeof existing]) {
      editor = new Editor({
        extensions: editorExtensions,
        content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "intro" }] }, next] },
      });
      editor.commands.setTextSelection(editor.state.doc.firstChild!.content.size + 1);
    }

    it("keeps the existing image when typing right after inserting before it", () => {
      createEditorBefore(existing.image);
      insertImage(editor, attrs("a"));
      editor.commands.insertContent("hello");

      expect(blocks(editor)).toEqual(["paragraph:intro", "image:a", "paragraph:hello", "image:z", "paragraph:"]);
    });

    it("keeps the existing image when two images are inserted before it", () => {
      createEditorBefore(existing.image);
      insertImage(editor, attrs("a"));
      insertImage(editor, attrs("b"));

      expect(blocks(editor)).toEqual(["paragraph:intro", "image:a", "image:b", "image:z", "paragraph:"]);
    });

    it("keeps the existing image when typing between two consecutive insertions", () => {
      createEditorBefore(existing.image);
      insertImage(editor, attrs("a"));
      editor.commands.insertContent("one");
      insertImage(editor, attrs("b"));
      editor.commands.insertContent("two");

      expect(blocks(editor)).toEqual([
        "paragraph:intro",
        "image:a",
        "paragraph:one",
        "image:b",
        "paragraph:two",
        "image:z",
        "paragraph:",
      ]);
    });

    it("keeps the divider when inserting before it and typing", () => {
      createEditorBefore(existing.divider);
      insertImage(editor, attrs("a"));
      editor.commands.insertContent("hello");

      expect(blocks(editor)).toEqual(["paragraph:intro", "image:a", "paragraph:hello", "horizontalRule", "paragraph:"]);
    });

    it("keeps the divider when two images are inserted before it", () => {
      createEditorBefore(existing.divider);
      insertImage(editor, attrs("a"));
      insertImage(editor, attrs("b"));

      expect(blocks(editor)).toEqual(["paragraph:intro", "image:a", "image:b", "horizontalRule", "paragraph:"]);
    });

    it("puts a gap cursor, not a node selection, before a non-text block", () => {
      createEditorBefore(existing.image);
      insertImage(editor, attrs("a"));

      expect(editor.state.selection).toBeInstanceOf(GapCursor);
    });

    it("moves into the next paragraph when it holds text", () => {
      editor = new Editor({
        extensions: editorExtensions,
        content: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "intro" }] },
            { type: "paragraph", content: [{ type: "text", text: "outro" }] },
          ],
        },
      });
      editor.commands.setTextSelection(6);
      insertImage(editor, attrs("a"));
      editor.commands.insertContent("x");

      expect(blocks(editor)).toEqual(["paragraph:intro", "image:a", "paragraph:xoutro"]);
    });
  });
});

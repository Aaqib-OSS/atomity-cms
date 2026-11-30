// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { GapCursor } from "@tiptap/pm/gapcursor";
import type { Node, ResolvedPos } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { afterEach, describe, expect, it } from "vitest";
import { editorExtensions } from "./extensions";
import { insertImage } from "./insertImage";

/** One block as a string: "image:a", "paragraph:text", "horizontalRule", "blockquote[paragraph:q,image:a]". */
function outline(node: Node): string {
  if (node.type.name === "image") return `image:${node.attrs.mediaId as string}`;
  if (node.isTextblock) return `${node.type.name}:${node.textContent}`;
  if (node.childCount === 0) return node.type.name;
  const children: string[] = [];
  node.forEach((child) => children.push(outline(child)));
  return `${node.type.name}[${children.join(",")}]`;
}

/** The document's top-level blocks, e.g. ["paragraph:intro", "image:a", "horizontalRule"]. */
function blocks(editor: Editor): string[] {
  const out: string[] = [];
  editor.state.doc.forEach((node) => out.push(outline(node)));
  return out;
}

/** The selection must be a text cursor in a text block, or a gap cursor the schema accepts; never a selected node. */
function expectValidSelection(editor: Editor) {
  const { selection } = editor.state;
  if (selection instanceof GapCursor) {
    expect((GapCursor as unknown as { valid(p: ResolvedPos): boolean }).valid(selection.$from)).toBe(true);
  } else {
    expect(selection).toBeInstanceOf(TextSelection);
    expect(selection.empty).toBe(true);
    expect(selection.$from.parent.isTextblock).toBe(true);
  }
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

  describe("inside paragraphs and nested containers", () => {
    const text = (value: string) => ({ type: "paragraph", content: [{ type: "text", text: value }] });
    const image = (id: string) => ({ type: "image", attrs: { src: `/api/v1/media/${id}/file`, alt: id, mediaId: id } });
    const divider = { type: "horizontalRule" };

    /** Opens `content` and puts the cursor at doc position `pos`. */
    function openAt(content: object[], pos: number) {
      editor = new Editor({ extensions: editorExtensions, content: { type: "doc", content } });
      editor.commands.setTextSelection(pos);
    }

    it("keeps the text selection when inserting at the start of a non-empty paragraph", () => {
      openAt([text("hello"), image("z")], 1);
      insertImage(editor, attrs("a"));

      expect(blocks(editor)).toEqual(["image:a", "paragraph:hello", "image:z", "paragraph:"]);
      expectValidSelection(editor);
      expect(editor.state.selection.$from.parent.textContent).toBe("hello");

      editor.commands.insertContent("x");
      expect(blocks(editor)).toEqual(["image:a", "paragraph:xhello", "image:z", "paragraph:"]);
    });

    it("keeps the text selection when inserting in the middle of a paragraph", () => {
      openAt([text("hello"), image("z")], 3);
      insertImage(editor, attrs("a"));

      expect(blocks(editor)).toEqual(["paragraph:he", "image:a", "paragraph:llo", "image:z", "paragraph:"]);
      expectValidSelection(editor);

      editor.commands.insertContent("x");
      expect(blocks(editor)).toEqual(["paragraph:he", "image:a", "paragraph:xllo", "image:z", "paragraph:"]);
    });

    it("keeps the existing blocks across consecutive inserts in the middle of a paragraph", () => {
      openAt([text("hello"), divider], 3);
      insertImage(editor, attrs("a"));
      insertImage(editor, attrs("b"));
      expectValidSelection(editor);
      editor.commands.insertContent("x");

      expect(blocks(editor)).toEqual([
        "paragraph:he",
        "image:a",
        "image:b",
        "paragraph:xllo",
        "horizontalRule",
        "paragraph:",
      ]);
    });

    it("keeps the image after a blockquote when inserting at the end of the quote and typing", () => {
      openAt([{ type: "blockquote", content: [text("q")] }, image("z")], 3);
      insertImage(editor, attrs("a"));

      expect(blocks(editor)).toEqual(["blockquote[paragraph:q,image:a]", "image:z", "paragraph:"]);
      expectValidSelection(editor);
      expect(editor.state.selection.$from.depth).toBeGreaterThan(0);

      editor.commands.insertContent("x");
      expect(blocks(editor)).toEqual(["blockquote[paragraph:q,image:a,paragraph:x]", "image:z", "paragraph:"]);
    });

    it("keeps the image after a blockquote across consecutive inserts", () => {
      openAt([{ type: "blockquote", content: [text("q")] }, image("z")], 3);
      insertImage(editor, attrs("a"));
      insertImage(editor, attrs("b"));
      expectValidSelection(editor);
      editor.commands.insertContent("x");

      expect(blocks(editor)).toEqual(["blockquote[paragraph:q,image:a,image:b,paragraph:x]", "image:z", "paragraph:"]);
    });

    it("keeps the divider after a blockquote when inserting and typing", () => {
      openAt([{ type: "blockquote", content: [text("q")] }, divider], 3);
      insertImage(editor, attrs("a"));
      expectValidSelection(editor);
      editor.commands.insertContent("x");

      expect(blocks(editor)).toEqual(["blockquote[paragraph:q,image:a,paragraph:x]", "horizontalRule", "paragraph:"]);
    });

    it("keeps the divider after a list when inserting at the end of a list item and typing", () => {
      const list = { type: "bulletList", content: [{ type: "listItem", content: [text("li")] }] };
      openAt([list, divider], 5);
      insertImage(editor, attrs("a"));

      expect(blocks(editor)).toEqual(["bulletList[listItem[paragraph:li,image:a]]", "horizontalRule", "paragraph:"]);
      expectValidSelection(editor);

      editor.commands.insertContent("x");
      expect(blocks(editor)).toEqual([
        "bulletList[listItem[paragraph:li,image:a,paragraph:x]]",
        "horizontalRule",
        "paragraph:",
      ]);
    });

    it("keeps the image after a list across consecutive inserts in a list item", () => {
      const list = { type: "bulletList", content: [{ type: "listItem", content: [text("li")] }] };
      openAt([list, image("z")], 5);
      insertImage(editor, attrs("a"));
      editor.commands.insertContent("one");
      insertImage(editor, attrs("b"));
      expectValidSelection(editor);
      editor.commands.insertContent("two");

      expect(blocks(editor)).toEqual([
        "bulletList[listItem[paragraph:li,image:a,paragraph:one,image:b,paragraph:two]]",
        "image:z",
        "paragraph:",
      ]);
    });
  });
});

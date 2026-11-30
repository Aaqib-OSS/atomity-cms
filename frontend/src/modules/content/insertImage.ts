import type { Editor } from "@tiptap/core";
import { GapCursor } from "@tiptap/pm/gapcursor";
import type { ResolvedPos } from "@tiptap/pm/model";
import { NodeSelection, Selection, TextSelection } from "@tiptap/pm/state";

export interface ImageAttrs {
  src: string;
  alt: string;
  mediaId: string;
}

type GapCursorStatic = { valid($pos: ResolvedPos): boolean };

/**
 * Inserts an image and leaves the cursor somewhere safe next to it.
 *
 * Inserting a block image can leave it selected as a node. Without moving the cursor, the next
 * keystroke or the next inserted image replaces the one that was just added. When the insert
 * already left a normal selection (for example at the start or in the middle of a paragraph),
 * that selection is kept as is.
 *
 * When the image is selected, the cursor goes to the position right after it, inside the same
 * container, and never onto a neighbouring node:
 * - a text block follows: a text cursor at the start of it;
 * - anything else follows (another image, a divider) or the container ends (blockquote, list
 *   item): a gap cursor, only if the schema says a gap cursor is valid there;
 * - otherwise the nearest text position, so nothing existing is selected.
 */
export function insertImage(editor: Editor, attrs: ImageAttrs): void {
  editor.chain().focus().insertContent({ type: "image", attrs }).run();
  editor.commands.command(({ tr, dispatch }) => {
    if (!dispatch) return true;
    const selection = tr.selection;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== "image") return true;

    const $after = tr.doc.resolve(selection.to);
    if ($after.nodeAfter?.isTextblock) {
      tr.setSelection(TextSelection.create(tr.doc, $after.pos + 1));
    } else if ((GapCursor as unknown as GapCursorStatic).valid($after)) {
      tr.setSelection(new GapCursor($after));
    } else {
      const text = Selection.findFrom($after, 1, true) ?? Selection.findFrom($after, -1, true);
      if (text) tr.setSelection(text);
    }
    return true;
  });
}

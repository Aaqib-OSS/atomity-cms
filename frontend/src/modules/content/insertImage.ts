import type { Editor } from "@tiptap/core";
import { GapCursor } from "@tiptap/pm/gapcursor";
import { Selection, TextSelection } from "@tiptap/pm/state";

export interface ImageAttrs {
  src: string;
  alt: string;
  mediaId: string;
}

/**
 * Inserts an image and moves the cursor to a safe position right after it.
 *
 * Inserting an image leaves it selected as a node. Without moving the cursor, the next
 * keystroke or the next inserted image replaces the one that was just added.
 *
 * The cursor goes into the following block when that block holds text. When the next block
 * is something else (another image, a divider), `Selection.near` would select it and the next
 * keystroke would delete it, so the cursor becomes a gap cursor between the two blocks.
 */
export function insertImage(editor: Editor, attrs: ImageAttrs): void {
  editor.chain().focus().insertContent({ type: "image", attrs }).run();
  editor.commands.command(({ tr, dispatch }) => {
    if (!dispatch) return true;
    const $after = tr.doc.resolve(tr.selection.to);
    const next = $after.nodeAfter;
    if (next?.isTextblock) {
      tr.setSelection(TextSelection.create(tr.doc, $after.pos + 1));
    } else if (next) {
      tr.setSelection(new GapCursor($after));
    } else {
      tr.setSelection(Selection.near($after, 1));
    }
    return true;
  });
}

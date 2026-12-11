import type { ReactNodeViewProps } from "@tiptap/react";

/**
 * Typed props for our NodeView components. TipTap's `node.attrs` is a loose
 * `Attrs` record, so each extension narrows it to its own shape via this
 * helper instead of fighting the generic.
 */
export interface NodeViewOwnProps<TAttrs extends Record<string, unknown>> {
  node: { attrs: TAttrs };
}

export type TypedNodeViewProps<TAttrs extends Record<string, unknown>> = NodeViewOwnProps<TAttrs>;

/** Cast helper for ReactNodeViewRenderer — narrows the loose TipTap props. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function typedNodeView<TAttrs extends Record<string, any>>(
  component: (props: TypedNodeViewProps<TAttrs>) => React.ReactNode,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return component as unknown as (props: ReactNodeViewProps<HTMLElement>) => React.ReactNode;
}

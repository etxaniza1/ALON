type Child = Node | string | null;

/** Tiny element builder; the interface is small enough not to need a framework. */
export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { class?: string } = {}, ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const { class: cls, ...rest } = props;
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.assign(e, rest);
  for (const c of children) if (c !== null) e.append(c);
  return e;
};

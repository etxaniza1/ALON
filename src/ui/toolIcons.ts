import type { ToolId } from '../tools/catalogue.ts';

const svg = (d: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

/** Outlines of the things one can carry. They are never named. */
export const TOOL_ICONS: Record<ToolId, string> = {
  torch: svg('<path d="M4 9.5h9l4-2.5v10l-4-2.500H4zM20 9.500l1.500-1M20.500 12H22M20 14.500l1.500 1"/>'),
  binoculars: svg('<path d="M7 6v3L4.500 17M17 6v3l2.500 8M10 6v11M14 6v11M7 6h3M14 6h3M10 10h4"/><circle cx="7.200" cy="17" r="2.800"/><circle cx="16.800" cy="17" r="2.800"/>'),
  camera: svg('<path d="M4 8h3l1.500-2.500h7L17 8h3v10H4zM7 21h10"/><circle cx="12" cy="12.800" r="3.200"/>'),
  radio: svg('<path d="M4 9h16v10H4zM7 9l9-5.500"/><circle cx="9" cy="14" r="2.600"/><path d="M15 12.500h2.500M15 15.500h2.500"/>'),
  music: svg('<path d="M4 11h13v8H4zM3 8h15v3H3zM17 15h3v-3.500"/><path d="M10.500 8V4.500l3 1"/>'),
  mirror: svg('<circle cx="12" cy="8.500" r="5.500"/><path d="M12 14v7M9.500 8.500 13 5.500"/>'),
  eraser: svg('<path d="m9 18-5-5 9-9 7 7-7 7zM9 8l7 7M7 21h13"/>'),
};

export const KEY_ICON = svg('<circle cx="7.500" cy="12" r="4"/><path d="M11.500 12H21M17 12v3.500M20 12v2.500"/>');

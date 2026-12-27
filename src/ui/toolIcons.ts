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

/** What their own hand can do. */
export const JOKER_ICON = svg('<path d="M7.500 13.500c-.8-2 .3-3.500-1.500-3.500-1.300 0-1.800 1-1.900 2.200M16.500 13.500c.8-2-.3-3.500 1.500-3.500 1.300 0 1.800 1 1.900 2.200M4.100 12.200C3.500 8.500 5 6 7.500 6c1.300 0 2.300.5 3 1.300L12 4.500l1.500 2.800c.7-.8 1.700-1.300 3-1.300 2.500 0 4 2.500 3.400 6.200M7.500 13.500c2.800 1 6.200 1 9 0M7.500 17l1.500 3 1.500-2.500L12 20.500l1.500-3L15 20l1.500-3c-2.800 1-6.200 1-9 0z"/><circle cx="12" cy="3.300" r="1.100"/><circle cx="4" cy="13.500" r="1.200"/><circle cx="20" cy="13.500" r="1.200"/>');

export const KEY_ICON = svg('<circle cx="7.500" cy="12" r="4"/><path d="M11.500 12H21M17 12v3.500M20 12v2.500"/>');
/** Its two buttons, either of which can be lit. */
export const MOUSE_ICON = '<svg viewBox="0 0 24 32" aria-hidden="true"><path class="l" d="M11.300 2.500v10.700H3V11a8.500 8.500 0 0 1 8.300-8.500Z"/><path class="r" d="M12.700 2.500v10.700H21V11a8.500 8.500 0 0 0-8.300-8.500Z"/><path d="M3 14.600h18V21a9 9 0 0 1-18 0Z"/></svg>';

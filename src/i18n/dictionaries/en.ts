export const en = {
  brand: "ToolHub",
  skipToContent: "Skip to content",
  search: "Search workspaces…",
  searchDescription: "Search the ToolHub catalog by task, format, or protocol.",
  searchEmpty: "No workspaces found.",
  searchShortcut: "Ctrl K",
  layout: {
    titleSuffix: "Precision Workbench",
    description:
      "Focused professional tools with clear data boundaries. Each workspace tells you what leaves your device before you run it.",
  },
  home: {
    badge: "Local-first with explicit data boundaries",
    heroTitle: "Useful tools. Clear data boundaries.",
    heroSubtitle:
      "Focused workspaces for email, network, content, and developer operations.",
    searchPlaceholder: "Search workspaces…",
    searchHint: "or press",
    allCategories: "All",
    noResults: "No workspaces match your search.",
    comingSoon: "Coming soon",
  },
  footer: {
    blurb:
      "A local-first precision workbench for email, network, content, and developer operations.",
    toolsHeading: "Tools",
    categoriesHeading: "Collections",
    privacyHeading: "Clear data boundaries",
    privacy:
      "Processing varies by tool. Every workspace identifies device, server, and external-provider activity before use.",
    rights: "All rights reserved.",
  },
  tool: {
    clientSide: "Processing disclosed",
    notFoundTitle: "Tool not found",
    notFoundBody:
      "The tool you are looking for does not exist or has been moved.",
    backHome: "Browse all tools",
  },
} as const;

export type Dictionary = typeof en;

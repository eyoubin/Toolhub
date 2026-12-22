export const PLATFORM_PRESETS = { x: 280, bluesky: 300, mastodon: 500, linkedin: 3000 } as const;
export type ThreadPlatform = keyof typeof PLATFORM_PRESETS;
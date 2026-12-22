export type LinkPlatform =
  | "x"
  | "youtube"
  | "instagram"
  | "facebook"
  | "tiktok"
  | "other";

export type VaultStatusFilter = "all" | "unread" | "watched";

export interface VaultItem {
  id: string;
  url: string;
  platform: LinkPlatform;
  title: string;
  note: string;
  tags: string[];
  watched: boolean;
  createdAt: string;
  updatedAt: string;
  watchedAt: string | null;
}

export interface VaultData {
  version: 1;
  items: VaultItem[];
}

export interface VaultFilter {
  query?: string;
  platform?: LinkPlatform | "all";
  status?: VaultStatusFilter;
}

export interface VaultItemPatch {
  url?: string;
  title?: string;
  note?: string;
  tags?: readonly string[] | string;
  watched?: boolean;
}
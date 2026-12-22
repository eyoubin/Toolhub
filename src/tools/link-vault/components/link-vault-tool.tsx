"use client";

import * as React from "react";
import {
  Bookmark,
  Check,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_ITEMS,
  MAX_NOTE,
  MAX_TITLE,
  MAX_URL,
  PLATFORM_LABELS,
  createItem,
  exportCsv,
  exportJson,
  filterItems,
  loadVault,
  parseImport,
  saveVault,
  sortItems,
  toggleWatched,
  validateUrl,
  type LinkPlatform,
  type VaultData,
  type VaultItem,
  type VaultStatusFilter,
} from "../engine";
import { CopyButton } from "@/components/shared/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type PlatformFilter = LinkPlatform | "all";

const PLATFORM_OPTIONS: { value: PlatformFilter; label: string }[] = [
  { value: "all", label: "All platforms" },
  { value: "x", label: "X" },
  { value: "youtube", label: "YouTube" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "other", label: "Other" },
];

const STATUS_OPTIONS: { value: VaultStatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "unread", label: "Unwatched" },
  { value: "watched", label: "Watched" },
];

interface ImportReport {
  added: number;
  skipped: number;
  warnings: string[];
}

function splitTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function compareUrlKey(url: string): string {
  const validation = validateUrl(url);
  return validation.ok
    ? validation.url.toLowerCase()
    : url.trim().toLowerCase();
}

export default function LinkVaultTool() {
  const [items, setItems] = React.useState<VaultItem[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [storageWarning, setStorageWarning] = React.useState<string | null>(
    null,
  );
  const [storageUnavailable, setStorageUnavailable] = React.useState(false);
  const storageRef = React.useRef<Storage | null>(null);
  const skipInitialSaveRef = React.useRef(true);

  const [urlInput, setUrlInput] = React.useState("");
  const [titleInput, setTitleInput] = React.useState("");
  const [noteInput, setNoteInput] = React.useState("");
  const [tagsInput, setTagsInput] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [formNotice, setFormNotice] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [platformFilter, setPlatformFilter] =
    React.useState<PlatformFilter>("all");
  const [statusFilter, setStatusFilter] =
    React.useState<VaultStatusFilter>("all");

  const [importError, setImportError] = React.useState<string | null>(null);
  const [importReport, setImportReport] = React.useState<ImportReport | null>(
    null,
  );
  const [confirmClear, setConfirmClear] = React.useState(false);
  const importInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let storage: Storage | null = null;
      try {
        storage = window.localStorage;
      } catch {
        setStorageUnavailable(true);
        setStorageWarning(
          "Browser storage is unavailable. Links can be added for this session but will not be kept after you close the page.",
        );
        setHydrated(true);
        return;
      }
      storageRef.current = storage;
      const loaded = loadVault(storage);
      setItems(loaded.data.items);
      if (loaded.warning) setStorageWarning(loaded.warning);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    if (skipInitialSaveRef.current) {
      skipInitialSaveRef.current = false;
      return;
    }
    const storage = storageRef.current;
    if (!storage || storageUnavailable) return;
    const result = saveVault(storage, { version: 1, items });
    if (!result.ok) {
      setStorageWarning(
        result.message ??
          "Saved links could not be saved in this browser.",
      );
    } else {
      setStorageWarning(null);
    }
  }, [items, hydrated, storageUnavailable]);

  const totalCount = items.length;
  const watchedCount = items.filter((item) => item.watched).length;
  const remainingCount = Math.max(0, MAX_ITEMS - totalCount);
  const vaultFull = totalCount >= MAX_ITEMS;
  const hasActiveFilters =
    search.trim() !== "" ||
    platformFilter !== "all" ||
    statusFilter !== "all";

  const visibleItems = React.useMemo(
    () =>
      sortItems(
        filterItems(items, {
          query: search,
          platform: platformFilter,
          status: statusFilter,
        }),
      ),
    [items, search, platformFilter, statusFilter],
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormNotice(null);
    if (vaultFull) {
      setFormError(
        `The vault is full (${MAX_ITEMS} saved links). Delete a link before adding another.`,
      );
      return;
    }
    const validation = validateUrl(urlInput);
    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }
    const duplicate = items.some(
      (item) => compareUrlKey(item.url) === validation.url.toLowerCase(),
    );
    if (duplicate) {
      setFormError("This link is already saved.");
      return;
    }
    const created = createItem(
      {
        url: urlInput,
        title: titleInput,
        note: noteInput,
        tags: splitTags(tagsInput),
      },
      new Date(),
    );
    if (!created.ok) {
      setFormError(created.message);
      return;
    }
    setItems((current) => [created.item, ...current]);
    setUrlInput("");
    setTitleInput("");
    setNoteInput("");
    setTagsInput("");
    setFormError(null);
    setFormNotice("Link saved in this browser.");
  }

  function handleToggleWatched(id: string) {
    const stamp = new Date();
    setItems((current) =>
      current.map((item) =>
        item.id === id ? toggleWatched(item, stamp) : item,
      ),
    );
  }

  function handleDelete(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
    setFormNotice(null);
  }

  function handleExportJson() {
    const data: VaultData = { version: 1, items: sortItems(items) };
    downloadText(
      "link-vault.json",
      exportJson(data),
      "application/json;charset=utf-8",
    );
    toast.success("Exported JSON");
  }

  function handleExportCsv() {
    downloadText(
      "link-vault.csv",
      exportCsv(sortItems(items)),
      "text/csv;charset=utf-8",
    );
    toast.success("Exported CSV");
  }

  async function handleImportFile(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = "";
    if (!file) return;
    setImportError(null);
    setImportReport(null);
    try {
      const text = await file.text();
      const result = parseImport(text, items, new Date());
      if (!result.ok) {
        setImportError(result.message);
        return;
      }
      if (result.items.length > 0) {
        setItems((current) =>
          [...result.items, ...current].slice(0, MAX_ITEMS),
        );
      }
      setImportReport({
        added: result.added,
        skipped: result.skipped,
        warnings: result.warnings,
      });
      toast.success(
        `Imported ${result.added} link${result.added === 1 ? "" : "s"}`,
      );
    } catch {
      setImportError("Could not read the selected file.");
    }
  }

  function handleClearAll() {
    setItems([]);
    setConfirmClear(false);
    setFormError(null);
    setFormNotice("All saved links were cleared from this browser.");
    setImportError(null);
    setImportReport(null);
    toast.success("Vault cleared");
  }

  function resetFilters() {
    setSearch("");
    setPlatformFilter("all");
    setStatusFilter("all");
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">
        {totalCount} saved links, {watchedCount} watched, {visibleItems.length}{" "}
        shown
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Everything runs on-device in your browser. Saved links live in local
          storage in this browser only: no account, no sync, and no upload.
          Clearing site data deletes them. Up to {MAX_ITEMS} links can be
          saved.
        </span>
      </p>

      {storageWarning ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{storageWarning}</span>
        </p>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Total saved", value: totalCount },
          { label: "Watched", value: watchedCount },
          { label: `Remaining to ${MAX_ITEMS}`, value: remainingCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="min-w-0 rounded-lg border bg-muted/30 px-2 py-2 sm:px-3"
          >
            <p className="text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
              {stat.label}
            </p>
            <p className="font-mono text-sm">{stat.value}</p>
          </div>
        ))}
      </div>

      <section
        className="rounded-xl border bg-card p-3 sm:p-4"
        aria-labelledby="lv-add-heading"
      >
        <div className="mb-3 flex items-center gap-2">
          <Bookmark className="size-4 text-muted-foreground" aria-hidden />
          <h2
            id="lv-add-heading"
            className="text-sm font-semibold tracking-tight"
          >
            Save a link
          </h2>
        </div>

        {vaultFull ? (
          <p
            role="status"
            className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
          >
            Vault full: {MAX_ITEMS} saved links is the maximum. Delete a link
            below to make room.
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="lv-url" className="text-xs text-muted-foreground">
              Link URL <span aria-hidden="true" className="text-destructive">*</span>
            </Label>
            <Input
              id="lv-url"
              type="url"
              inputMode="url"
              value={urlInput}
              onChange={(event) => {
                setUrlInput(event.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="https://example.com/watch"
              maxLength={MAX_URL}
              autoComplete="off"
              spellCheck={false}
              required
              disabled={!hydrated}
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? "lv-form-error" : undefined}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="lv-title"
                className="text-xs text-muted-foreground"
              >
                Title (optional)
              </Label>
              <Input
                id="lv-title"
                value={titleInput}
                onChange={(event) => setTitleInput(event.target.value)}
                placeholder="Defaults to the link address"
                maxLength={MAX_TITLE}
                disabled={!hydrated}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="lv-tags"
                className="text-xs text-muted-foreground"
              >
                Tags (optional)
              </Label>
              <Input
                id="lv-tags"
                value={tagsInput}
                onChange={(event) => setTagsInput(event.target.value)}
                placeholder="travel, tutorial, later"
                disabled={!hydrated}
              />
              <p className="text-[11px] text-muted-foreground">
                Comma-separated, up to 10 tags of 32 characters each.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="lv-note"
                className="text-xs text-muted-foreground"
              >
                Note (optional)
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {noteInput.length}/{MAX_NOTE}
              </span>
            </div>
            <Textarea
              id="lv-note"
              value={noteInput}
              onChange={(event) => setNoteInput(event.target.value)}
              placeholder="Why you saved it, where you left off, or what to look for..."
              maxLength={MAX_NOTE}
              className="min-h-20"
              disabled={!hydrated}
            />
          </div>

          {formError ? (
            <p
              id="lv-form-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {formError}
            </p>
          ) : null}

          {formNotice ? (
            <p
              role="status"
              className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"
            >
              <Check className="size-3.5" aria-hidden /> {formNotice}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={!hydrated || vaultFull}>
              <Bookmark aria-hidden /> Save link
            </Button>
            <span className="text-[11px] text-muted-foreground">
              http and https links only. Duplicate links are refused.
            </span>
          </div>
        </form>
      </section>

      <section
        className="space-y-3 rounded-xl border bg-card p-3 sm:p-4"
        aria-label="Search, filter and export saved links"
      >
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <div className="space-y-1">
            <Label
              htmlFor="lv-search"
              className="text-xs text-muted-foreground"
            >
              Search
            </Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="lv-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, note, tag or URL"
                className="pl-8"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label
              htmlFor="lv-platform-filter"
              className="text-xs text-muted-foreground"
            >
              Platform
            </Label>
            <Select
              value={platformFilter}
              onValueChange={(value) =>
                setPlatformFilter(value as PlatformFilter)
              }
            >
              <SelectTrigger
                id="lv-platform-filter"
                className="w-full sm:w-40"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label
              htmlFor="lv-status-filter"
              className="text-xs text-muted-foreground"
            >
              Status
            </Label>
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as VaultStatusFilter)
              }
            >
              <SelectTrigger id="lv-status-filter" className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportJson}
            disabled={totalCount === 0}
          >
            <Download aria-hidden /> Export JSON
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={totalCount === 0}
          >
            <Download aria-hidden /> Export CSV
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => importInputRef.current?.click()}
            disabled={!hydrated}
          >
            <Upload aria-hidden /> Import JSON
          </Button>
          {confirmClear ? (
            <>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleClearAll}
              >
                <Trash2 aria-hidden /> Click again to confirm
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmClear(true)}
              disabled={totalCount === 0}
            >
              <Trash2 aria-hidden /> Clear all
            </Button>
          )}
          <span className="text-[11px] text-muted-foreground sm:ml-auto">
            Showing {visibleItems.length} of {totalCount}
          </span>
        </div>

        {importError ? (
          <p role="alert" className="text-xs text-destructive">
            {importError}
          </p>
        ) : null}

        {importReport ? (
          <div
            role="status"
            className="space-y-1 rounded-lg border bg-muted/30 px-3 py-2 text-xs"
          >
            <p className="font-medium">
              Imported {importReport.added} link
              {importReport.added === 1 ? "" : "s"}, skipped{" "}
              {importReport.skipped}.
            </p>
            {importReport.warnings.length > 0 ? (
              <ul className="max-h-32 space-y-0.5 overflow-y-auto text-muted-foreground">
                {importReport.warnings.map((warning, index) => (
                  <li key={index} className="break-words">
                    {warning}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="space-y-2" aria-label="Saved links">
        {visibleItems.length === 0 ? (
          <div className="rounded-xl border bg-card px-4 py-8 text-center">
            <Bookmark
              className="mx-auto size-6 text-muted-foreground"
              aria-hidden
            />
            {totalCount === 0 ? (
              <>
                <p className="mt-2 text-sm font-medium">No links saved yet</p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Paste a link in the form above to start your watch-later
                  list. Everything stays on this device in this browser.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-medium">
                  No links match these filters
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try a different search or reset the filters.
                </p>
                {hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </Button>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {visibleItems.map((item) => (
              <li key={item.id} className="rounded-xl border bg-card p-3 sm:p-4">
                <article className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="break-words text-sm font-semibold leading-snug">
                        {item.title || item.url}
                      </h3>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-start gap-1 break-all text-xs text-link underline-offset-4 hover:underline"
                      >
                        <ExternalLink
                          className="mt-0.5 size-3 shrink-0"
                          aria-hidden
                        />
                        <span className="break-all">{item.url}</span>
                      </a>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Badge variant="outline">
                        {PLATFORM_LABELS[item.platform]}
                      </Badge>
                      {item.watched ? (
                        <Badge variant="secondary">Watched</Badge>
                      ) : null}
                    </div>
                  </div>

                  {item.note ? (
                    <p className="line-clamp-4 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">
                      {item.note}
                    </p>
                  ) : null}

                  {item.tags.length > 0 ? (
                    <ul className="flex flex-wrap gap-1" aria-label="Tags">
                      {item.tags.map((tag) => (
                        <li
                          key={tag}
                          className="max-w-full break-words rounded-full border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground"
                        >
                          #{tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          id={`lv-watched-${item.id}`}
                          checked={item.watched}
                          onCheckedChange={() => handleToggleWatched(item.id)}
                          aria-label={`Watched status for ${item.title || item.url}`}
                        />
                        <Label
                          htmlFor={`lv-watched-${item.id}`}
                          className="text-xs"
                        >
                          {item.watched ? "Watched" : "Unwatched"}
                        </Label>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Saved {formatDate(item.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <CopyButton text={item.url} label="Copy URL" />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete ${item.title || item.url}`}
                      >
                        <Trash2 aria-hidden /> Delete
                      </Button>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
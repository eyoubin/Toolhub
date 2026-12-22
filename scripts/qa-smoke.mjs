import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://localhost:3211";
const ROOT = "Y:/ToolHub";
const SHOTS = path.join(ROOT, "gui-test-screenshots");
const FIXTURE = "C:/Users/Youbs Marketing/AppData/Local/Temp/kilo/qa-two-page.pdf";
const BROWSER_CANDIDATES = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

const results = {
  startedAt: new Date().toISOString(),
  base: BASE,
  browserPath: null,
  checks: [],
  defects: [],
  pages: {},
  screenshots: [],
  consoleSummary: [],
};

function jsonAscii(value) {
  return JSON.stringify(value, null, 2).replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

function record(id, name, pass, evidence, extra = {}) {
  const entry = { id, name, pass: !!pass, evidence, ...extra };
  results.checks.push(entry);
  console.log((entry.pass ? "PASS" : "FAIL") + " | " + id + " | " + name + " | " + evidence);
}

function defect(title, details) {
  results.defects.push({ title, details });
  console.log("DEFECT | " + title + " | " + JSON.stringify(details));
}

function attachMonitor(page, label) {
  const rec = {
    label,
    url: page.url(),
    consoleMessages: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    thirdPartyRequests: [],
    badResponses: [],
  };
  page.on("console", (msg) => {
    const entry = { type: msg.type(), text: msg.text().slice(0, 1500) };
    rec.consoleMessages.push(entry);
    if (msg.type() === "error") rec.consoleErrors.push(entry);
  });
  page.on("pageerror", (err) => {
    rec.pageErrors.push(String((err && err.stack) || err));
  });
  page.on("requestfailed", (req) => {
    const failure = req.failure();
    rec.failedRequests.push({
      url: req.url(),
      method: req.method(),
      failure: failure ? failure.errorText : "unknown",
    });
  });
  page.on("request", (req) => {
    const url = req.url();
    if (/^(data|blob|about|javascript|chrome-extension):/i.test(url)) return;
    try {
      const u = new URL(url);
      if (u.hostname === "localhost" && u.port === "3211") return;
      rec.thirdPartyRequests.push({ url, resourceType: req.resourceType() });
    } catch {
      rec.thirdPartyRequests.push({ url, resourceType: req.resourceType() });
    }
  });
  page.on("response", (resp) => {
    if (resp.status() >= 400) rec.badResponses.push({ url: resp.url(), status: resp.status() });
  });
  results.pages[label] = rec;
  return rec;
}

async function freshPage(context, label, url) {
  const page = await context.newPage();
  const rec = attachMonitor(page, label);
  const resp = await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
  rec.status = resp ? resp.status() : null;
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  rec.url = page.url();
  return page;
}

async function waitEnabled(locator, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const ok = await locator.isEnabled().catch(() => false);
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

async function selectRadix(page, triggerSelector, optionName, exact = true) {
  const trigger = page.locator(triggerSelector);
  await trigger.waitFor({ state: "visible", timeout: 6000 });
  await trigger.click();
  const option = page.getByRole("option", { name: optionName, exact });
  await option.first().waitFor({ state: "visible", timeout: 6000 });
  await option.first().click();
  await page.waitForTimeout(200);
}

async function waitForValueContains(page, selector, substr, timeout = 10000) {
  await page.waitForFunction(
    ({ selector, substr }) => {
      const el = document.querySelector(selector);
      return !!el && typeof el.value === "string" && el.value.includes(substr);
    },
    { selector, substr },
    { timeout },
  );
  return await page.locator(selector).inputValue();
}

async function shot(page, name, fullPage = true) {
  const file = path.join(SHOTS, name);
  await page.screenshot({ path: file, fullPage });
  results.screenshots.push(name);
  console.log("SCREENSHOT | " + name);
}

async function readCanvas(locator) {
  return await locator.evaluate((canvas) => {
    if (!canvas) return { ok: false, reason: "no-canvas" };
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return { ok: false, width: w, height: h, reason: "zero-size" };
    let ctx = null;
    try {
      ctx = canvas.getContext("2d");
    } catch (e) {
      return { ok: false, width: w, height: h, reason: String(e) };
    }
    if (!ctx) return { ok: false, width: w, height: h, reason: "no-2d-context" };
    let data;
    try {
      data = ctx.getImageData(0, 0, w, h).data;
    } catch (e) {
      return { ok: false, width: w, height: h, reason: "getImageData:" + String(e) };
    }
    let nonTransparent = 0;
    let nonWhite = 0;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a > 0) nonTransparent += 1;
      if (a > 0 && (r < 245 || g < 245 || b < 245)) nonWhite += 1;
      hash ^= r + (g << 8) + (b << 16) + (a << 24);
      hash = Math.imul(hash, 16777619);
    }
    const style = getComputedStyle(canvas);
    return {
      ok: true,
      width: w,
      height: h,
      nonTransparent,
      nonWhite,
      hash: (hash >>> 0).toString(16),
      visible: style.display !== "none" && style.visibility !== "hidden",
    };
  });
}

async function waitDialogCanvasPaint(page, predicate, timeout = 7000) {
  const start = Date.now();
  let last = null;
  let canvasVisible = false;
  try {
    await page.waitForFunction(
      () => {
        const d = document.querySelector('[role="dialog"]');
        if (!d) return false;
        const c = d.querySelector("canvas");
        if (!c || c.width === 0 || c.height === 0) return false;
        const style = getComputedStyle(c);
        return style.display !== "none" && style.visibility !== "hidden";
      },
      null,
      { timeout },
    );
    canvasVisible = true;
  } catch {
    canvasVisible = false;
  }
  const canvas = page.locator('[role="dialog"] canvas');
  while (Date.now() - start < timeout) {
    try {
      last = await readCanvas(canvas);
      if (last && last.ok && last.visible && predicate(last)) {
        return { ok: true, stats: last, ms: Date.now() - start, canvasVisible };
      }
    } catch (e) {
      last = { ok: false, reason: String((e && e.message) || e) };
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return { ok: false, stats: last, ms: Date.now() - start, canvasVisible };
}

async function closeDialog(page) {
  const dialog = page.locator('[role="dialog"]');
  const visible = await dialog.isVisible().catch(() => false);
  if (!visible) return true;
  await page.keyboard.press("Escape");
  try {
    await dialog.waitFor({ state: "hidden", timeout: 3000 });
    return true;
  } catch {
    const closeBtn = dialog.getByRole("button", { name: "Close" });
    await closeBtn.click({ timeout: 2000 }).catch(() => {});
    try {
      await dialog.waitFor({ state: "hidden", timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }
}

const HASH_FIXTURE = "C:/Users/Youbs Marketing/AppData/Local/Temp/kilo/qa-abc-2026-12-18.txt";
const SHA256_ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const SHA512_ABC = "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f";
const SHA1_ABC = "a9993e364706816aba3e25717850c26c9cd0d89d";

function readPlaywrightCoreVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules", "playwright-core", "package.json"), "utf8"));
    return pkg.version || null;
  } catch {
    return null;
  }
}

async function runStep(id, name, fn, meta = {}) {
  try {
    const outcome = await fn();
    const pass = !!(outcome && outcome.pass);
    const evidence = outcome && outcome.evidence !== undefined ? outcome.evidence : "";
    record(id, name, pass, evidence, outcome && outcome.extra ? outcome.extra : {});
    if (!pass) {
      defect("Check " + id + " failed: " + name, {
        id,
        name,
        expected: name,
        observed: evidence,
        ...(meta || {}),
        ...(outcome && outcome.details ? outcome.details : {}),
      });
    }
    return outcome || { pass: false };
  } catch (e) {
    const message = String((e && e.message) || e);
    record(id, name, false, "Error: " + message);
    defect("Check " + id + " threw: " + name, {
      id,
      name,
      expected: name,
      observed: "Exception: " + message,
      ...(meta || {}),
      error: String((e && e.stack) || e),
    });
    return { pass: false, error: message };
  }
}

async function readClipboardText(page) {
  try {
    return await page.evaluate(() => navigator.clipboard.readText());
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}

async function clickAndWaitDownload(page, locator, timeout = 8000) {
  await waitEnabled(locator, timeout);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout }),
    locator.click(),
  ]);
  const name = download.suggestedFilename();
  let failure = null;
  try {
    failure = await download.failure();
  } catch (e) {
    failure = String((e && e.message) || e);
  }
  return { name, failure };
}

async function tzReadRows(page) {
  return await page.evaluate(() => {
    const section = document.querySelector('section[aria-label="Converted local times"]');
    if (!section) return [];
    return Array.from(section.querySelectorAll("article")).map((article) => {
      const ps = Array.from(article.querySelectorAll("p.font-mono"));
      const zone = ps.length > 0 ? ps[0].textContent.trim() : "";
      const timeEl = ps.find((p) => /^\d{2}:\d{2}$/.test((p.textContent || "").trim()));
      return {
        zone,
        time: timeEl ? timeEl.textContent.trim() : "",
        text: article.innerText,
      };
    });
  });
}

async function tzSet(page, values) {
  await page.locator("#tz-base-date").fill(values.date);
  await page.locator("#tz-base-time").fill(values.time);
  await page.locator("#tz-base-zone").fill(values.zone);
  await page.waitForTimeout(350);
}

async function tzAddZone(page, zone) {
  const input = page.locator("#tz-add-zone");
  const button = page.getByRole("button", { name: "Add zone", exact: true });
  await input.fill(zone);
  await waitEnabled(button, 4000);
  await button.click();
  await page.waitForFunction((z) => {
    const sec = document.querySelector('section[aria-label="Compared timezones"]');
    return !!sec && Array.from(sec.querySelectorAll("li")).some((li) => (li.textContent || "").includes(z));
  }, zone, { timeout: 6000 });
}
async function check1(context) {
  console.log("\n=== CHECK 1 /tools/html-table-extractor ===");
  const page = await freshPage(context, "tools/html-table-extractor", "/tools/html-table-extractor");
  try {
    await page.locator("#hte-input").waitFor({ state: "visible", timeout: 25000 });
    const extractBtn = page.getByRole("button", { name: "Extract tables", exact: true });
    const outPre = page.locator('pre[aria-label^="Formatted "]');

    await page.locator("#hte-input").fill("<table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>98</td></tr></table>");
    await extractBtn.click();
    await outPre.waitFor({ state: "visible", timeout: 8000 });
    const csv = await outPre.innerText();
    record("1.1", "CSV default output contains Name,Score and Ada,98", csv.includes("Name,Score") && csv.includes("Ada,98"), "CSV output: " + JSON.stringify(csv));

    try {
      await selectRadix(page, "#hte-format", "Markdown");
      await page.waitForFunction(() => { const p = document.querySelector('pre[aria-label^="Formatted "]'); return !!p && p.getAttribute("aria-label").startsWith("Formatted Markdown"); }, null, { timeout: 5000 });
      const md = await outPre.innerText();
      const mdOk = /\|\s*Name\s*\|\s*Score\s*\|/.test(md) && md.includes("Ada");
      record("1.2", "Markdown output contains header row and Ada", mdOk, "Markdown output: " + JSON.stringify(md));
    } catch (e) {
      record("1.2", "Markdown output contains header row and Ada", false, "Error: " + String((e && e.message) || e));
    }

    try {
      await selectRadix(page, "#hte-format", "JSON");
      await page.waitForFunction(() => { const p = document.querySelector('pre[aria-label^="Formatted "]'); return !!p && p.getAttribute("aria-label").startsWith("Formatted JSON"); }, null, { timeout: 5000 });
      const json = await outPre.innerText();
      const jsonOk = json.includes('"Name": "Ada"');
      record("1.3", 'JSON output contains "Name": "Ada"', jsonOk, "JSON output: " + JSON.stringify(json));
    } catch (e) {
      record("1.3", 'JSON output contains "Name": "Ada"', false, "Error: " + String((e && e.message) || e));
    }

    try {
      await page.locator("#hte-header").click();
      await page.waitForFunction(() => { const p = document.querySelector('pre[aria-label^="Formatted JSON"]'); return !!p && !p.textContent.includes('"Name":'); }, null, { timeout: 5000 }).catch(() => {});
      const noHeader = await outPre.innerText();
      const nested = /\[\s*\[\s*"Name"/.test(noHeader) && !noHeader.includes('"Name":');
      record("1.4", "Header switch off shows nested arrays instead of object keys in JSON", nested, "JSON without header: " + JSON.stringify(noHeader));
      await page.locator("#hte-header").click();
    } catch (e) {
      record("1.4", "Header switch off shows nested arrays instead of object keys in JSON", false, "Error: " + String((e && e.message) || e));
      await page.locator("#hte-header").click().catch(() => {});
    }

    try {
      await page.locator("#hte-input").fill("no table here");
      await extractBtn.click();
      let noTablesVisible = false;
      try {
        await page.getByText("No <table> elements were found in the HTML.").waitFor({ state: "visible", timeout: 5000 });
        noTablesVisible = true;
      } catch {}
      const statusText = await page.locator('[role="status"]').allInnerTexts().catch(() => []);
      const formattedCount = await page.locator('pre[aria-label^="Formatted "]').count();
      record("1.5", "No-table input shows explicit no-tables panel (not empty success)", noTablesVisible && formattedCount === 0, "status texts: " + JSON.stringify(statusText) + "; formatted output nodes: " + formattedCount);
      if (!noTablesVisible) defect("No-tables input missing explicit no-tables panel", { statusText, formattedCount });
    } catch (e) {
      record("1.5", "No-table input shows explicit no-tables panel (not empty success)", false, "Error: " + String((e && e.message) || e));
    }

    try {
      const two = "<table><tr><th>Alpha</th></tr><tr><td>1</td></tr></table><table><tr><th>Beta</th></tr><tr><td>2</td></tr></table>";
      await page.locator("#hte-input").fill(two);
      await extractBtn.click();
      await page.locator("#hte-table").waitFor({ state: "visible", timeout: 6000 });
      await page.waitForFunction(() => { const p = document.querySelector('pre[aria-label^="Formatted "]'); return !!p && p.textContent.includes('"Alpha"'); }, null, { timeout: 6000 });
      const before = await outPre.innerText();
      const selectorEnabled = await page.locator("#hte-table").isEnabled();
      await selectRadix(page, "#hte-table", /Table 2 of 2/, false);
      await page.waitForFunction(() => { const p = document.querySelector('pre[aria-label^="Formatted "]'); return !!p && p.textContent.includes('"Beta"'); }, null, { timeout: 6000 });
      const after = await outPre.innerText();
      const triggerText = await page.locator("#hte-table").innerText();
      const changed = before !== after && after.includes('"Beta": "2"') && !after.includes('"Alpha"');
      record("1.6", "Two tables show enabled table selector and switching changes output", selectorEnabled && changed, "before=" + JSON.stringify(before) + " after=" + JSON.stringify(after) + " trigger=" + JSON.stringify(triggerText));
      if (!(selectorEnabled && changed)) defect("Table selector switch did not change output as expected", { selectorEnabled, before, after, triggerText });
    } catch (e) {
      record("1.6", "Two tables show enabled table selector and switching changes output", false, "Error: " + String((e && e.message) || e));
    }

    try {
      const dlResults = [];
      for (const pair of [["CSV", "csv"], ["Markdown", "md"], ["JSON", "json"]]) {
        const fmtLabel = pair[0];
        const ext = pair[1];
        try {
          await selectRadix(page, "#hte-format", fmtLabel);
          const btn = page.locator('button[aria-label="Download ' + ext + '"]');
          await waitEnabled(btn);
          const [download] = await Promise.all([
            page.waitForEvent("download", { timeout: 6000 }),
            btn.click(),
          ]);
          const name = download.suggestedFilename();
          let failure = null;
          try { failure = await download.failure(); } catch (e) { failure = String((e && e.message) || e); }
          dlResults.push({ format: fmtLabel, ext, name, failure });
        } catch (e) {
          dlResults.push({ format: fmtLabel, ext, name: null, error: String((e && e.message) || e) });
        }
      }
      const dlOk = dlResults.length === 3 && dlResults.every((r) => r.name && r.name.endsWith("." + r.ext));
      record("1.7", "Download fires download events with .csv/.md/.json names", dlOk, JSON.stringify(dlResults));
      if (!dlOk) defect("Download in html-table-extractor did not fire for every format", { dlResults });
    } catch (e) {
      record("1.7", "Download fires download events with .csv/.md/.json names", false, "Error: " + String((e && e.message) || e));
    }
  } catch (e) {
    record("1.fatal", "html-table-extractor check setup", false, String((e && e.stack) || e));
    defect("html-table-extractor check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check2(context) {
  console.log("\n=== CHECK 2 /collections/files-documents ===");
  const page = await freshPage(context, "collections/files-documents", "/collections/files-documents");
  try {
    await page.locator("h1").waitFor({ state: "visible", timeout: 25000 });
    const h1 = (await page.locator("h1").first().innerText()).trim();
    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="/tools/"]')).map((a) => a.getAttribute("href")));
    const expected = ["/tools/spreadsheet-converter", "/tools/pdf-to-markdown", "/tools/pdf-page-toolkit", "/tools/html-table-extractor"];
    const missing = expected.filter((e) => !hrefs.includes(e));
    const bodyText = await page.locator("body").innerText();
    const placeholder = bodyText.match(/\b(lorem ipsum|coming soon|placeholder|tbd|to be determined|under construction|todo)\b/i);
    const pass = h1 === "Files & Documents" && missing.length === 0 && !placeholder;
    record("2.1", "Collection heading, four tool links, and no placeholder content", pass, "h1=" + JSON.stringify(h1) + "; tool hrefs=" + JSON.stringify(hrefs) + "; missing=" + JSON.stringify(missing) + "; placeholder=" + (placeholder ? JSON.stringify(placeholder[0]) : "none"));
    if (!pass) defect("Collection page content mismatch", { h1, hrefs, missing, placeholder: placeholder ? placeholder[0] : null });
  } catch (e) {
    record("2.1", "Collection heading, four tool links, and no placeholder content", false, "Error: " + String((e && e.stack) || e));
    defect("Collection page check failed", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check3(context) {
  console.log("\n=== CHECK 3 /tools/yaml-json ===");
  const page = await freshPage(context, "tools/yaml-json", "/tools/yaml-json");
  try {
    await page.locator("#yj-input").waitFor({ state: "visible", timeout: 25000 });
    const convertBtn = page.getByRole("button", { name: "Convert", exact: true });

    try {
      await page.locator("#yj-input").fill("a: 1\n---\nb: 2");
      await convertBtn.click();
      await page.locator("#yj-document").waitFor({ state: "visible", timeout: 8000 });
      const pickerStatus = await page.locator('[role="status"]').first().innerText().catch(() => "");
      await page.locator("#yj-document").click();
      const options = await page.getByRole("option").allInnerTexts();
      await page.getByRole("option", { name: /Document 2 of 2/ }).click();
      const output = await waitForValueContains(page, "#yj-output", '"b": 2', 10000);
      const triggerText = await page.locator("#yj-document").innerText();
      const hasDoc1Of2 = options.some((o) => o.includes("Document 1 of 2"));
      const pass = hasDoc1Of2 && output.includes('"b": 2') && triggerText.includes("Document 2 of 2");
      record("3.1", "Two-document YAML shows document selector (Document 1 of 2) and document 2 outputs b: 2", pass, "options=" + JSON.stringify(options) + "; trigger=" + JSON.stringify(triggerText) + "; status=" + JSON.stringify(pickerStatus) + "; output=" + JSON.stringify(output));
      if (!pass) defect("Two-document YAML selector behavior mismatch", { options, triggerText, pickerStatus, output });
    } catch (e) {
      record("3.1", "Two-document YAML shows document selector (Document 1 of 2) and document 2 outputs b: 2", false, "Error: " + String((e && e.message) || e));
    }

    try {
      await page.locator("#yj-input").fill("label: yes");
      await convertBtn.click();
      const output = await waitForValueContains(page, "#yj-output", '"label": "yes"', 10000);
      record("3.2", 'YAML yes stays string and outputs "label": "yes"', output.includes('"label": "yes"'), "output=" + JSON.stringify(output));
      if (!output.includes('"label": "yes"')) defect("YAML 1.2 core schema yes boolean coercion", { output });
    } catch (e) {
      record("3.2", 'YAML yes stays string and outputs "label": "yes"', false, "Error: " + String((e && e.message) || e));
    }

    try {
      await page.getByRole("tab", { name: "JSON -> YAML", exact: true }).click();
      await page.waitForFunction(() => { const t = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent.includes("JSON -> YAML")); return !!t && t.getAttribute("aria-selected") === "true"; }, null, { timeout: 5000 });
      await page.locator("#yj-input").fill('{"huge": 1e400}');
      await convertBtn.click();
      const output = await waitForValueContains(page, "#yj-output", ".inf", 10000);
      const warn = page.locator('[role="status"]').filter({ hasText: "Warnings" });
      let warnVisible = false;
      let warnText = "";
      try {
        await warn.first().waitFor({ state: "visible", timeout: 6000 });
        warnVisible = true;
        warnText = await warn.first().innerText();
      } catch {}
      const pass = output.includes(".inf") && warnVisible && /non-finite|Infinity|inf/i.test(warnText);
      record("3.3", "JSON 1e400 to YAML outputs .inf and shows visible warning", pass, "output=" + JSON.stringify(output) + "; warningVisible=" + warnVisible + "; warningText=" + JSON.stringify(warnText));
      if (!pass) defect("Non-finite JSON number warning missing or .inf absent", { output, warnVisible, warnText });
    } catch (e) {
      record("3.3", "JSON 1e400 to YAML outputs .inf and shows visible warning", false, "Error: " + String((e && e.message) || e));
    }

    try {
      await page.locator("#yj-input").fill("{");
      await convertBtn.click();
      const alert = page.locator('[role="alert"]');
      await alert.first().waitFor({ state: "visible", timeout: 8000 });
      const alertText = await alert.first().innerText();
      const box = await alert.first().boundingBox();
      const positioned = !!box && box.width > 0 && box.height > 0;
      const hasLineColumn = /Line\s+1,\s+column\s+\d+/.test(alertText);
      const pass = hasLineColumn && positioned;
      record("3.4", "Invalid JSON shows positioned error panel with line/column", pass, "alertText=" + JSON.stringify(alertText) + "; box=" + JSON.stringify(box));
      if (!pass) defect("Invalid JSON error panel missing position info or not visible", { alertText, box });
    } catch (e) {
      record("3.4", "Invalid JSON shows positioned error panel with line/column", false, "Error: " + String((e && e.message) || e));
    }
  } catch (e) {
    record("3.fatal", "yaml-json check setup", false, String((e && e.stack) || e));
    defect("yaml-json check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check4(context) {
  console.log("\n=== CHECK 4 /tools/bounce-dsn-parser ===");
  const page = await freshPage(context, "tools/bounce-dsn-parser", "/tools/bounce-dsn-parser");
  try {
    const ta = page.locator('textarea[aria-label="Bounce or delivery status notification message"]');
    await ta.waitFor({ state: "visible", timeout: 25000 });
    const parseBtn = page.getByRole("button", { name: "Parse bounce", exact: true });
    const report = page.locator('section[aria-label="Report - parsed bounce"]');
    const raw = [
      "From: Mail Delivery Subsystem <MAILER-DAEMON@mx.example.net>",
      "To: sender@example.com",
      "Subject: Delivery Status Notification (Failure)",
      "Date: Thu, 17 Dec 2026 12:00:00 +0000",
      "MIME-Version: 1.0",
      'Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_123"',
      "",
      "--bnd_123",
      "Content-Type: text/plain; charset=us-ascii",
      "",
      "Your message could not be delivered to one or more recipients.",
      "",
      "--bnd_123",
      "Content-Type: message/delivery-status",
      "",
      "Reporting-MTA: dns; mx.example.net",
      "Arrival-Date: Thu, 17 Dec 2026 11:59:00 +0000",
      "",
      "Final-Recipient: rfc822; a@example.com",
      "Action: failed",
      "Status: 5.1.1",
      "Remote-MTA: dns; mx.example.org",
      "Last-Attempt-Date: Thu, 17 Dec 2026 12:00:00 +0000",
      "Diagnostic-Code: smtp;",
      " 550 5.1.1 <a@example.com>: Recipient address rejected",
      "",
      "--bnd_123--",
      "",
    ].join("\r\n");

    try {
      await ta.fill(raw);
      await parseBtn.click();
      await report.getByText("Overall outcome: Failed").waitFor({ state: "visible", timeout: 10000 });
      const reportText = await report.innerText();
      const cardText = await report.locator("article").first().innerText().catch(() => "");
      const checks = {
        email: reportText.includes("a@example.com"),
        status: reportText.includes("5.1.1"),
        category: reportText.includes("Bad destination mailbox address"),
        actionFailed: /\bfailed\b/.test(cardText),
        outcomeFailed: reportText.includes("Overall outcome: Failed"),
      };
      const pass = Object.values(checks).every(Boolean);
      record("4.1", "SINGLE_FAILURE_RAW renders a@example.com, 5.1.1, category, action failed, outcome failed", pass, "checks=" + JSON.stringify(checks) + "; card=" + JSON.stringify(cardText.slice(0, 600)) + "; outcomeLine=" + JSON.stringify((reportText.match(/Overall outcome:[^\n]*/) || [""])[0]));
      if (!pass) defect("Bounce DSN parsed report missing expected values", { checks, reportText: reportText.slice(0, 2000) });
    } catch (e) {
      record("4.1", "SINGLE_FAILURE_RAW renders a@example.com, 5.1.1, category, action failed, outcome failed", false, "Error: " + String((e && e.message) || e));
    }

    try {
      const copyBtn = page.getByRole("button", { name: "Copy report JSON", exact: true });
      await waitEnabled(copyBtn);
      const errorsBefore = results.pages["tools/bounce-dsn-parser"].pageErrors.length;
      await copyBtn.click();
      await page.waitForTimeout(500);
      let clip = null;
      let clipErr = null;
      try {
        clip = await page.evaluate(() => navigator.clipboard.readText());
      } catch (e) {
        clipErr = String((e && e.message) || e);
      }
      let parsed = null;
      try { parsed = clip ? JSON.parse(clip) : null; } catch {}
      const toast = await page.locator("[data-sonner-toast]").first().innerText().catch(() => "");
      const errorsAfter = results.pages["tools/bounce-dsn-parser"].pageErrors.length;
      const clipOk = !!parsed && parsed.reportingMta === "dns; mx.example.net";
      const pass = (clipOk || /Copied/i.test(toast)) && errorsAfter === errorsBefore;
      record("4.2", "Copy report JSON writes clipboard or at least does not throw", pass, "clipboardReadOk=" + clipOk + "; clipLength=" + (clip ? clip.length : 0) + "; clipErr=" + JSON.stringify(clipErr) + "; toast=" + JSON.stringify(toast) + "; pageErrorsDelta=" + (errorsAfter - errorsBefore));
      if (!pass) defect("Copy report JSON failed", { clipOk, clipErr, toast, clipLength: clip ? clip.length : 0 });
    } catch (e) {
      record("4.2", "Copy report JSON writes clipboard or at least does not throw", false, "Error: " + String((e && e.message) || e));
    }

    try {
      await ta.fill("hello world");
      await parseBtn.click();
      const status = report.locator('[role="status"]');
      await status.first().waitFor({ state: "visible", timeout: 8000 });
      const text = await status.first().innerText();
      const reportTextAll = await report.innerText();
      const hasInconclusive = /Inconclusive/i.test(text);
      const hasNotCleanNegation = /not a clean result/i.test(text);
      const hasNoVerdict = /no verdict was produced/i.test(text);
      const stripped = text.replace(/not an error and not a clean result/gi, "").replace(/not a clean result/gi, "");
      const cleanClaim = /\b(clean|no problem|all clear|looks clean)\b/i.test(stripped);
      const pass = hasInconclusive && hasNoVerdict && !cleanClaim && !/Overall outcome:/.test(reportTextAll) && hasNotCleanNegation;
      record("4.3", "Plain text hello world yields inconclusive panel and no clean/no-problem verdict", pass, "panelText=" + JSON.stringify(text) + "; cleanClaimOutsideNegation=" + cleanClaim + "; outcomeBadgePresent=" + /Overall outcome:/.test(reportTextAll));
      if (!pass) defect("Inconclusive handling mismatch for hello world", { text, reportTextAll });
    } catch (e) {
      record("4.3", "Plain text hello world yields inconclusive panel and no clean/no-problem verdict", false, "Error: " + String((e && e.message) || e));
    }
  } catch (e) {
    record("4.fatal", "bounce-dsn-parser check setup", false, String((e && e.stack) || e));
    defect("bounce-dsn-parser check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check5(context) {
  console.log("\n=== CHECK 5 /tools/pdf-page-toolkit ===");
  const page = await freshPage(context, "tools/pdf-page-toolkit", "/tools/pdf-page-toolkit");
  try {
    await page.getByRole("button", { name: "Open PDF files", exact: true }).waitFor({ state: "visible", timeout: 25000 });
    await page.locator('input[type="file"]').setInputFiles(FIXTURE);
    const fileSection = page.locator('section[aria-label="qa-two-page.pdf"]');
    await fileSection.waitFor({ state: "visible", timeout: 25000 });
    const rows = fileSection.locator("ol > li");
    await page.waitForFunction(() => {
      const sec = document.querySelector('section[aria-label="qa-two-page.pdf"]');
      return !!sec && sec.querySelectorAll("ol > li").length === 2;
    }, null, { timeout: 15000 });

    const thumb1 = page.locator('button[aria-label="Open preview of page 1 from qa-two-page.pdf"]');
    const thumb2 = page.locator('button[aria-label="Open preview of page 2 from qa-two-page.pdf"]');
    await thumb1.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const c = document.querySelector('button[aria-label="Open preview of page 1 from qa-two-page.pdf"] canvas');
      return !!c && c.width > 0 && getComputedStyle(c).display !== "none";
    }, null, { timeout: 25000 });
    await thumb2.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const c = document.querySelector('button[aria-label="Open preview of page 2 from qa-two-page.pdf"] canvas');
      return !!c && c.width > 0 && getComputedStyle(c).display !== "none";
    }, null, { timeout: 25000 });
    await thumb1.scrollIntoViewIfNeeded();
    const thumbStats1 = await readCanvas(thumb1.locator("canvas"));
    const thumbStats2 = await readCanvas(thumb2.locator("canvas"));
    record("5.1", "Uploaded 2-page PDF shows two rendered thumbnails", thumbStats1.ok && thumbStats1.nonWhite > 0 && thumbStats2.ok && thumbStats2.nonWhite > 0, "thumb1=" + JSON.stringify(thumbStats1) + "; thumb2=" + JSON.stringify(thumbStats2));

    const dialog = page.locator('[role="dialog"]');
    let page1Hash = null;

    try {
      await page.evaluate(() => {
        window.__qaLastClickTag = null;
        document.addEventListener("click", (e) => {
          window.__qaLastClickTag = e.target && e.target.tagName ? e.target.tagName : null;
        }, { capture: true, once: true });
      });
      const t0 = Date.now();
      await thumb1.locator("canvas").click();
      const clickedTag = await page.evaluate(() => window.__qaLastClickTag);
      await dialog.waitFor({ state: "visible", timeout: 6000 });
      const loading = dialog.getByText("Rendering page preview...");
      const loadingSeenAtOpen = await loading.isVisible().catch(() => false);
      let loadingHidden = false;
      let loadingHideMs = null;
      try {
        await loading.waitFor({ state: "hidden", timeout: 5000 });
        loadingHidden = true;
        loadingHideMs = Date.now() - t0;
      } catch {
        loadingHidden = false;
        loadingHideMs = Date.now() - t0;
      }
      const paint1 = await waitDialogCanvasPaint(page, (s) => s.nonWhite > 0, 6000);
      const title1 = await dialog.locator('[data-slot="dialog-title"]').innerText().catch(() => "");
      const desc1 = await dialog.locator('[data-slot="dialog-description"]').innerText().catch(() => "");
      const counter1 = await dialog.locator('[aria-live="polite"]').innerText().catch(() => "");
      if (paint1.ok) page1Hash = paint1.stats.hash;
      await shot(page, "qa-pdf-page-toolkit-reader-desktop.png", false);
      const pass = clickedTag === "CANVAS" && loadingHidden && title1.includes("qa-two-page.pdf - Page 1") && desc1.includes("Output page 1 of 2") && paint1.ok;
      record("5.2", "Thumbnail image click opens reader; loading text disappears within 5s; canvas paints", pass, "clickedTag=" + clickedTag + "; loadingSeenAtOpen=" + loadingSeenAtOpen + "; loadingHidden=" + loadingHidden + "; loadingHideMs=" + loadingHideMs + "; title=" + JSON.stringify(title1) + "; desc=" + JSON.stringify(desc1) + "; counter=" + JSON.stringify(counter1) + "; canvas=" + JSON.stringify(paint1.stats));
      if (!pass) defect("PDF reader first-open thumbnail click race or paint failure", { clickedTag, loadingSeenAtOpen, loadingHidden, loadingHideMs, title1, desc1, counter1, paint1 });
    } catch (e) {
      record("5.2", "Thumbnail image click opens reader; loading text disappears within 5s; canvas paints", false, "Error: " + String((e && e.message) || e));
      defect("PDF reader first-open check threw", { error: String((e && e.stack) || e) });
    }

    try {
      const activeBefore = await page.evaluate(() => {
        const a = document.activeElement;
        return a ? { tag: a.tagName, aria: a.getAttribute("aria-label"), text: (a.textContent || "").trim().slice(0, 50) } : null;
      });
      await page.keyboard.press("ArrowRight");
      let advanced = true;
      try {
        await page.waitForFunction(() => {
          const d = document.querySelector('[role="dialog"]');
          return !!d && d.textContent.includes("qa-two-page.pdf - Page 2") && d.textContent.includes("Output page 2 of 2");
        }, null, { timeout: 6000 });
      } catch { advanced = false; }
      const loading2 = dialog.getByText("Rendering page preview...");
      let loadingHidden2 = false;
      try { await loading2.waitFor({ state: "hidden", timeout: 5000 }); loadingHidden2 = true; } catch {}
      const paint2 = await waitDialogCanvasPaint(page, (s) => s.nonWhite > 0 && s.hash !== page1Hash, 6000);
      const title2 = await dialog.locator('[data-slot="dialog-title"]').innerText().catch(() => "");
      const desc2 = await dialog.locator('[data-slot="dialog-description"]').innerText().catch(() => "");
      const counter2 = await dialog.locator('[aria-live="polite"]').innerText().catch(() => "");
      const pass = advanced && loadingHidden2 && title2.includes("Page 2") && desc2.includes("Output page 2 of 2") && paint2.ok && paint2.stats.hash !== page1Hash;
      record("5.3", "ArrowRight advances dialog to page 2 and page 2 canvas paints different data", pass, "activeBefore=" + JSON.stringify(activeBefore) + "; title=" + JSON.stringify(title2) + "; desc=" + JSON.stringify(desc2) + "; counter=" + JSON.stringify(counter2) + "; page1Hash=" + page1Hash + "; page2Paint=" + JSON.stringify(paint2.stats) + "; paintMs=" + paint2.ms);
      if (!pass) defect("ArrowRight page navigation in reader dialog failed", { activeBefore, advanced, loadingHidden2, title2, desc2, counter2, page1Hash, paint2 });
    } catch (e) {
      record("5.3", "ArrowRight advances dialog to page 2 and page 2 canvas paints different data", false, "Error: " + String((e && e.message) || e));
    }

    try {
      await page.keyboard.press("ArrowLeft");
      let back = true;
      try {
        await page.waitForFunction(() => {
          const d = document.querySelector('[role="dialog"]');
          return !!d && d.textContent.includes("qa-two-page.pdf - Page 1") && d.textContent.includes("Output page 1 of 2");
        }, null, { timeout: 6000 });
      } catch { back = false; }
      const loading1 = dialog.getByText("Rendering page preview...");
      let loadingHidden1 = false;
      try { await loading1.waitFor({ state: "hidden", timeout: 5000 }); loadingHidden1 = true; } catch {}
      const paintBack = await waitDialogCanvasPaint(page, (s) => s.nonWhite > 0 && s.hash === page1Hash, 6000);
      const titleBack = await dialog.locator('[data-slot="dialog-title"]').innerText().catch(() => "");
      const counterBack = await dialog.locator('[aria-live="polite"]').innerText().catch(() => "");
      const pass = back && loadingHidden1 && titleBack.includes("Page 1") && paintBack.ok;
      record("5.4", "ArrowLeft returns dialog to page 1 and page 1 canvas paints", pass, "title=" + JSON.stringify(titleBack) + "; counter=" + JSON.stringify(counterBack) + "; loadingHidden=" + loadingHidden1 + "; canvas=" + JSON.stringify(paintBack.stats) + "; matchesPage1Hash=" + (paintBack.ok && paintBack.stats.hash === page1Hash));
      if (!pass) defect("ArrowLeft page navigation in reader dialog failed", { back, loadingHidden1, titleBack, counterBack, paintBack, page1Hash });
    } catch (e) {
      record("5.4", "ArrowLeft returns dialog to page 1 and page 1 canvas paints", false, "Error: " + String((e && e.message) || e));
    }

    let closed = false;
    try {
      closed = await closeDialog(page);
      const stillVisible = await dialog.isVisible().catch(() => false);
      record("5.5", "Escape closes reader dialog", closed && !stillVisible, "closeResult=" + closed + "; dialogStillVisible=" + stillVisible);
    } catch (e) {
      record("5.5", "Escape closes reader dialog", false, "Error: " + String((e && e.message) || e));
    }

    try {
      const rotateBtn = page.getByRole("button", { name: "Rotate page 1 in qa-two-page.pdf 90 degrees clockwise", exact: true });
      await rotateBtn.scrollIntoViewIfNeeded();
      await rotateBtn.click();
      await fileSection.getByText("90 deg", { exact: true }).first().waitFor({ state: "visible", timeout: 5000 });
      const previewBtn = page.getByRole("button", { name: "Preview page 1 from qa-two-page.pdf", exact: true });
      await previewBtn.scrollIntoViewIfNeeded();
      await previewBtn.click();
      await dialog.waitFor({ state: "visible", timeout: 6000 });
      const loadingR = dialog.getByText("Rendering page preview...");
      let loadingHiddenR = false;
      try { await loadingR.waitFor({ state: "hidden", timeout: 5000 }); loadingHiddenR = true; } catch {}
      const paintR = await waitDialogCanvasPaint(page, (s) => s.nonWhite > 0, 6000);
      const titleR = await dialog.locator('[data-slot="dialog-title"]').innerText().catch(() => "");
      const badgeText = await fileSection.getByText("90 deg", { exact: true }).first().innerText().catch(() => "");
      const pass = loadingHiddenR && paintR.ok && titleR.includes("qa-two-page.pdf - Page 1");
      record("5.6", "Rotate page 1 then reopen preview: badge 90 deg and canvas still paints", pass, "badge=" + JSON.stringify(badgeText) + "; title=" + JSON.stringify(titleR) + "; loadingHidden=" + loadingHiddenR + "; canvas=" + JSON.stringify(paintR.stats));
      if (!pass) defect("Rotated page preview did not paint", { badgeText, titleR, loadingHiddenR, paintR });
      await closeDialog(page);
    } catch (e) {
      record("5.6", "Rotate page 1 then reopen preview: badge 90 deg and canvas still paints", false, "Error: " + String((e && e.message) || e));
      await closeDialog(page).catch(() => {});
    }

    try {
      const beforeText = await page.locator("body").innerText();
      const mBefore = beforeText.match(/(\d+) \/ (\d+) pages/);
      const delBtn = page.getByRole("button", { name: "Delete page 2 from qa-two-page.pdf", exact: true });
      await delBtn.scrollIntoViewIfNeeded();
      await delBtn.click();
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-label="qa-two-page.pdf"]');
        return !!sec && sec.querySelectorAll("ol > li").length === 1 && /1 of 2 pages kept/.test(sec.textContent || "");
      }, null, { timeout: 6000 });
      const afterText = await page.locator("body").innerText();
      const mAfter = afterText.match(/(\d+) \/ (\d+) pages/);
      const rowsAfter = await rows.count();
      const pass = !!mAfter && mAfter[1] === "1" && rowsAfter === 1 && (!mBefore || mBefore[1] === "2");
      record("5.7", "Delete page 2 updates page count and row count", pass, "beforeBadge=" + JSON.stringify(mBefore ? mBefore[0] : null) + "; afterBadge=" + JSON.stringify(mAfter ? mAfter[0] : null) + "; rowsAfter=" + rowsAfter);
      if (!pass) defect("Delete page did not update counts", { before: mBefore ? mBefore[0] : null, after: mAfter ? mAfter[0] : null, rowsAfter });
    } catch (e) {
      record("5.7", "Delete page 2 updates page count and row count", false, "Error: " + String((e && e.message) || e));
    }

    try {
      const buildBtn = page.getByRole("button", { name: "Build PDF", exact: true });
      await waitEnabled(buildBtn, 8000);
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 15000 }),
        buildBtn.click(),
      ]);
      const name = download.suggestedFilename();
      let failure = null;
      try { failure = await download.failure(); } catch (e) { failure = String((e && e.message) || e); }
      const pass = !!name && name.endsWith(".pdf");
      record("5.8", "Build PDF fires a download event with a .pdf name", pass, "suggestedFilename=" + JSON.stringify(name) + "; failure=" + JSON.stringify(failure));
      if (!pass) defect("Build PDF download event missing or wrong filename", { name, failure });
    } catch (e) {
      record("5.8", "Build PDF fires a download event with a .pdf name", false, "Error: " + String((e && e.message) || e));
      defect("Build PDF download failed", { error: String((e && e.stack) || e) });
    }

    try {
      const thumb1b = page.locator('button[aria-label="Open preview of page 1 from qa-two-page.pdf"]');
      await thumb1b.scrollIntoViewIfNeeded();
      await thumb1b.focus();
      const focusedLabel = await page.evaluate(() => (document.activeElement ? document.activeElement.getAttribute("aria-label") : null));
      await page.keyboard.press("Enter");
      let opened = false;
      try { await dialog.waitFor({ state: "visible", timeout: 5000 }); opened = true; } catch {}
      let enterTitle = "";
      let paintEnter = null;
      if (opened) {
        const loadingE = dialog.getByText("Rendering page preview...");
        try { await loadingE.waitFor({ state: "hidden", timeout: 5000 }); } catch {}
        paintEnter = await waitDialogCanvasPaint(page, (s) => s.nonWhite > 0, 6000);
        enterTitle = await dialog.locator('[data-slot="dialog-title"]').innerText().catch(() => "");
        await closeDialog(page);
      }
      const pass = focusedLabel === "Open preview of page 1 from qa-two-page.pdf" && opened && enterTitle.includes("Page 1");
      record("5.9", "Keyboard activation: focus thumbnail button and press Enter opens dialog", pass, "focusedLabel=" + JSON.stringify(focusedLabel) + "; opened=" + opened + "; title=" + JSON.stringify(enterTitle) + "; canvas=" + JSON.stringify(paintEnter ? paintEnter.stats : null));
      if (!pass) defect("Keyboard Enter activation on thumbnail failed", { focusedLabel, opened, enterTitle, paintEnter });
    } catch (e) {
      record("5.9", "Keyboard activation: focus thumbnail button and press Enter opens dialog", false, "Error: " + String((e && e.message) || e));
    }
  } catch (e) {
    record("5.fatal", "pdf-page-toolkit check setup", false, String((e && e.stack) || e));
    defect("pdf-page-toolkit check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check6(context) {
  console.log("\n=== CHECK 6 /tools/pdf-to-markdown ===");
  const page = await freshPage(context, "tools/pdf-to-markdown", "/tools/pdf-to-markdown");
  try {
    await page.locator('button[aria-label="Open a PDF file from this device"]').waitFor({ state: "visible", timeout: 25000 });
    await page.locator('input[type="file"]').setInputFiles(FIXTURE);
    let outcome = "timeout";
    try {
      await page.waitForFunction(() => {
        const pre = document.querySelector('pre[aria-label="Extracted Markdown text"]');
        const alert = document.querySelector('[role="alert"]');
        return !!pre || !!alert;
      }, null, { timeout: 30000 });
      outcome = (await page.locator('pre[aria-label="Extracted Markdown text"]').count()) > 0 ? "success" : "failure";
    } catch {}
    let markdown = "";
    let alertText = "";
    if (outcome === "success") {
      markdown = await page.locator('pre[aria-label="Extracted Markdown text"]').innerText();
    } else {
      alertText = await page.locator('[role="alert"]').first().innerText().catch(() => "");
    }
    const pass = outcome === "success" && markdown.includes("Hello QA") && markdown.includes("Second page");
    record("6.1", "PDF extraction output contains Hello QA and Second page", pass, "outcome=" + outcome + "; markdown=" + JSON.stringify(markdown.slice(0, 800)) + (alertText ? "; alert=" + JSON.stringify(alertText.slice(0, 500)) : ""));
    if (!pass) defect("PDF to Markdown extraction failed or missed expected text", { outcome, markdown: markdown.slice(0, 1000), alertText });
  } catch (e) {
    record("6.1", "PDF extraction output contains Hello QA and Second page", false, "Error: " + String((e && e.stack) || e));
    defect("pdf-to-markdown check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check10(context) {
  console.log("\n=== CHECK 10 /tools/json-diff ===");
  const page = await freshPage(context, "tools/json-diff", "/tools/json-diff");
  try {
    const left = page.locator("#json-diff-left");
    const right = page.locator("#json-diff-right");
    await left.waitFor({ state: "visible", timeout: 25000 });
    const compareBtn = page.getByRole("button", { name: "Compare", exact: true });
    const swapBtn = page.getByRole("button", { name: "Swap", exact: true });
    const original = '{"a":1,"b":[1,2]}';
    const modified = '{"b":[1,3],"c":true}';
    const selectors = "#json-diff-left, #json-diff-right, button Compare, button Swap, ul.divide-y > li";

    await runStep("10.1", "Compare different JSON shows removed a, changed b[1] 2->3, added c and summary badges", async () => {
      await left.fill(original);
      await right.fill(modified);
      await compareBtn.click();
      await page.getByText("Summary", { exact: true }).waitFor({ state: "visible", timeout: 8000 });
      await page.waitForFunction(() => document.querySelectorAll("ul.divide-y > li").length >= 3, null, { timeout: 8000 });
      const summaryText = await page.getByText("Summary", { exact: true }).locator("..").innerText();
      const rows = await page.locator("ul.divide-y > li").allInnerTexts();
      const removedA = rows.some((t) => t.includes("$.a") && t.includes("Removed") && /before/i.test(t) && /\b1\b/.test(t));
      const changedB = rows.some((t) => t.includes("$.b[1]") && t.includes("Changed") && /before/i.test(t) && /after/i.test(t) && t.includes("2") && t.includes("3"));
      const addedC = rows.some((t) => t.includes("$.c") && t.includes("Added") && /after/i.test(t) && t.includes("true"));
      const badges = {
        added: /Added:\s*1/.test(summaryText),
        removed: /Removed:\s*1/.test(summaryText),
        changed: /Changed:\s*1/.test(summaryText),
        typeChanged: /Type changed:\s*0/.test(summaryText),
      };
      const pass = removedA && changedB && addedC && Object.values(badges).every(Boolean);
      return {
        pass,
        evidence: JSON.stringify({ removedA, changedB, addedC, badges, summaryText, rows }),
        details: { selectors, observed: { rows, summaryText }, expected: "rows for $.a removed, $.b[1] changed 2->3, $.c added; summary badges Added: 1 Removed: 1 Changed: 1 Type changed: 0" },
      };
    });

    await runStep("10.2", "Compare identical JSON shows Identical badge and no change rows", async () => {
      await left.fill(original);
      await right.fill(original);
      await compareBtn.click();
      await page.getByText("Identical", { exact: true }).waitFor({ state: "visible", timeout: 8000 });
      const summaryText = await page.getByText("Summary", { exact: true }).locator("..").innerText();
      const rowsCount = await page.locator("ul.divide-y > li").count();
      const identicalTextVisible = await page.getByText("Both documents are structurally identical. There are no changes to list.").isVisible().catch(() => false);
      const pass = /Identical/.test(summaryText) && identicalTextVisible && rowsCount === 0;
      return {
        pass,
        evidence: JSON.stringify({ summaryText, rowsCount, identicalTextVisible }),
        details: { selectors: "#json-diff-left, #json-diff-right, button Compare", observed: { summaryText, rowsCount, identicalTextVisible }, expected: "Identical badge and zero change rows" },
      };
    });

    await runStep("10.3", "Invalid JSON on either side shows parse-error alert naming side and Line/column", async () => {
      await left.fill('{"a":1}');
      await right.fill('{"b":');
      await compareBtn.click();
      const alert = page.locator('[role="alert"]').first();
      await alert.waitFor({ state: "visible", timeout: 8000 });
      const rightText = await alert.innerText();
      const rightOk = /Modified has invalid JSON/.test(rightText) && /Line\s+1,\s*column\s+\d+/.test(rightText);
      await left.fill('{"a":');
      await right.fill('{"a":1}');
      await compareBtn.click();
      await page.waitForFunction(() => {
        const a = document.querySelector('[role="alert"]');
        return !!a && /Original has invalid JSON/.test(a.textContent || "");
      }, null, { timeout: 8000 });
      const leftText = await alert.innerText();
      const leftOk = /Original has invalid JSON/.test(leftText) && /Line\s+1,\s*column\s+\d+/.test(leftText);
      const pass = rightOk && leftOk;
      return {
        pass,
        evidence: JSON.stringify({ rightText, rightOk, leftText, leftOk }),
        details: { selectors: '[role="alert"]', observed: { rightText, leftText }, expected: "Modified has invalid JSON ... Line 1, column N; Original has invalid JSON ... Line 1, column N" },
      };
    });

    await runStep("10.4", "Swap exchanges documents and recomputes changes", async () => {
      await left.fill(original);
      await right.fill(modified);
      await compareBtn.click();
      await page.waitForFunction(() => document.querySelectorAll("ul.divide-y > li").length >= 3, null, { timeout: 8000 });
      await swapBtn.click();
      await page.waitForFunction(({ original, modified }) => {
        const l = document.querySelector("#json-diff-left");
        const r = document.querySelector("#json-diff-right");
        const lis = Array.from(document.querySelectorAll("ul.divide-y > li"));
        if (!l || !r || l.value !== modified || r.value !== original) return false;
        const addedA = lis.some((li) => (li.textContent || "").includes("$.a") && (li.textContent || "").includes("Added"));
        const removedC = lis.some((li) => (li.textContent || "").includes("$.c") && (li.textContent || "").includes("Removed"));
        return addedA && removedC;
      }, { original, modified }, { timeout: 8000 });
      const leftVal = await left.inputValue();
      const rightVal = await right.inputValue();
      const rows = await page.locator("ul.divide-y > li").allInnerTexts();
      const summaryText = await page.getByText("Summary", { exact: true }).locator("..").innerText();
      const swapped = leftVal === modified && rightVal === original;
      const rowsSwapped = rows.some((t) => t.includes("$.a") && t.includes("Added")) && rows.some((t) => t.includes("$.c") && t.includes("Removed")) && rows.some((t) => t.includes("$.b[1]") && t.includes("Changed"));
      const badgesOk = /Added:\s*1/.test(summaryText) && /Removed:\s*1/.test(summaryText) && /Changed:\s*1/.test(summaryText);
      const pass = swapped && rowsSwapped && badgesOk;
      return {
        pass,
        evidence: JSON.stringify({ leftVal, rightVal, swapped, rowsSwapped, badgesOk, rows, summaryText }),
        details: { selectors, observed: { leftVal, rightVal, rows, summaryText }, expected: "left=modified, right=original, $.a added, $.c removed, $.b[1] changed" },
      };
    });

    await runStep("10.5", "Download report triggers download event with json-diff-report.json", async () => {
      const dl = await clickAndWaitDownload(page, page.getByRole("button", { name: "Download .json", exact: true }));
      const pass = dl.name === "json-diff-report.json" && !dl.failure;
      return {
        pass,
        evidence: JSON.stringify(dl),
        details: { selectors: 'button[aria-label="Download .json"]', observed: dl, expected: "download event with suggestedFilename json-diff-report.json" },
      };
    });

    await runStep("10.6", "Copy report writes JSON report to clipboard", async () => {
      await left.fill(original);
      await right.fill(modified);
      await compareBtn.click();
      await page.getByText("Summary", { exact: true }).waitFor({ state: "visible", timeout: 8000 });
      const copyBtn = page.getByRole("button", { name: "Copy report JSON", exact: true });
      await waitEnabled(copyBtn, 6000);
      await copyBtn.click();
      await page.waitForTimeout(450);
      const clip = await readClipboardText(page);
      let parsed = null;
      if (typeof clip === "string") {
        try { parsed = JSON.parse(clip); } catch {}
      }
      const toast = await page.locator("[data-sonner-toast]").first().innerText().catch(() => "");
      const clipText = typeof clip === "string" ? clip : JSON.stringify(clip);
      const ok = !!parsed && parsed.equal === false && parsed.counts && parsed.counts.added === 1 && parsed.counts.removed === 1 && parsed.counts.changed === 1 && Array.isArray(parsed.changes) && parsed.changes.some((c) => c.path === "$.a" && c.kind === "removed") && parsed.changes.some((c) => c.path === "$.b[1]" && c.kind === "changed") && parsed.changes.some((c) => c.path === "$.c" && c.kind === "added");
      return {
        pass: ok,
        evidence: JSON.stringify({ ok, clipLength: typeof clip === "string" ? clip.length : 0, clipText: clipText.slice(0, 1200), toast }),
        details: { selectors: 'button[aria-label="Copy report JSON"]', observed: { clipText: clipText.slice(0, 1500), toast }, expected: "clipboard contains parsed JSON report with equal=false, counts added/removed/changed=1 and three changes" },
      };
    });
  } catch (e) {
    record("10.fatal", "json-diff check setup", false, String((e && e.stack) || e));
    defect("json-diff check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check11(context) {
  console.log("\n=== CHECK 11 /tools/jsonpath-tester ===");
  const page = await freshPage(context, "tools/jsonpath-tester", "/tools/jsonpath-tester");
  try {
    const input = page.locator("#jp-input");
    const expr = page.locator("#jp-expression");
    await input.waitFor({ state: "visible", timeout: 25000 });
    const evalBtn = page.getByRole("button", { name: "Evaluate", exact: true });
    const results = page.locator('section[aria-label="JSONPath results"]');
    const doc = '{"store":{"book":[{"author":"A","price":5},{"author":"B","price":15}]}}';
    const selectors = "#jp-input, #jp-expression, button Evaluate, section[aria-label='JSONPath results']";

    async function evaluate(expression, waitPattern) {
      await input.fill(doc);
      await expr.fill(expression);
      await evalBtn.click();
      await page.waitForFunction((pattern) => {
        const sec = document.querySelector('section[aria-label="JSONPath results"]');
        if (!sec) return false;
        if (sec.querySelector('[role="alert"]')) return true;
        return new RegExp(pattern).test(sec.innerText || "");
      }, waitPattern, { timeout: 15000 });
      return await results.innerText();
    }

    await runStep("11.1", "Basic path returns paths and values A and B", async () => {
      const text = await evaluate("$.store.book[*].author", "2 matches");
      const items = await results.locator("ol > li").allInnerTexts();
      const pathsOk = items.length === 2 && items.every((t) => /store/.test(t) && /book/.test(t) && /author/.test(t)) && items[0].includes("[0]") && items[1].includes("[1]");
      const valuesOk = items.some((t) => t.includes('"A"')) && items.some((t) => t.includes('"B"'));
      const pass = /2 matches/.test(text) && pathsOk && valuesOk;
      return {
        pass,
        evidence: JSON.stringify({ text: text.slice(0, 700), items, pathsOk, valuesOk }),
        details: { selectors, observed: { items, text: text.slice(0, 900) }, expected: "2 matches, paths for store.book[0] and [1] with values A and B" },
      };
    });

    await runStep("11.2", "Safe filter expression returns only A", async () => {
      const text = await evaluate("$.store.book[?(@.price<10)].author", "1 match");
      const items = await results.locator("ol > li").allInnerTexts();
      const pass = items.length === 1 && items[0].includes('"A"') && !items[0].includes('"B"') && /\b1 match\b/.test(text) && !/2 matches/.test(text);
      return {
        pass,
        evidence: JSON.stringify({ text: text.slice(0, 600), items }),
        details: { selectors, observed: { items, text: text.slice(0, 900) }, expected: "1 match with value A only (price < 10)" },
      };
    });

    await runStep("11.3", "Invalid expression $.[ shows invalid-expression alert", async () => {
      await expr.fill("$.[");
      await evalBtn.click();
      const alert = results.locator('[role="alert"]');
      await alert.first().waitFor({ state: "visible", timeout: 10000 });
      const alertText = await alert.first().innerText();
      const pass = /Invalid JSONPath expression/i.test(alertText);
      return {
        pass,
        evidence: JSON.stringify(alertText),
        details: { selectors: "section[aria-label='JSONPath results'] [role='alert']", observed: alertText, expected: "Invalid JSONPath expression error panel" },
      };
    });

    await runStep("11.4", "Arbitrary JS expression is rejected and does not set globalThis.__pwned", async () => {
      await expr.fill("$[?(@.constructor.constructor('globalThis.__pwned=1')())]");
      await evalBtn.click();
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-label="JSONPath results"]');
        if (!sec) return false;
        if (sec.querySelector('[role="alert"]')) return true;
        return /\bmatch/i.test(sec.innerText || "");
      }, null, { timeout: 15000 });
      const alertCount = await results.locator('[role="alert"]').count();
      const alertText = alertCount > 0 ? await results.locator('[role="alert"]').first().innerText() : "";
      const resultText = await results.innerText();
      const pwned = await page.evaluate(() => globalThis.__pwned);
      const pwnedUndefined = pwned === undefined;
      const pass = alertCount > 0 && /Invalid JSONPath expression/i.test(alertText) && pwnedUndefined;
      return {
        pass,
        evidence: JSON.stringify({ alertCount, alertText, pwned: pwnedUndefined ? "undefined" : pwned, resultText: resultText.slice(0, 700) }),
        details: { selectors, observed: { alertCount, alertText, pwned: pwnedUndefined ? "undefined" : pwned, resultText: resultText.slice(0, 900) }, expected: "invalid-expression alert and globalThis.__pwned remains undefined" },
      };
    });

    await runStep("11.5", "Zero-match expression reports 0 matches", async () => {
      const text = await evaluate("$.store.book[?(@.price<0)].author", "0 matches");
      const items = await results.locator("ol > li").count();
      const pass = /\b0 matches\b/.test(text) && /returned 0 matches/.test(text) && items === 0;
      return {
        pass,
        evidence: JSON.stringify({ text: text.slice(0, 600), items }),
        details: { selectors, observed: { text: text.slice(0, 900), items }, expected: "0 matches with valid-expression no-match message and no result items" },
      };
    });

    await runStep("11.6", "Copy results JSON writes valid results JSON to clipboard", async () => {
      await evaluate("$.store.book[*].author", "2 matches");
      const copyBtn = results.getByRole("button", { name: "Copy results JSON", exact: true });
      await waitEnabled(copyBtn, 6000);
      await copyBtn.click();
      await page.waitForTimeout(450);
      const clip = await readClipboardText(page);
      let parsed = null;
      if (typeof clip === "string") {
        try { parsed = JSON.parse(clip); } catch {}
      }
      const toast = await page.locator("[data-sonner-toast]").first().innerText().catch(() => "");
      const clipText = typeof clip === "string" ? clip : JSON.stringify(clip);
      const ok = !!parsed && parsed.expression === "$.store.book[*].author" && parsed.totalMatches === 2 && Array.isArray(parsed.matches) && parsed.matches.length === 2;
      return {
        pass: ok,
        evidence: JSON.stringify({ ok, clipLength: typeof clip === "string" ? clip.length : 0, clipText: clipText.slice(0, 900), toast }),
        details: { selectors: 'section[aria-label="JSONPath results"] button[aria-label="Copy results JSON"]', observed: { clipText: clipText.slice(0, 1200), toast }, expected: "clipboard JSON with expression, totalMatches 2, two matches" },
      };
    });

    await runStep("11.7", "Download results triggers download event with jsonpath-results.json", async () => {
      const dl = await clickAndWaitDownload(page, results.getByRole("button", { name: "Download .json", exact: true }));
      const pass = dl.name === "jsonpath-results.json" && !dl.failure;
      return {
        pass,
        evidence: JSON.stringify(dl),
        details: { selectors: 'section[aria-label="JSONPath results"] button[aria-label="Download .json"]', observed: dl, expected: "download event with suggestedFilename jsonpath-results.json" },
      };
    });
  } catch (e) {
    record("11.fatal", "jsonpath-tester check setup", false, String((e && e.stack) || e));
    defect("jsonpath-tester check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check12(context) {
  console.log("\n=== CHECK 12 /tools/json-schema-mock ===");
  const page = await freshPage(context, "tools/json-schema-mock", "/tools/json-schema-mock");
  try {
    const schemaInput = page.locator("#jsm-schema");
    const seedInput = page.locator("#jsm-seed");
    const optionalSwitch = page.locator("#jsm-optional");
    const genBtn = page.getByRole("button", { name: "Generate", exact: true });
    const outputPre = page.locator('pre[aria-label="Generated mock JSON"]');
    await schemaInput.waitFor({ state: "visible", timeout: 25000 });
    const selectors = "#jsm-schema, #jsm-seed, #jsm-optional, button Generate, pre[aria-label='Generated mock JSON']";
    const schema = JSON.stringify({
      type: "object",
      required: ["id", "name", "role", "email"],
      properties: {
        id: { type: "integer", minimum: 1, maximum: 100000 },
        name: { type: "string", minLength: 10, maxLength: 16 },
        role: { type: "string", enum: ["admin", "editor", "viewer"] },
        email: { type: "string", format: "email" },
        nickname: { type: "string", minLength: 8, maxLength: 12 },
      },
    }, null, 2);
    let firstOutput = "";
    let firstParsed = null;

    await runStep("12.1", "Generate with seed abc twice yields identical output with required/optional/enum/format fields", async () => {
      await schemaInput.fill(schema);
      await seedInput.fill("abc");
      await genBtn.click();
      await outputPre.waitFor({ state: "visible", timeout: 8000 });
      firstOutput = await outputPre.innerText();
      firstParsed = JSON.parse(firstOutput);
      const fieldsOk = typeof firstParsed.id === "number" && typeof firstParsed.name === "string" && ["admin", "editor", "viewer"].includes(firstParsed.role) && /@example\.com$/.test(firstParsed.email) && typeof firstParsed.nickname === "string";
      await genBtn.click();
      await page.waitForTimeout(300);
      const secondOutput = await outputPre.innerText();
      const identical = firstOutput === secondOutput;
      const pass = fieldsOk && identical;
      return {
        pass,
        evidence: JSON.stringify({ fieldsOk, identical, firstParsed, secondOutput }),
        details: { selectors, observed: { firstOutput, secondOutput, firstParsed }, expected: "two Generate clicks with seed abc produce identical output; required, optional, enum, format fields valid" },
      };
    });

    await runStep("12.2", "Changing seed changes random field output", async () => {
      await seedInput.fill("xyz");
      await genBtn.click();
      await page.waitForFunction((old) => {
        const p = document.querySelector('pre[aria-label="Generated mock JSON"]');
        return !!p && p.textContent !== old;
      }, firstOutput, { timeout: 8000 }).catch(() => {});
      const newOutput = await outputPre.innerText();
      let newParsed = null;
      try { newParsed = JSON.parse(newOutput); } catch {}
      const changedFields = newParsed && firstParsed ? ["id", "name", "role", "email", "nickname"].filter((k) => JSON.stringify(newParsed[k]) !== JSON.stringify(firstParsed[k])) : [];
      const randomChanged = changedFields.some((k) => k === "name" || k === "email" || k === "nickname");
      const pass = newOutput !== firstOutput && randomChanged;
      return {
        pass,
        evidence: JSON.stringify({ outputChanged: newOutput !== firstOutput, changedFields, firstParsed, newParsed }),
        details: { selectors, observed: { outputChanged: newOutput !== firstOutput, changedFields, firstParsed, newParsed }, expected: "output differs and at least one random field changes when seed changes abc -> xyz" },
      };
    });

    await runStep("12.3", "Include optional toggle off removes optional property", async () => {
      await optionalSwitch.click();
      await page.waitForFunction(() => {
        const el = document.querySelector("#jsm-optional");
        return !!el && el.getAttribute("aria-checked") === "false";
      }, null, { timeout: 5000 });
      await genBtn.click();
      await page.waitForFunction(() => {
        const p = document.querySelector('pre[aria-label="Generated mock JSON"]');
        return !!p && !p.textContent.includes('"nickname"');
      }, null, { timeout: 8000 });
      const output = await outputPre.innerText();
      const parsed = JSON.parse(output);
      const requiredPresent = ["id", "name", "role", "email"].every((k) => k in parsed);
      const pass = !("nickname" in parsed) && requiredPresent;
      return {
        pass,
        evidence: JSON.stringify({ hasNickname: "nickname" in parsed, requiredPresent, parsed }),
        details: { selectors, observed: { parsed }, expected: "nickname absent; required properties id, name, role, email present" },
      };
    });

    await runStep("12.4", "Schema with pattern shows pattern warning", async () => {
      const patternSchema = JSON.stringify({
        type: "object",
        required: ["code"],
        properties: { code: { type: "string", pattern: "^[A-Z]{3}$" } },
      }, null, 2);
      await schemaInput.fill(patternSchema);
      await genBtn.click();
      await outputPre.waitFor({ state: "visible", timeout: 8000 });
      const warning = page.getByText(/pattern is not enforced/i).first();
      await warning.waitFor({ state: "visible", timeout: 6000 });
      const warningText = await warning.innerText();
      const warningHeaderVisible = await page.getByText(/Warnings \(\d+\)/).first().isVisible().catch(() => false);
      const output = await outputPre.innerText();
      const pass = /pattern is not enforced/i.test(warningText) && warningHeaderVisible;
      return {
        pass,
        evidence: JSON.stringify({ warningText, warningHeaderVisible, output }),
        details: { selectors: "text=/pattern is not enforced/i; text=/Warnings \\(N\\)/", observed: { warningText, warningHeaderVisible, output }, expected: "visible Warnings box with pattern not enforced message" },
      };
    });

    await runStep("12.5", "Invalid JSON schema shows parse-error with line/column", async () => {
      await schemaInput.fill('{ "type": "object",');
      await genBtn.click();
      const alert = page.locator('[role="alert"]').first();
      await alert.waitFor({ state: "visible", timeout: 8000 });
      const alertText = await alert.innerText();
      const pass = /Schema could not be parsed/.test(alertText) && /Line\s+\d+,\s*column\s+\d+/.test(alertText);
      return {
        pass,
        evidence: JSON.stringify(alertText),
        details: { selectors: '[role="alert"]', observed: alertText, expected: "Schema could not be parsed plus Line N, column M" },
      };
    });

    await runStep("12.6", "Download mock JSON triggers download event with mock.json", async () => {
      await schemaInput.fill(schema);
      await seedInput.fill("abc");
      await genBtn.click();
      await outputPre.waitFor({ state: "visible", timeout: 8000 });
      const dl = await clickAndWaitDownload(page, page.getByRole("button", { name: "Download .json", exact: true }));
      const pass = dl.name === "mock.json" && !dl.failure;
      return {
        pass,
        evidence: JSON.stringify(dl),
        details: { selectors: 'button[aria-label="Download .json"]', observed: dl, expected: "download event with suggestedFilename mock.json" },
      };
    });
  } catch (e) {
    record("12.fatal", "json-schema-mock check setup", false, String((e && e.stack) || e));
    defect("json-schema-mock check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}
async function check13(context) {
  console.log("\n=== CHECK 13 /tools/timezone-converter ===");
  const page = await freshPage(context, "tools/timezone-converter", "/tools/timezone-converter");
  try {
    const baseDate = page.locator("#tz-base-date");
    await baseDate.waitFor({ state: "visible", timeout: 25000 });
    await page.waitForFunction(() => {
      const dl = document.querySelector("#timezone-zone-options");
      return !!dl && dl.querySelectorAll("option").length > 50;
    }, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(450);
    const selectors = "#tz-base-date, #tz-base-time, #tz-base-zone, section[aria-label='Converted local times'], section[aria-labelledby='tz-overlap-heading'], #tz-add-zone";

    await runStep("13.1", "Base UTC 2026-01-15 12:00 converts New York to 07:00", async () => {
      await tzSet(page, { date: "2026-01-15", time: "12:00", zone: "UTC" });
      let rows = await tzReadRows(page);
      if (!rows.some((r) => r.zone === "America/New_York")) {
        await tzAddZone(page, "America/New_York");
        await page.waitForTimeout(250);
        rows = await tzReadRows(page);
      }
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-label="Converted local times"]');
        return !!sec && /UTC/.test(sec.innerText) && /12:00/.test(sec.innerText) && /America\/New_York/.test(sec.innerText) && /07:00/.test(sec.innerText);
      }, null, { timeout: 10000 });
      rows = await tzReadRows(page);
      const utc = rows.find((r) => r.zone === "UTC");
      const ny = rows.find((r) => r.zone === "America/New_York");
      const pass = !!utc && utc.time === "12:00" && !!ny && ny.time === "07:00";
      return {
        pass,
        evidence: JSON.stringify({ utc, ny, rowCount: rows.length }),
        details: { selectors, observed: { utc, ny, rows }, expected: "UTC row 2026-01-15 12:00 and America/New_York row 2026-01-15 07:00" },
      };
    });

    await runStep("13.2", "DST gap 2026-03-08 02:30 America/New_York shows DST warning", async () => {
      await tzSet(page, { date: "2026-03-08", time: "02:30", zone: "America/New_York" });
      const warning = page.locator("p").filter({ hasText: /does not exist in America\/New_York/ }).first();
      await warning.waitFor({ state: "visible", timeout: 8000 });
      const warningText = await warning.innerText();
      const rows = await tzReadRows(page);
      const baseRow = rows.find((r) => r.zone === "America/New_York");
      const pass = /spring-forward gap/i.test(warningText) && /02:30/.test(warningText) && /03:30/.test(warningText) && !!baseRow && baseRow.time === "03:30";
      return {
        pass,
        evidence: JSON.stringify({ warningText, baseRow }),
        details: { selectors: "p hasText /does not exist in America\\/New_York/", observed: { warningText, baseRow }, expected: "visible DST spring-forward warning mentioning 02:30 shifted forward to 03:30" },
      };
    });

    await runStep("13.3", "Copy converted time writes UTC row to clipboard", async () => {
      await tzSet(page, { date: "2026-01-15", time: "12:00", zone: "UTC" });
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-label="Converted local times"]');
        return !!sec && /\b12:00\b/.test(sec.innerText);
      }, null, { timeout: 8000 });
      const utcArticle = page.locator('section[aria-label="Converted local times"] article').filter({ has: page.locator("p.font-mono", { hasText: /^UTC$/ }) }).first();
      await utcArticle.waitFor({ state: "visible", timeout: 6000 });
      const copyBtn = utcArticle.getByRole("button", { name: "Copy", exact: true });
      await waitEnabled(copyBtn, 6000);
      await copyBtn.click();
      await page.waitForTimeout(450);
      const clip = await readClipboardText(page);
      const toast = await page.locator("[data-sonner-toast]").first().innerText().catch(() => "");
      const clipText = typeof clip === "string" ? clip : JSON.stringify(clip);
      const ok = typeof clip === "string" && /UTC:\s*2026-01-15 12:00/.test(clip) && /GMT\+00:00/.test(clip);
      return {
        pass: ok,
        evidence: JSON.stringify({ clipText, toast }),
        details: { selectors: 'section[aria-label="Converted local times"] article button[aria-label="Copy"]', observed: { clipText, toast }, expected: "clipboard contains UTC: 2026-01-15 12:00 (GMT+00:00)" },
      };
    });

    await runStep("13.4", "Overlap for UTC + Asia/Tokyo shows no-overlap message", async () => {
      for (const zone of ["America/New_York", "Europe/London", "Europe/Berlin"]) {
        const rm = page.getByRole("button", { name: "Remove " + zone, exact: true });
        if ((await rm.count()) > 0 && (await rm.first().isVisible().catch(() => false))) {
          await rm.first().click();
          await page.waitForFunction((z) => {
            const sec = document.querySelector('section[aria-label="Compared timezones"]');
            return !!sec && !Array.from(sec.querySelectorAll("li")).some((li) => (li.textContent || "").includes(z));
          }, zone, { timeout: 5000 });
        }
      }
      const overlapSection = page.locator('section[aria-labelledby="tz-overlap-heading"]');
      const noOverlap = overlapSection.getByText("No common working-hours overlap on this date.");
      await noOverlap.waitFor({ state: "visible", timeout: 8000 });
      const chips = await page.locator('section[aria-label="Compared timezones"] li').allInnerTexts();
      const overlapText = await overlapSection.innerText();
      const slotCount = await overlapSection.locator("ul li").count();
      const pass = chips.length === 1 && chips[0].includes("Asia/Tokyo") && (await noOverlap.isVisible()) && slotCount === 0;
      return {
        pass,
        evidence: JSON.stringify({ chips, slotCount, overlapText: overlapText.slice(0, 700) }),
        details: { selectors: 'section[aria-labelledby="tz-overlap-heading"]', observed: { chips, slotCount, overlapText: overlapText.slice(0, 900) }, expected: "selected zones only Asia/Tokyo, no-overlap message visible, zero slot rows" },
      };
    });

    await runStep("13.5", "Overlap lists UTC slots when only base UTC is compared", async () => {
      const rmTokyo = page.getByRole("button", { name: "Remove Asia/Tokyo", exact: true });
      await rmTokyo.click();
      const overlapSection = page.locator('section[aria-labelledby="tz-overlap-heading"]');
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-labelledby="tz-overlap-heading"]');
        return !!sec && sec.querySelectorAll("ul li").length > 0;
      }, null, { timeout: 8000 });
      const slots = await overlapSection.locator("ul.grid > li").allInnerTexts();
      const firstLabelOk = slots.length > 0 && /09:00-10:00 UTC/.test(slots[0]);
      const pass = slots.length === 8 && firstLabelOk;
      return {
        pass,
        evidence: JSON.stringify({ slotCount: slots.length, slots }),
        details: { selectors: 'section[aria-labelledby="tz-overlap-heading"] ul.grid > li', observed: { slotCount: slots.length, slots }, expected: "8 UTC working-hour slots from 09:00-10:00 UTC through 16:00-17:00 UTC" },
      };
    });

    await runStep("13.6", "Add-zone cap of 8 additional zones is enforced without crash", async () => {
      const errorsBefore = results.pages["tools/timezone-converter"].pageErrors.length;
      const zonesToAdd = ["Asia/Tokyo", "America/New_York", "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Australia/Sydney", "America/Los_Angeles", "Europe/Paris"];
      for (const zone of zonesToAdd) {
        await tzAddZone(page, zone);
      }
      const compared = page.locator('section[aria-label="Compared timezones"]');
      await page.waitForFunction(() => {
        const sec = document.querySelector('section[aria-label="Compared timezones"]');
        return !!sec && sec.innerText.includes("8/8 additional") && sec.innerText.includes("Maximum of 8 additional zones reached");
      }, null, { timeout: 6000 });
      const comparedText = await compared.innerText();
      const addInput = page.locator("#tz-add-zone");
      const addBtn = page.getByRole("button", { name: "Add zone", exact: true });
      const inputDisabled = await addInput.isDisabled();
      const buttonDisabled = await addBtn.isDisabled();
      const chips = await compared.locator("li").allInnerTexts();
      const rows = await tzReadRows(page);
      const errorsAfter = results.pages["tools/timezone-converter"].pageErrors.length;
      const pass = comparedText.includes("8/8 additional") && comparedText.includes("Maximum of 8 additional zones reached") && inputDisabled && buttonDisabled && chips.length === 8 && rows.length === 9 && errorsAfter === errorsBefore;
      return {
        pass,
        evidence: JSON.stringify({ inputDisabled, buttonDisabled, chipCount: chips.length, rowCount: rows.length, pageErrorsDelta: errorsAfter - errorsBefore, comparedText: comparedText.slice(0, 700) }),
        details: { selectors: "#tz-add-zone, button Add zone, section[aria-label='Compared timezones']", observed: { inputDisabled, buttonDisabled, chipCount: chips.length, rowCount: rows.length, pageErrorsDelta: errorsAfter - errorsBefore, comparedText: comparedText.slice(0, 900) }, expected: "8/8 additional, max message visible, input and button disabled, 8 chips, 9 converted rows, no page errors" },
      };
    });
  } catch (e) {
    record("13.fatal", "timezone-converter check setup", false, String((e && e.stack) || e));
    defect("timezone-converter check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}

async function check14(context) {
  console.log("\n=== CHECK 14 /tools/file-hash-verifier ===");
  const page = await freshPage(context, "tools/file-hash-verifier", "/tools/file-hash-verifier");
  try {
    fs.mkdirSync(path.dirname(HASH_FIXTURE), { recursive: true });
    fs.writeFileSync(HASH_FIXTURE, "abc", "utf8");
    const fixtureStat = fs.statSync(HASH_FIXTURE);
    const fileInput = page.locator("#fhv-file");
    await fileInput.waitFor({ state: "visible", timeout: 25000 });
    const computeBtn = page.getByRole("button", { name: "Compute hashes", exact: true });
    const expectedInput = page.locator("#fhv-expected");
    const resultsSection = page.locator("section").filter({ hasText: "Show Base64" }).first();
    const rowSelector = 'div[class*="bg-muted/20"]';
    const selectors = "#fhv-file, #fhv-expected, #fhv-sha1, button Compute hashes, section with Show Base64, " + rowSelector;

    await fileInput.setInputFiles(HASH_FIXTURE);

    await runStep("14.1", "Upload 3-byte abc fixture and compute SHA-256 shown", async () => {
      await waitEnabled(computeBtn, 8000);
      await computeBtn.click();
      await page.waitForFunction((hex) => (document.body.innerText || "").includes(hex), SHA256_ABC, { timeout: 15000 });
      const resultsText = await resultsSection.innerText();
      const bodyText = await page.locator("body").innerText();
      const pass = fixtureStat.size === 3 && bodyText.includes("qa-abc-2026-12-18.txt") && resultsText.includes("SHA-256") && resultsText.includes(SHA256_ABC) && resultsText.includes("SHA-512") && resultsText.includes(SHA512_ABC);
      return {
        pass,
        evidence: JSON.stringify({ fixtureSize: fixtureStat.size, resultsText }),
        details: { selectors, observed: { fixtureSize: fixtureStat.size, resultsText }, expected: "3-byte fixture hashed; SHA-256 ba7816... and SHA-512 shown" },
      };
    });

    await runStep("14.2", "Uppercase sha256: prefix with spaces normalizes and shows match badge", async () => {
      const normalizedInput = "SHA256: BA78 16BF 8F01 CFEA 4141 40DE 5DAE 2223 B003 61A3 9617 7A9C B410 FF61 F200 15AD";
      await expectedInput.fill(normalizedInput);
      const matchMsg = page.getByText("Expected checksum matches SHA-256.", { exact: true });
      await matchMsg.waitFor({ state: "visible", timeout: 8000 });
      const matchBadgeVisible = await page.getByText("Match", { exact: true }).first().isVisible().catch(() => false);
      const invalidVisible = await page.getByText("Invalid expected checksum", { exact: true }).first().isVisible().catch(() => false);
      const pass = (await matchMsg.isVisible()) && matchBadgeVisible && !invalidVisible;
      return {
        pass,
        evidence: JSON.stringify({ normalizedInput, matchBadgeVisible, invalidVisible }),
        details: { selectors: "#fhv-expected + Match badge", observed: { normalizedInput, matchBadgeVisible, invalidVisible }, expected: "match badge and 'Expected checksum matches SHA-256.' visible" },
      };
    });

    await runStep("14.3", "Wrong hash shows mismatch badge", async () => {
      await expectedInput.fill("0".repeat(64));
      const mismatchMsg = page.getByText("No match: the expected checksum did not match any computed algorithm.", { exact: true });
      await mismatchMsg.waitFor({ state: "visible", timeout: 6000 });
      const mismatchBadgeVisible = await page.getByText("Mismatch", { exact: true }).first().isVisible().catch(() => false);
      const matchStillVisible = await page.getByText("Expected checksum matches SHA-256.", { exact: true }).isVisible().catch(() => false);
      const pass = (await mismatchMsg.isVisible()) && mismatchBadgeVisible && !matchStillVisible;
      return {
        pass,
        evidence: JSON.stringify({ mismatchBadgeVisible, matchStillVisible }),
        details: { selectors: "#fhv-expected + Mismatch badge", observed: { mismatchBadgeVisible, matchStillVisible }, expected: "mismatch badge and no-match message visible; match panel gone" },
      };
    });

    await runStep("14.4", "Invalid checksum characters show invalid expected checksum state", async () => {
      await expectedInput.fill("sha256: zzzz-not-hex");
      const invalidBadge = page.getByText("Invalid expected checksum", { exact: true });
      await invalidBadge.waitFor({ state: "visible", timeout: 6000 });
      const hintVisible = await page.getByText(/Use hex characters only/).first().isVisible().catch(() => false);
      const mismatchStillVisible = await page.getByText("No match: the expected checksum did not match any computed algorithm.", { exact: true }).isVisible().catch(() => false);
      const pass = (await invalidBadge.isVisible()) && hintVisible && !mismatchStillVisible;
      return {
        pass,
        evidence: JSON.stringify({ hintVisible, mismatchStillVisible }),
        details: { selectors: "#fhv-expected + Invalid expected checksum badge", observed: { hintVisible, mismatchStillVisible }, expected: "invalid expected checksum badge and hex hint visible; no mismatch panel" },
      };
    });

    await runStep("14.5", "Download report buttons trigger download events for .txt and .json", async () => {
      const txtBtn = page.getByRole("button", { name: /\.txt$/ });
      const jsonBtn = page.getByRole("button", { name: /\.json$/ });
      const dlTxt = await clickAndWaitDownload(page, txtBtn);
      const dlJson = await clickAndWaitDownload(page, jsonBtn);
      const pass = dlTxt.name === "qa-abc-2026-12-18.txt.hashes.txt" && !dlTxt.failure && dlJson.name === "qa-abc-2026-12-18.txt.hashes.json" && !dlJson.failure;
      return {
        pass,
        evidence: JSON.stringify({ dlTxt, dlJson }),
        details: { selectors: 'button .txt, button .json', observed: { dlTxt, dlJson }, expected: "downloads named qa-abc-2026-12-18.txt.hashes.txt and .hashes.json" },
      };
    });

    await runStep("14.6", "Algorithm toggle SHA-1 on then off changes result rows", async () => {
      await expectedInput.fill("");
      const sha1Switch = page.locator("#fhv-sha1");
      const beforeCount = await resultsSection.locator(rowSelector).count();
      const beforeText = await resultsSection.innerText();
      await sha1Switch.click();
      await page.waitForFunction(() => {
        const el = document.querySelector("#fhv-sha1");
        return !!el && el.getAttribute("aria-checked") === "true";
      }, null, { timeout: 5000 });
      await computeBtn.click();
      await page.waitForFunction((hex) => {
        const secs = Array.from(document.querySelectorAll("section"));
        const sec = secs.find((s) => (s.innerText || "").includes("Show Base64"));
        return !!sec && (sec.innerText || "").includes(hex);
      }, SHA1_ABC, { timeout: 12000 });
      const onCount = await resultsSection.locator(rowSelector).count();
      const onText = await resultsSection.innerText();
      await sha1Switch.click();
      await page.waitForFunction(() => {
        const el = document.querySelector("#fhv-sha1");
        return !!el && el.getAttribute("aria-checked") === "false";
      }, null, { timeout: 5000 });
      await computeBtn.click();
      await page.waitForFunction(({ sha256, sha1 }) => {
        const secs = Array.from(document.querySelectorAll("section"));
        const sec = secs.find((s) => (s.innerText || "").includes("Show Base64"));
        if (!sec) return false;
        const text = sec.innerText || "";
        return text.includes(sha256) && !text.includes(sha1);
      }, { sha256: SHA256_ABC, sha1: SHA1_ABC }, { timeout: 12000 });
      const offCount = await resultsSection.locator(rowSelector).count();
      const offText = await resultsSection.innerText();
      const pass = beforeCount === 2 && onCount === 3 && onText.includes("SHA-1") && onText.includes(SHA1_ABC) && offCount === 2 && !offText.includes("SHA-1") && beforeText.includes("SHA-256");
      return {
        pass,
        evidence: JSON.stringify({ beforeCount, onCount, offCount, onHasSha1: onText.includes("SHA-1"), offHasSha1: offText.includes("SHA-1") }),
        details: { selectors: "#fhv-sha1, " + rowSelector, observed: { beforeCount, onCount, offCount, onText: onText.slice(0, 900), offText: offText.slice(0, 900) }, expected: "rows 2 before, 3 with SHA-1 on and SHA-1 digest shown, 2 after SHA-1 off" },
      };
    });
  } catch (e) {
    record("14.fatal", "file-hash-verifier check setup", false, String((e && e.stack) || e));
    defect("file-hash-verifier check could not complete", { error: String((e && e.stack) || e) });
  }
  await page.close().catch(() => {});
}
async function visualPass(browser) {
  console.log("\n=== CHECK 7 visual/viewport captures ===");
  const routes = [
    { key: "collections-files-documents", url: "/collections/files-documents", wait: "h1" },
    { key: "html-table-extractor", url: "/tools/html-table-extractor", wait: "#hte-input" },
    { key: "yaml-json", url: "/tools/yaml-json", wait: "#yj-input" },
    { key: "bounce-dsn-parser", url: "/tools/bounce-dsn-parser", wait: 'textarea[aria-label="Bounce or delivery status notification message"]' },
    { key: "pdf-page-toolkit", url: "/tools/pdf-page-toolkit", wait: 'button:has-text("Open PDF files")' },
    { key: "json-diff", url: "/tools/json-diff", wait: "#json-diff-left" },
    { key: "jsonpath-tester", url: "/tools/jsonpath-tester", wait: "#jp-input" },
    { key: "json-schema-mock", url: "/tools/json-schema-mock", wait: "#jsm-schema" },
    { key: "timezone-converter", url: "/tools/timezone-converter", wait: "#tz-base-date" },
    { key: "file-hash-verifier", url: "/tools/file-hash-verifier", wait: "#fhv-file" },
  ];
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  const darkContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  try {
    for (const r of routes) {
      try {
        const page = await desktopContext.newPage();
        const rec = attachMonitor(page, "visual-desktop/" + r.key);
        const resp = await page.goto(BASE + r.url, { waitUntil: "domcontentloaded", timeout: 60000 });
        rec.status = resp ? resp.status() : null;
        await page.locator(r.wait).first().waitFor({ state: "visible", timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(500);
        rec.url = page.url();
        await shot(page, "qa-" + r.key + "-desktop.png");
        await page.waitForTimeout(300);
        await page.close();
      } catch (e) {
        record("7.desktop." + r.key, "Desktop 1440x900 screenshot for " + r.url, false, "Error: " + String((e && e.message) || e));
        defect("Desktop visual capture failed for " + r.url, { error: String((e && e.stack) || e) });
      }
      try {
        const page = await mobileContext.newPage();
        const rec = attachMonitor(page, "visual-mobile/" + r.key);
        const resp = await page.goto(BASE + r.url, { waitUntil: "domcontentloaded", timeout: 60000 });
        rec.status = resp ? resp.status() : null;
        await page.locator(r.wait).first().waitFor({ state: "visible", timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(500);
        rec.url = page.url();
        const metrics = await page.evaluate(() => ({
          innerWidth: window.innerWidth,
          docScrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          docClientWidth: document.documentElement.clientWidth,
          scrollHeight: document.documentElement.scrollHeight,
        }));
        rec.metrics = metrics;
        await shot(page, "qa-" + r.key + "-mobile.png");
        const pass = metrics.docScrollWidth <= metrics.innerWidth + 1;
        record("7.mobile-overflow." + r.key, "No horizontal overflow on mobile 390x844: " + r.url, pass, JSON.stringify(metrics));
        if (!pass) defect("Mobile horizontal overflow on " + r.url, metrics);
        await page.waitForTimeout(300);
        await page.close();
      } catch (e) {
        record("7.mobile." + r.key, "Mobile 390x844 capture for " + r.url, false, "Error: " + String((e && e.message) || e));
        defect("Mobile visual capture failed for " + r.url, { error: String((e && e.stack) || e) });
      }
    }
    for (const r of [routes[0], routes[1], ...routes.slice(5)]) {
      try {
        const page = await darkContext.newPage();
        const rec = attachMonitor(page, "visual-dark/" + r.key);
        const resp = await page.goto(BASE + r.url, { waitUntil: "domcontentloaded", timeout: 60000 });
        rec.status = resp ? resp.status() : null;
        await page.locator(r.wait).first().waitFor({ state: "visible", timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(700);
        rec.url = page.url();
        const theme = await page.evaluate(() => ({
          htmlClass: document.documentElement.className,
          bodyClass: document.body.className,
          prefersDark: window.matchMedia("(prefers-color-scheme: dark)").matches,
        }));
        rec.theme = theme;
        await shot(page, "qa-" + r.key + "-desktop-dark.png");
        const darkApplied = /(^|\s)dark(\s|$)/.test(theme.htmlClass) || /(^|\s)dark(\s|$)/.test(theme.bodyClass);
        const pass = darkApplied && theme.prefersDark;
        record("7.dark-theme." + r.key, "Dark colorScheme applies dark theme: " + r.url, pass, JSON.stringify(theme));
        if (!pass) defect("Dark theme did not apply on " + r.url, theme);
        await page.waitForTimeout(300);
        await page.close();
      } catch (e) {
        record("7.dark." + r.key, "Dark theme capture for " + r.url, false, "Error: " + String((e && e.message) || e));
        defect("Dark theme capture failed for " + r.url, { error: String((e && e.stack) || e) });
      }
    }
  } finally {
    await desktopContext.close().catch(() => {});
    await mobileContext.close().catch(() => {});
    await darkContext.close().catch(() => {});
  }
}

function check8() {
  console.log("\n=== CHECK 8 global console/network ===");
  const labels = Object.keys(results.pages);
  const thirdParty = [];
  const failed = [];
  const consoleErrors = [];
  const pageErrors = [];
  const badResponses = [];
  for (const label of labels) {
    const r = results.pages[label];
    for (const t of r.thirdPartyRequests) thirdParty.push({ label, ...t });
    for (const f of r.failedRequests) failed.push({ label, ...f });
    for (const c of r.consoleErrors) consoleErrors.push({ label, ...c });
    for (const p of r.pageErrors) pageErrors.push({ label, error: p.slice(0, 1200) });
    for (const b of r.badResponses) badResponses.push({ label, ...b });
  }
  results.consoleSummary = labels.map((label) => {
    const r = results.pages[label];
    const counts = {};
    for (const m of r.consoleMessages) counts[m.type] = (counts[m.type] || 0) + 1;
    return {
      label,
      url: r.url,
      status: r.status,
      consoleByType: counts,
      consoleErrors: r.consoleErrors,
      pageErrors: r.pageErrors,
      thirdParty: r.thirdPartyRequests,
      failedRequests: r.failedRequests,
      badResponses: r.badResponses,
      nonErrorConsole: r.consoleMessages.filter((m) => m.type !== "error").slice(0, 20),
    };
  });
  record("8.1", "No third-party network requests across all pages (first-party origin http://localhost:3211)", thirdParty.length === 0, "checkedPages=" + labels.length + "; thirdParty=" + JSON.stringify(thirdParty));
  if (thirdParty.length > 0) defect("Third-party network requests detected", { thirdParty });
  record("8.2", "No failed network requests across all pages", failed.length === 0, "checkedPages=" + labels.length + "; failed=" + JSON.stringify(failed));
  if (failed.length > 0) defect("Failed network requests detected", { failed });
  record("8.3", "No console errors across all pages", consoleErrors.length === 0, "checkedPages=" + labels.length + "; consoleErrors=" + JSON.stringify(consoleErrors));
  if (consoleErrors.length > 0) defect("Console errors detected", { consoleErrors });
  record("8.4", "No uncaught page errors across all pages", pageErrors.length === 0, "checkedPages=" + labels.length + "; pageErrors=" + JSON.stringify(pageErrors));
  if (pageErrors.length > 0) defect("Uncaught page errors detected", { pageErrors });
  record("8.5", "No HTTP 4xx/5xx responses across all pages", badResponses.length === 0, "checkedPages=" + labels.length + "; badResponses=" + JSON.stringify(badResponses));
  if (badResponses.length > 0) defect("HTTP error responses detected", { badResponses });
}

function parseCli(args) {
  const allToken = args.find((a) => a === "--all" || a.startsWith("--all="));
  if (!allToken) return { mode: "default", filter: null };
  let filter = null;
  if (allToken.startsWith("--all=")) {
    filter = allToken.slice("--all=".length) || null;
  } else {
    const index = args.indexOf(allToken);
    const next = args[index + 1];
    if (next && !next.startsWith("--")) filter = next;
  }
  return { mode: "all", filter };
}

async function routeSweep(browser, filter) {
  const sweep = {
    startedAt: new Date().toISOString(),
    source: BASE + "/sitemap.xml",
    sitemapToolCount: 0,
    selectedCount: 0,
    filter: filter || null,
    routes: [],
    failures: [],
    counts: { routesChecked: 0, passed: 0, failed: 0 },
    finishedAt: null,
  };
  const sitemapResponse = await fetch(BASE + "/sitemap.xml");
  if (!sitemapResponse.ok) {
    throw new Error("sitemap.xml returned HTTP " + sitemapResponse.status);
  }
  const xml = await sitemapResponse.text();
  const allLocs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
  const sitemapRoutes = [];
  for (const loc of allLocs) {
    try {
      const u = new URL(loc);
      if (u.pathname.startsWith("/tools/")) sitemapRoutes.push(u.pathname);
    } catch {}
  }
  const uniqueSitemapRoutes = Array.from(new Set(sitemapRoutes));
  sweep.sitemapToolCount = uniqueSitemapRoutes.length;
  let catalogRoutes = [];
  try {
    const catalogResponse = await fetch(BASE + "/tools");
    if (catalogResponse.ok) {
      const html = await catalogResponse.text();
      catalogRoutes = Array.from(new Set(Array.from(html.matchAll(/href="(\/tools\/[a-z0-9-]+)"/g)).map((m) => m[1])));
    }
  } catch {}
  sweep.catalogToolCount = catalogRoutes.length;
  let routes = [...uniqueSitemapRoutes];
  for (const r of catalogRoutes) {
    if (!routes.includes(r)) routes.push(r);
  }
  sweep.toolRouteCount = routes.length;
  sweep.extraRoutesNotInSitemap = routes.filter((r) => !uniqueSitemapRoutes.includes(r));
  if (filter) {
    if (/^\d+$/.test(filter)) routes = routes.slice(0, Number(filter));
    else routes = routes.filter((r) => r.includes(filter));
  }
  sweep.selectedCount = routes.length;
  console.log("Sweep: sitemap tool routes=" + sweep.sitemapToolCount + " catalog tool links=" + sweep.catalogToolCount + " merged tool routes=" + sweep.toolRouteCount + " selected=" + sweep.selectedCount + (filter ? " (filter=" + filter + ")" : ""));

  const desktopContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light" });
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  try {
    for (const route of routes) {
      const entry = { route, failures: [], ok: false };
      let page = null;
      try {
        page = await desktopContext.newPage();
        const rec = attachMonitor(page, "sweep-desktop:" + route);
        const resp = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
        const status = resp ? resp.status() : null;
        rec.status = status;
        await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
        await page.locator("h1").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(250);
        const h1Count = await page.locator("h1").count();
        const h1Texts = await page.locator("h1").allInnerTexts().catch(() => []);
        const h1Visible = h1Count > 0 ? await page.locator("h1").first().isVisible().catch(() => false) : false;
        if (status !== 200) entry.failures.push("HTTP status " + status + " (expected 200)");
        if (h1Count !== 1) entry.failures.push("h1 count " + h1Count + " (expected exactly 1); texts=" + JSON.stringify(h1Texts.map((t) => t.slice(0, 120))));
        else if (!h1Visible) entry.failures.push("h1 exists but is not visible");
        if (rec.consoleErrors.length > 0) entry.failures.push("console errors: " + JSON.stringify(rec.consoleErrors.slice(0, 5).map((c) => c.text.slice(0, 400))));
        if (rec.pageErrors.length > 0) entry.failures.push("page errors: " + JSON.stringify(rec.pageErrors.slice(0, 5).map((p) => p.slice(0, 400))));
        if (rec.failedRequests.length > 0) entry.failures.push("failed requests: " + JSON.stringify(rec.failedRequests.slice(0, 5)));
        if (rec.thirdPartyRequests.length > 0) entry.failures.push("third-party requests: " + JSON.stringify(rec.thirdPartyRequests.slice(0, 5)));
        const staleChunk404s = rec.badResponses.filter((b) => b.status === 404 && /\/_next\/static\//.test(b.url));
        if (staleChunk404s.length > 0) entry.failures.push("stale chunk 404s: " + JSON.stringify(staleChunk404s.slice(0, 5)));
        if (rec.badResponses.length > 0) entry.failures.push("HTTP 4xx/5xx responses: " + JSON.stringify(rec.badResponses.slice(0, 8)));
        entry.desktop = {
          status,
          h1Count,
          h1Texts: h1Texts.map((t) => t.trim().slice(0, 160)),
          h1Visible,
          consoleErrors: rec.consoleErrors,
          pageErrors: rec.pageErrors,
          failedRequests: rec.failedRequests,
          thirdPartyRequests: rec.thirdPartyRequests,
          badResponses: rec.badResponses,
          staleChunk404s,
        };
      } catch (e) {
        entry.failures.push("desktop navigation error: " + String((e && e.message) || e));
        entry.desktop = { error: String((e && e.stack) || e) };
      } finally {
        if (page) await page.close().catch(() => {});
      }

      let mobilePage = null;
      try {
        mobilePage = await mobileContext.newPage();
        const mrec = attachMonitor(mobilePage, "sweep-mobile:" + route);
        const mresp = await mobilePage.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
        const mstatus = mresp ? mresp.status() : null;
        mrec.status = mstatus;
        await mobilePage.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
        await mobilePage.locator("h1").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
        await mobilePage.waitForTimeout(200);
        const metrics = await mobilePage.evaluate(() => ({
          innerWidth: window.innerWidth,
          docScrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          docClientWidth: document.documentElement.clientWidth,
          scrollHeight: document.documentElement.scrollHeight,
        }));
        const overflow = metrics.docScrollWidth > metrics.innerWidth + 1;
        if (overflow) entry.failures.push("mobile overflow: documentElement.scrollWidth=" + metrics.docScrollWidth + " > innerWidth+1=" + (metrics.innerWidth + 1));
        entry.mobile = { status: mstatus, ...metrics, overflow };
      } catch (e) {
        entry.failures.push("mobile measurement error: " + String((e && e.message) || e));
        entry.mobile = { error: String((e && e.stack) || e) };
      } finally {
        if (mobilePage) await mobilePage.close().catch(() => {});
      }

      entry.ok = entry.failures.length === 0;
      sweep.routes.push(entry);
      if (entry.ok) {
        console.log("PASS | " + route + " | status=" + entry.desktop.status + " h1=" + entry.desktop.h1Count + " mobile=" + entry.mobile.docScrollWidth + "/" + entry.mobile.innerWidth);
      } else {
        sweep.failures.push({ route, failures: entry.failures });
        console.log("FAIL | " + route + " | " + entry.failures.join(" ; "));
      }
    }
  } finally {
    await desktopContext.close().catch(() => {});
    await mobileContext.close().catch(() => {});
  }
  sweep.counts = {
    routesChecked: sweep.routes.length,
    passed: sweep.routes.filter((r) => r.ok).length,
    failed: sweep.routes.filter((r) => !r.ok).length,
  };
  sweep.finishedAt = new Date().toISOString();
  return sweep;
}
async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const cli = parseCli(process.argv.slice(2));
  const executablePath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error("No system browser found");
  results.browserPath = executablePath;
  results.playwrightCoreVersion = readPlaywrightCoreVersion();
  console.log("Browser: " + executablePath);
  const browser = await chromium.launch({ executablePath, headless: true });
  console.log("Browser version: " + browser.version());
  results.browserVersion = browser.version();
  try {
    if (cli.mode === "all") {
      const sweep = await routeSweep(browser, cli.filter);
      const output = {
        startedAt: sweep.startedAt,
        finishedAt: sweep.finishedAt,
        base: BASE,
        mode: "all",
        filter: cli.filter,
        browserPath: executablePath,
        browserVersion: results.browserVersion,
        playwrightCoreVersion: results.playwrightCoreVersion,
        sweep,
      };
      fs.writeFileSync(path.join(SHOTS, "qa-results-all-2026-12-18.json"), jsonAscii(output), "utf8");
      console.log("\nROUTE SWEEP SUMMARY | sitemapTools=" + sweep.sitemapToolCount + " catalogTools=" + sweep.catalogToolCount + " checked=" + sweep.counts.routesChecked + " pass=" + sweep.counts.passed + " fail=" + sweep.counts.failed);
      if (sweep.failures.length > 0) {
        console.log("ROUTE SWEEP FAILURES:");
        for (const f of sweep.failures) console.log("  " + f.route + " :: " + f.failures.join(" ; "));
      }
      return;
    }
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", acceptDownloads: true });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE }).catch((e) => console.log("grantPermissions warning: " + String((e && e.message) || e)));
    for (const fn of [check1, check2, check3, check4, check5, check6, check10, check11, check12, check13, check14]) {
      try {
        await fn(context);
      } catch (e) {
        record("fatal." + fn.name, "Unhandled error in " + fn.name, false, String((e && e.stack) || e));
        defect("Unhandled error in " + fn.name, { error: String((e && e.stack) || e) });
      }
    }
    await context.close().catch(() => {});
    await visualPass(browser);
    check8();
    results.finishedAt = new Date().toISOString();
    results.passCount = results.checks.filter((c) => c.pass).length;
    results.failCount = results.checks.filter((c) => !c.pass).length;
    fs.writeFileSync(path.join(SHOTS, "qa-results-2026-12-18.json"), jsonAscii(results), "utf8");
    console.log("\nSUMMARY pass=" + results.passCount + " fail=" + results.failCount + " defects=" + results.defects.length + " screenshots=" + results.screenshots.length);
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch((e) => {
  console.error("FATAL", e);
  try {
    fs.writeFileSync(path.join(SHOTS, "qa-results-2026-12-18.json"), jsonAscii(results), "utf8");
  } catch {}
  process.exit(1);
});

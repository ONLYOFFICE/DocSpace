#!/usr/bin/env node
/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// On-demand Bugzilla bug tool (read-only fetch + attachment download).
//
// This file is committed and MUST stay free of personal/secret data. All
// per-user configuration lives outside version control (see lib.mjs):
//   - host, default assignee, keychain service, attachment dir:
//       ~/.config/docspace-bugzilla/config.local.json  (or $BZ_HOME; see config.example.json)
//       or env: BZ_HOST, BZ_ASSIGNED, BZ_KEYCHAIN_SERVICE, BZ_ATTACH_DIR
//   - API key (secret): env BZ_API_KEY, or macOS Keychain under the configured
//       service (default "bugzilla"):
//       security add-generic-password -s <service> -a "$USER" -w '<key>'
//
// Usage:
//   node bz.mjs                              # open bugs assigned to the default user
//   node bz.mjs --assigned foo@bar.com
//   node bz.mjs --product "DocSpace" --component "Files"
//   node bz.mjs --status NEW,CONFIRMED,REOPENED,ASSIGNED
//   node bz.mjs --changed-since 2026-07-01
//   node bz.mjs --url "<buglist.cgi saved-search URL>"
//   node bz.mjs --show 123,456 [--dump-attachments]   # full detail per bug
//   node bz.mjs --limit 50 --json

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ATTACH_DIR,
  DEFAULT_ASSIGNED,
  HOST,
  bzGet,
  decodeEntities,
  fmtDate,
  parseArgs,
  requireAuth,
} from "./lib.mjs";

// Turn a buglist.cgi / query.cgi saved-search URL into REST search params.
function paramsFromSavedSearch(url) {
  const u = new URL(url);
  const p = new URLSearchParams();
  for (const [k, v] of u.searchParams.entries()) {
    if (["list_id", "query_format", "known_name"].includes(k)) continue;
    p.append(k, v);
  }
  return p;
}

function buildSearch(args) {
  const p = args.url ? paramsFromSavedSearch(args.url) : new URLSearchParams();

  if (!args.url) {
    const assigned = args.assigned || DEFAULT_ASSIGNED;
    if (assigned) p.set("assigned_to", assigned);
    // resolution=--- means "unresolved / still open"
    p.set("resolution", args.resolution || "---");
    if (args.product) p.set("product", args.product);
    if (args.component) p.set("component", args.component);
    if (args.status) {
      for (const s of String(args.status).split(",")) p.append("bug_status", s.trim());
    }
    if (args.severity) {
      for (const s of String(args.severity).split(",")) p.append("bug_severity", s.trim());
    }
    if (args["changed-since"]) p.set("last_change_time", args["changed-since"]);
  }

  p.set(
    "include_fields",
    "id,summary,product,component,status,resolution,severity,priority,last_change_time",
  );
  p.set("limit", String(args.limit || 100));
  return p;
}

function truncate(s, n) {
  s = decodeEntities(s);
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function printTable(bugs) {
  if (bugs.length === 0) {
    console.log("No bugs matched the query.");
    return;
  }
  const rows = bugs.map((b) => ({
    id: String(b.id),
    sev: truncate(b.severity || "", 8),
    where: truncate(`${b.product}/${b.component}`, 28),
    status: truncate(b.status || "", 11),
    summary: truncate(b.summary || "", 70),
    changed: fmtDate(b.last_change_time),
  }));
  const w = (k, h) => Math.max(h.length, ...rows.map((r) => r[k].length));
  const cols = [
    ["id", "ID"],
    ["sev", "SEV"],
    ["where", "PRODUCT/COMPONENT"],
    ["status", "STATUS"],
    ["summary", "SUMMARY"],
    ["changed", "CHANGED"],
  ].map(([k, h]) => ({ k, h, w: w(k, h) }));

  const line = (vals) => cols.map((c, i) => vals[i].padEnd(c.w)).join("  ");
  console.log(line(cols.map((c) => c.h)));
  console.log(cols.map((c) => "-".repeat(c.w)).join("  "));
  for (const r of rows) console.log(line(cols.map((c) => r[c.k])));
  console.log(`\n${bugs.length} bug(s). Link: ${HOST}/show_bug.cgi?id=<ID>`);
}

// Download non-obsolete attachment binaries for a bug into ATTACH_DIR/<id>/.
async function dumpAttachments(id, key) {
  const a = await bzGet(`bug/${id}/attachment`, key); // no include_fields -> includes base64 data
  const list = (a.bugs?.[id] || []).filter((x) => !x.is_obsolete);
  if (list.length === 0) return [];
  const dir = path.join(ATTACH_DIR, String(id));
  mkdirSync(dir, { recursive: true });
  const saved = [];
  for (const at of list) {
    if (!at.data) continue;
    const safe = String(at.file_name || `att-${at.id}`).replace(/[^\w.\-]+/g, "_");
    const file = path.join(dir, `${at.id}-${safe}`);
    writeFileSync(file, Buffer.from(at.data, "base64"));
    saved.push({ file, content_type: at.content_type });
  }
  return saved;
}

// Full detail for one or more bug ids: fields + description (comment #0) +
// attachment list + latest comment. With `dump`, also downloads attachment
// binaries locally so an agent can open screenshots / HAR files.
async function showBugs(ids, key, dump = false) {
  for (const id of ids) {
    let b;
    let comments = [];
    let att = [];
    try {
      b = (await bzGet(`bug/${id}`, key)).bugs?.[0];
      const cm = await bzGet(`bug/${id}/comment`, key);
      comments = cm.bugs?.[id]?.comments || [];
      const a = await bzGet(`bug/${id}/attachment`, key, {
        include_fields: "id,file_name,content_type,size,is_obsolete",
      });
      att = a.bugs?.[id] || [];
    } catch (e) {
      console.log(`#${id}: ${e.message}\n`);
      continue;
    }
    if (!b) {
      console.log(`#${id}: not found\n`);
      continue;
    }

    console.log("=".repeat(80));
    console.log(
      `#${b.id}  [${b.severity}/${b.priority}]  ${b.status}${b.resolution ? `/${b.resolution}` : ""}  ${b.product}/${b.component}`,
    );
    console.log(decodeEntities(b.summary));
    console.log(
      `reporter: ${b.creator}  |  assignee: ${b.assigned_to}  |  created: ${fmtDate(b.creation_time)}  |  changed: ${fmtDate(b.last_change_time)}`,
    );
    const env = [b.version, b.platform, b.op_sys].filter((x) => x && x !== "---");
    if (env.length) console.log(`env: ${env.join(" / ")}`);
    if (b.keywords?.length) console.log(`keywords: ${b.keywords.join(", ")}`);
    console.log(`link: ${HOST}/show_bug.cgi?id=${b.id}`);

    console.log("\n--- description ---");
    console.log(decodeEntities(comments[0]?.text || "(empty)").trim());

    if (att.length) {
      console.log("\n--- attachments ---");
      for (const a of att) {
        console.log(
          `  [${a.id}] ${a.file_name} (${a.content_type}, ${a.size ?? "?"}b)${a.is_obsolete ? " [obsolete]" : ""}`,
        );
      }
      if (dump) {
        try {
          const saved = await dumpAttachments(id, key);
          if (saved.length) {
            console.log("\n  downloaded (open these locally):");
            for (const s of saved) console.log(`    ${s.file}  [${s.content_type}]`);
          }
        } catch (e) {
          console.log(`  (attachment download failed: ${e.message})`);
        }
      }
    }
    if (comments.length > 1) {
      const last = comments[comments.length - 1];
      console.log(`\n--- ${comments.length - 1} more comment(s); latest ---`);
      console.log(
        `(${last.creator}, ${fmtDate(last.time)}) ${decodeEntities(last.text).trim().slice(0, 800)}`,
      );
    }
    console.log();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const key = requireAuth();

  if (args.show || args.detail) {
    const ids = String(args.show || args.detail)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await showBugs(ids, key, Boolean(args["dump-attachments"] || args.dump));
    return;
  }

  const params = buildSearch(args);
  params.set("api_key", key);
  const url = `${HOST}/rest/bug?${params.toString()}`;
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));

  if (!res.ok || body.error) {
    console.error(`Bugzilla error [${res.status}]: ${body.message || res.statusText}`);
    process.exit(1);
  }

  const bugs = body.bugs || [];
  if (args.json) {
    console.log(JSON.stringify(bugs, null, 2));
  } else {
    printTable(bugs);
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});

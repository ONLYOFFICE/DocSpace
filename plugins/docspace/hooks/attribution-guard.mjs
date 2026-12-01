/*
 * (c) Copyright Ascensio System SIA 2009-2026
 *
 * This program is a free software product.
 * You can redistribute it and/or modify it under the terms
 * of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
 * Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
 * to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
 * any third-party rights.
 *
 * This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
 * of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
 * the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
 *
 * The  interactive user interfaces in modified source and object code versions of the Program must
 * display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
 *
 * Pursuant to Section 7(b) of the License you must retain the original Product logo when
 * distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
 * trademark law for use of our trademarks.
 *
 * All the Product's GUI elements, including illustrations and icon designs, as well as
 * all the Product's text elements, including the Product's GUI elements, are licensed
 * under the terms of the Creative Commons Attribution-ShareAlike 4.0 International.
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// PreToolUse hook: refuses a shell command that would put AI attribution into
// a commit, a tag, a merge, git notes, a pull request, a PR or issue comment or
// a release (writing skill, references/commits-prs.md). Only the text from the
// writing command on is checked, so reading history or a PR body that contains
// such a line is not blocked. Exit 2 blocks the call and shows stderr to the
// agent; anything else lets it run.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const GIT_GLOBAL_OPTIONS = String.raw`(?:\s+(?:-C\s+(?<dir>"[^"]+"|'[^']+'|\S+)|-c\s+\S+|--[\w-]+(?:=\S+)?|-[pP]))*`;

const WRITES = [
  new RegExp(
    String.raw`\bgit(?:\.exe)?${GIT_GLOBAL_OPTIONS}\s+(?:commit|merge|notes\s+(?:add|append|edit|copy)|tag(?!\s+(?:-l|--list)\b))\b`,
  ),
  /\bgh(?:\.exe)?\s+(?:pr\s+(?:create|edit|comment|merge|review)|issue\s+comment|release\s+(?:create|edit))\b/,
  /\btea(?:\.exe)?\s+(?:(?:pulls?|pr)\s+(?:create|edit|review|approve|reject|merge)|comment|releases?\s+(?:create|edit))\b/,
];

const ATTRIBUTION = [
  /Co-Authored-By:[^\n]*(?:Claude|Anthropic|noreply@anthropic\.com|GPT|Copilot|Gemini)/i,
  /Generated (?:with|by) \[?(?:Claude|ChatGPT|Copilot|Gemini)\b/i,
  /\]\(https?:\/\/claude\.(?:com|ai)\/(?:claude-)?code/i,
  /\u{1F916}/u,
];

const unquote = (s) => s.replace(/^["']|["']$/g, "");

const expandEnv = (s) =>
  s.replace(/\$env:(\w+)|\$\{(\w+)\}|\$(\w+)|%(\w+)%/gi, (whole, a, b, c, d) => process.env[a ?? b ?? c ?? d] ?? whole);

function messageFiles(text, dir) {
  const files = [];
  const re = /(?:^|\s)(?:-F|--file(?:=|\s+)|--body-file(?:=|\s+))\s*("[^"]+"|'[^']+'|\S+)/g;
  for (const m of text.matchAll(re)) {
    const file = expandEnv(unquote(m[1]));
    if (file === "-") continue;
    const candidates = dir ? [resolve(expandEnv(unquote(dir)), file), resolve(file)] : [resolve(file)];
    files.push({ file, found: candidates.find((c) => existsSync(c)) });
  }
  return files;
}

function block(message) {
  console.error(
    `Blocked: ${message} DocSpace repos allow no AI attribution anywhere (docspace:writing, references/commits-prs.md).`,
  );
  process.exit(2);
}

let input = "";
for await (const chunk of process.stdin) input += chunk;

let command = "";
try {
  command = JSON.parse(input)?.tool_input?.command ?? "";
} catch {
  process.exit(0);
}

const write = WRITES.map((re) => re.exec(command)).find(Boolean);
if (!write) process.exit(0);

const text = command.slice(write.index);
const files = messageFiles(text, write.groups?.dir);

const unread = files.find((f) => !f.found);
if (unread)
  block(
    `the message file "${unread.file}" cannot be read to check it for AI attribution - pass it as a literal path.`,
  );

const hit = ATTRIBUTION.map((re) => [text, ...files.map((f) => readFileSync(f.found, "utf8"))].join("\n").match(re)).find(
  Boolean,
);
if (hit) block(`AI attribution ("${hit[0].trim()}") in a commit, tag, PR, comment or release text - remove it and run the command again.`);

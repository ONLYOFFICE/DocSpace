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
// a commit, a tag, a merge or a pull request (writing skill,
// references/commits-prs.md). Exit 2 blocks the call and shows stderr to the
// agent; anything else lets it run.

import { existsSync, readFileSync } from "node:fs";

const WRITES_HISTORY =
  /\bgit\s+(?:-C\s+\S+\s+)?(?:commit|tag|merge|notes)\b|\b(?:gh|tea)\s+(?:pr|pulls?|release)s?\b/;

const ATTRIBUTION = [
  /Co-Authored-By:[^\n]*(?:Claude|Anthropic|noreply@anthropic\.com|GPT|Copilot|Gemini)/i,
  /Generated (?:with|by) \[?(?:Claude|AI|ChatGPT|Copilot)/i,
  /claude\.(?:com|ai)\/(?:claude-)?code/i,
  /\u{1F916}/u,
];

function messageFiles(command) {
  const files = [];
  const re = /(?:^|\s)(?:-F|--file(?:=|\s+)|--body-file(?:=|\s+))\s*("[^"]+"|'[^']+'|\S+)/g;
  for (const m of command.matchAll(re)) files.push(m[1].replace(/^["']|["']$/g, ""));
  return files.filter((f) => f !== "-" && existsSync(f));
}

let input = "";
for await (const chunk of process.stdin) input += chunk;

let command = "";
try {
  command = JSON.parse(input)?.tool_input?.command ?? "";
} catch {
  process.exit(0);
}

if (!WRITES_HISTORY.test(command)) process.exit(0);

const texts = [command, ...messageFiles(command).map((f) => readFileSync(f, "utf8"))];
const hit = ATTRIBUTION.map((re) => texts.join("\n").match(re)).find(Boolean);

if (hit) {
  console.error(
    `Blocked: AI attribution ("${hit[0].trim()}") in a commit, tag, merge or PR text. ` +
      "DocSpace repos allow no AI attribution anywhere (docspace:writing, references/commits-prs.md) - " +
      "remove the line and run the command again.",
  );
  process.exit(2);
}

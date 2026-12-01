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
// a release (writing skill, references/commits-prs.md). Once the command holds
// such a writing command, the whole command is checked, since the text may sit
// in a variable set before it, and so is every message file each writing
// command names. A message file or standard input whose text the hook cannot
// see before the command runs is refused. Reading commands alone are never
// checked. Exit 2 blocks the call and shows stderr to the agent; anything else
// lets it run.

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const QUOTED = String.raw`"[^"]*"|'[^']*'`;
const VALUE = String.raw`(?:${QUOTED}|\S+)`;
const GIT_GLOBAL_OPTIONS = String.raw`(?:\s+(?:-C\s+(?<dir>${VALUE})|-c\s+${VALUE}|--(?:git-dir|work-tree|namespace|exec-path|config-env)\s+${VALUE}|--[\w-]+(?:=\S+)?|-[pP]))*`;
const END = String.raw`(?![\w-])`;

const FILE_FLAGS = ["-F", "--file", "--body-file", "--notes-file", "--note-file"];

const WRITES = [
  {
    re: new RegExp(
      String.raw`\bgit(?:\.exe)?["']?${GIT_GLOBAL_OPTIONS}\s+(?:commit(?:-tree)?|merge|notes(?:\s+--ref(?:=|\s+)\S+)?\s+(?:add|append|edit|copy)|tag(?!\s+(?:-l|--list|--contains|--points-at)${END}))${END}`,
      "gi",
    ),
    flags: [...FILE_FLAGS, "--template", "-t"],
  },
  {
    re: new RegExp(
      String.raw`\bgh(?:\.exe)?["']?\s+(?:pr\s+(?:create|edit|comment|merge|review)|issue\s+comment|release\s+(?:create|edit))${END}`,
      "gi",
    ),
    flags: FILE_FLAGS,
  },
  {
    re: new RegExp(
      String.raw`\btea(?:\.exe)?["']?\s+(?:(?:pulls?|pr)\s+(?:create|edit|review|approve|reject|merge)|comment|releases?\s+(?:create|edit))${END}`,
      "gi",
    ),
    flags: FILE_FLAGS,
  },
];

const ATTRIBUTION = [
  /(?:Co-Authored|Assisted)-By\s*[:=][^\n]*(?:Claude|Anthropic|GPT|Copilot|Gemini)/i,
  /noreply@anthropic\.com/i,
  /Generated (?:with|by|using) \[?(?:Claude|ChatGPT|Copilot|Gemini)\b/i,
  /\]\(https?:\/\/claude\.(?:com|ai)\/(?:claude-)?code/i,
  /\u{1F916}/u,
];

const CD = new RegExp(
  String.raw`(?:^|[;&|\n(])\s*(?:cd|chdir|pushd|Set-Location|Push-Location|sl)\s+(?:-(?:Literal)?Path\s+)?(${VALUE})`,
  "gi",
);
const WRITER = String.raw`(?:>>?|\b(?:Set-Content|Add-Content|Out-File|tee|Tee-Object|cp|mv|copy|move|Copy-Item|Move-Item|cpi|mi)\b)`;
const COPY = /\b(?:cp|mv|copy|move|Copy-Item|Move-Item|cpi|mi)\b/i;

const unquote = (s) => s.replace(/"([^"]*)"|'([^']*)'/g, (whole, a, b) => a ?? b);

const expandEnv = (s) =>
  s.replace(/\$env:(\w+)|\$\{(\w+)\}|\$(\w+)|%(\w+)%/gi, (whole, a, b, c, d) => process.env[a ?? b ?? c ?? d] ?? whole);

const expandPath = (s) => expandEnv(unquote(s)).replace(/^~(?=$|[\\/])/, homedir());

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The writing command alone: up to the first `;`, `|`, `&&` or line break outside quotes.
function segment(command, start) {
  let quote = "";
  for (let i = start; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === ";" || c === "|" || c === "\n" || (c === "&" && command[i + 1] === "&")) return command.slice(start, i);
  }
  return command.slice(start);
}

// The statements of a command: split at `;`, `&&`, `||` and line breaks outside quotes, a pipe kept inside.
function statements(command) {
  const parts = [];
  let quote = "";
  let start = 0;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === ";" || c === "\n" || ((c === "&" || c === "|") && command[i + 1] === c)) {
      parts.push(command.slice(start, i));
      if (c === "&" || c === "|") i++;
      start = i + 1;
    }
  }
  parts.push(command.slice(start));
  return parts;
}

// The directory a writing command runs in: the cwd, moved by every `cd` before it.
function workingDir(before) {
  let dir = process.cwd();
  for (const match of before.matchAll(CD)) dir = resolve(dir, expandPath(match[1]));
  return dir;
}

function flagValues(tokens, flags) {
  const values = [];
  tokens.forEach((token, i) => {
    for (const flag of flags) {
      const value =
        token === flag
          ? tokens[i + 1]
          : token.startsWith(`${flag}=`)
            ? token.slice(flag.length + 1)
            : !flag.startsWith("--") && token.startsWith(flag)
              ? token.slice(flag.length)
              : undefined;
      if (value === undefined) continue;
      values.push(value);
      break;
    }
  });
  return values;
}

function messageTexts(command, write, flags) {
  const before = command.slice(0, write.index);
  const rest = segment(command, write.index + write[0].length);
  const values = flagValues(rest.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? [], flags);
  const template = write[0].match(/commit\.template=("[^"]*"|'[^']*'|[^\s"']+)/i);
  if (template) values.push(template[1]);

  const earlier = statements(before);
  const cwd = workingDir(before);
  const dir = write.groups?.dir ? resolve(cwd, expandPath(write.groups.dir)) : cwd;
  const texts = [];
  for (const value of values) {
    const name = unquote(value);
    if (name === "-") {
      // Standard input is seen only when a heredoc or a here-string in the command feeds it.
      if (!rest.includes("<<") && !/(?:<<|@['"][\s\S]*['"]@)[^|]*\|\s*$/.test(earlier.at(-1)))
        block("the message on standard input cannot be checked for AI attribution - pass it in a heredoc, a here-string or a message file.");
      continue;
    }
    // A file the same command writes from a heredoc or a here-string carries its text in the command itself.
    const writers = earlier.filter((s) =>
      new RegExp(String.raw`${WRITER}[^|]*?["']?${escape(name)}["']?(?![^\s;&|)])`, "i").test(s),
    );
    if (writers.length) {
      if (writers.every((s) => /<<|@['"]/.test(s) && !COPY.test(s))) continue;
      block(`the command writes the message file "${name}" before using it, so its text cannot be checked for AI attribution - write the file in a separate command first.`);
    }
    const file = resolve(dir, expandPath(value));
    if (!existsSync(file))
      block(`the message file "${file}" cannot be read to check it for AI attribution - pass it as a literal path.`);
    try {
      texts.push(readFileSync(file, "utf8"));
    } catch (error) {
      block(`the message file "${file}" cannot be read to check it for AI attribution (${error.code ?? error.message}).`);
    }
  }
  return texts;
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
  // A line continuation (`\` or a backtick before the line break) joins the lines it splits.
  command = (JSON.parse(input)?.tool_input?.command ?? "").replace(/[\\`]\r?\n/g, " ");
} catch {
  process.exit(0);
}

const writes = WRITES.flatMap(({ re, flags }) => [...command.matchAll(re)].map((match) => ({ match, flags })));
if (!writes.length) process.exit(0);

const texts = [command];
for (const { match, flags } of writes) texts.push(...messageTexts(command, match, flags));

const hit = ATTRIBUTION.map((re) => texts.join("\n").match(re)).find(Boolean);
if (hit)
  block(`AI attribution ("${hit[0].trim()}") in a commit, tag, PR, comment or release text - remove it and run the command again.`);

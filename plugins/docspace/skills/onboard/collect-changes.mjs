#!/usr/bin/env node
/**
 * Collect the raw material for an onboarding "what changed" page: everything
 * that happened to a feature area between the last release (merge-base with
 * a base ref, default origin/master) and the current working tree.
 *
 * Deliberately dumb: gathers and prints, never judges. Deciding which changes
 * are substantial is the caller's job.
 *
 * Usage (from the root of the repo the area lives in):
 *   node ${CLAUDE_SKILL_DIR}/collect-changes.mjs [flags] <pathspec>...
 *
 * Positional pathspecs scope the repo's commit log and working-tree scan.
 *
 * Flags:
 *   --base <ref>          base ref to diff against (default: origin/master)
 *   --locales <path,...>  en locale JSON files to key-diff (repeatable)
 *   --key-filter <regex>  only report locale keys whose path or value matches
 *                         (case-insensitive); useful for huge namespaces
 *   --shots <path,...>    screenshot baseline dirs (repeatable; default:
 *                         packages/client/__tests__/screenshots when the repo
 *                         has it, otherwise the section is skipped)
 *   --uikit <path,...>    pathspecs inside the ui-kit clone to scope its log
 *                         (repeatable; default: the whole clone)
 *   --uikit-src <path>    the docspace-ui-kit-react clone; default resolution
 *                         is in the client's .claude/scripts/ui-kit/locate.mjs
 *   --deep <path,...>     print the full base->worktree diff of these
 *                         paths (capped per path) for close reading
 *
 * The BASE STATE (locales, screenshots, ui-kit version, hotspots) is read
 * from the base ref's tip - what that release actually holds - while the
 * commit list walks merge-base..HEAD (the work new on this side). Pick the
 * base as the state users actually run (a release tag, origin/master), not
 * a staging branch that may already carry the next release's features.
 *
 * Output: markdown on stdout — base info, scoped commits, hotspots (most
 * churned files; READ THEIR DIFFS before judging what changed), uncommitted
 * changes, locale key delta (added/removed/changed), screenshot baseline
 * delta, deep diffs, and the ui-kit range. ui-kit is a separate repository
 * consumed here as a package (an npm release, or a local tarball while an
 * unpublished build is tried), so its range comes from a clone on disk (found
 * by the client's .claude/scripts/ui-kit/locate.mjs) and is walked against the
 * same base ref name there - the two repositories mirror branch names. Without
 * a clone, or outside the client repo, the section is skipped with a note,
 * never guessed.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path, { posix } from "node:path";
import { pathToFileURL } from "node:url";

const LOCATE = path.resolve(".claude/scripts/ui-kit/locate.mjs");

const LIST_CAP = 200;

const args = process.argv.slice(2);
const paths = [];
const localeFiles = [];
const uikitPaths = [];
const deepPaths = [];
let base = "origin/master";
let keyFilter = null;
let uikitSrc;
const shots = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const value = () => {
    const v = args[++i];
    if (v === undefined || v.startsWith("--")) fail(`${a} needs a value`);
    return v;
  };
  if (a === "--base") base = value();
  else if (a === "--locales") localeFiles.push(...value().split(","));
  else if (a === "--key-filter") keyFilter = new RegExp(value(), "i");
  else if (a === "--shots") shots.push(...value().split(","));
  else if (a === "--uikit") uikitPaths.push(...value().split(","));
  else if (a === "--uikit-src") uikitSrc = value();
  else if (a === "--deep") deepPaths.push(...value().split(","));
  else if (a.startsWith("--")) fail(`Unknown flag: ${a}`);
  else paths.push(a);
}

if (paths.length === 0) fail("At least one pathspec is required.");

function fail(msg) {
  console.error(msg);
  process.exit(2);
}

function git(argv, opts = {}) {
  try {
    return execFileSync("git", argv, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      ...opts,
    }).trimEnd();
  } catch (e) {
    if (opts.allowFail) return null;
    fail(`git ${argv.join(" ")} failed:\n${e.stderr || e.message}`);
  }
}

function section(title) {
  console.log(`\n## ${title}\n`);
}

function capped(list, render) {
  list.slice(0, LIST_CAP).forEach((x) => console.log(render(x)));
  if (list.length > LIST_CAP)
    console.log(`... and ${list.length - LIST_CAP} more`);
}

// --- base info ---------------------------------------------------------

const mergeBase = git(["merge-base", base, "HEAD"]);
const baseTip = git(["rev-parse", base]);
const head = git(["rev-parse", "--short", "HEAD"]);
const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
const mbDate = git(["show", "-s", "--format=%ad", "--date=short", mergeBase]);
const baseDate = git(["show", "-s", "--format=%ad", "--date=short", baseTip]);

console.log(`# Change digest: ${base} -> ${branch} (working tree)`);
console.log(`\n- base state: \`${base}\` tip = \`${baseTip.slice(0, 11)}\` (${baseDate}) — locales, screenshots, ui-kit version and hotspots compare against THIS`);
console.log(`- merge-base with HEAD: \`${mergeBase.slice(0, 11)}\` (${mbDate}) — the commit list walks from here`);
if (baseTip !== mergeBase)
  console.log(`- NOTE: the base tip is not the merge-base — the base line has its own commits; state diffs may include their reversals`);
console.log(`- head: \`${head}\` on \`${branch}\``);
console.log(`- scope: ${paths.join(", ")}`);

// --- commits ------------------------------------------------------------

section("Commits in range (no merges)");
const log = git([
  "log",
  "--no-merges",
  "--date=short",
  "--pretty=%h|%ad|%s",
  `${mergeBase}..HEAD`,
  "--",
  ...paths,
]);
if (log) {
  const lines = log.split("\n");
  console.log(`${lines.length} commits, newest first:\n`);
  capped(lines, (l) => {
    const [h, d, ...s] = l.split("|");
    return `- \`${h}\` ${d} ${s.join("|")}`;
  });
} else {
  console.log("(none)");
}

// --- hotspots -------------------------------------------------------------

function hotspots(numstatText, label) {
  section(`Hotspots: ${label}`);
  if (!numstatText) {
    console.log("(no changes)");
    return;
  }
  const rows = numstatText
    .split("\n")
    .map((l) => {
      const [add, del, ...p] = l.split("\t");
      return { churn: (+add || 0) + (+del || 0), add, del, path: p.join("\t") };
    })
    .filter((r) => r.churn > 0)
    .sort((a, b) => b.churn - a.churn)
    .slice(0, 20);
  console.log("Most-churned files vs the base tip. READ THESE DIFFS before deciding what changed - core-flow rewrites (a payment rail, a guard) rarely surface in commit subjects or locale keys.\n");
  rows.forEach((r) => console.log(`- ${r.path} (+${r.add} / -${r.del})`));
}

hotspots(
  git(["diff", "--numstat", baseTip, "--", ...paths], { allowFail: true }),
  "repo scope",
);

// --- uncommitted --------------------------------------------------------

section("Uncommitted working-tree changes");
const status = git(["status", "--porcelain", "--", ...paths]);
console.log(status || "(none)");

// --- locale key delta ----------------------------------------------------

function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

function parseJson(text, label) {
  if (text == null) return {};
  try {
    return JSON.parse(text);
  } catch {
    fail(`Cannot parse JSON: ${label}`);
  }
}

if (localeFiles.length) {
  section("Locale key delta (en)");
  for (const file of localeFiles) {
    const before = flatten(
      parseJson(git(["show", `${baseTip}:${file}`], { allowFail: true }), `${base}:${file}`),
    );
    const after = flatten(
      existsSync(file) ? parseJson(readFileSync(file, "utf8"), file) : {},
    );
    const match = (k, ...vals) =>
      !keyFilter || keyFilter.test(k) || vals.some((v) => keyFilter.test(v));

    const added = Object.keys(after).filter((k) => !(k in before) && match(k, after[k]));
    const removed = Object.keys(before).filter((k) => !(k in after) && match(k, before[k]));
    const changed = Object.keys(after).filter(
      (k) => k in before && before[k] !== after[k] && match(k, before[k], after[k]),
    );

    console.log(`### ${file}`);
    if (!added.length && !removed.length && !changed.length) {
      console.log(keyFilter ? "(no matching delta)" : "(no delta)");
      continue;
    }
    if (added.length) {
      console.log(`\nAdded (${added.length}):`);
      capped(added, (k) => `- ${k} = "${after[k]}"`);
    }
    if (removed.length) {
      console.log(`\nRemoved (${removed.length}):`);
      capped(removed, (k) => `- ${k} (was "${before[k]}")`);
    }
    if (changed.length) {
      console.log(`\nChanged (${changed.length}):`);
      capped(changed, (k) => `- ${k}: "${before[k]}" -> "${after[k]}"`);
    }
    console.log("");
  }
}

// --- screenshot baselines -------------------------------------------------

section("Screenshot baseline delta");
if (shots.length === 0 && existsSync("packages/client/__tests__/screenshots"))
  shots.push("packages/client/__tests__/screenshots");
const shotDiff = shots.length ? git(["diff", "--name-status", baseTip, "--", ...shots]) : null;
if (!shots.length) {
  console.log("(no baseline folder in this repo - pass --shots to compare one)");
} else if (shotDiff) {
  const rows = shotDiff.split("\n").map((l) => {
    const [st, ...p] = l.split("\t");
    return { st: st[0], path: p.join("\t") };
  });
  const byStatus = { A: "added", M: "modified", D: "deleted", R: "renamed" };
  for (const [st, label] of Object.entries(byStatus)) {
    const group = rows.filter((r) => r.st === st);
    if (!group.length) continue;
    console.log(`\n${label} (${group.length}):`);
    const strip = (p) => {
      const hit = shots.find((s) => p.startsWith(`${s}/`));
      return hit ? p.slice(hit.length + 1) : p;
    };
    capped(group, (r) => `- ${strip(r.path)}`);
  }
  console.log(
    "\nA modified baseline's before-image: `git show <base>:<path>`; added baselines have no before-image in git.",
  );
} else {
  console.log("(no baseline changes)");
}

// --- deep diffs -------------------------------------------------------------

if (deepPaths.length) {
  section("Deep diffs (base tip -> working tree)");
  const PER_PATH_CAP = 400;
  for (const p of deepPaths) {
    console.log(`### ${p}\n`);
    const d = git(["diff", baseTip, "--", p], { allowFail: true });
    if (!d) {
      console.log("(no diff)");
      continue;
    }
    const lines = d.split("\n");
    console.log("```diff");
    console.log(lines.slice(0, PER_PATH_CAP).join("\n"));
    if (lines.length > PER_PATH_CAP)
      console.log(`... ${lines.length - PER_PATH_CAP} more lines - narrow the path or read it with git directly`);
    console.log("```\n");
  }
}

// --- ui-kit (separate repository) ------------------------------------------

section("ui-kit (separate repository, consumed as a package)");

if (!existsSync(LOCATE)) {
  console.log("Not the client repo (no .claude/scripts/ui-kit/locate.mjs) - ui-kit section skipped.");
  process.exit(0);
}
const { statusLines, uiKitStatus } = await import(pathToFileURL(LOCATE).href);

// The client's manifest says how ui-kit is consumed: an npm range, or
// `file:../../<name>.tgz` while an unpublished build is tried.
const UIKIT = "@onlyoffice/apps-ui-kit";
const MANIFEST_DIR = "packages/client";
const MANIFEST = `${MANIFEST_DIR}/package.json`;

function specOf(text) {
  try {
    const pkg = JSON.parse(text);
    return pkg.dependencies?.[UIKIT] ?? pkg.devDependencies?.[UIKIT] ?? null;
  } catch {
    return null;
  }
}

/** Repo-relative tarball path of a `file:` specifier, null for an npm range. */
const tarballOf = (spec) =>
  spec?.startsWith("file:") ? posix.normalize(posix.join(MANIFEST_DIR, spec.slice(5))) : null;

function tarballVersion(bytes) {
  if (!bytes) return null;
  try {
    const pkg = execFileSync("tar", ["-xOf", "-", "package/package.json"], {
      input: bytes,
      encoding: "utf8",
    });
    return JSON.parse(pkg).version ?? null;
  } catch {
    return null;
  }
}

function baseBytes(path) {
  try {
    // Silent when the base has no such file (a pre-split master).
    return execFileSync("git", ["show", `${baseTip}:${path}`], {
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

function installedVersion() {
  try {
    return JSON.parse(readFileSync(`${MANIFEST_DIR}/node_modules/${UIKIT}/package.json`, "utf8")).version ?? null;
  } catch {
    return null;
  }
}

function fmtVersion(spec, version) {
  if (!spec) return "(none - the manifest does not name ui-kit there)";
  if (!spec.startsWith("file:")) return version ? `\`${version}\` (npm \`${spec}\`)` : `npm \`${spec}\``;
  return version ? `\`${version}\` (local tarball)` : "local tarball, version unknown";
}

const baseSpec = specOf(baseBytes(MANIFEST)?.toString("utf8") ?? "");
const baseTar = tarballOf(baseSpec);
const nowSpec = existsSync(MANIFEST) ? specOf(readFileSync(MANIFEST, "utf8")) : null;
const nowTar = tarballOf(nowSpec);
console.log(
  `- ui-kit version: at base ${fmtVersion(baseSpec, baseTar ? tarballVersion(baseBytes(baseTar)) : null)}, now ${fmtVersion(
    nowSpec,
    nowTar ? tarballVersion(existsSync(nowTar) ? readFileSync(nowTar) : null) : installedVersion(),
  )} - informational only; a tarball's version is not bumped per change, so the range below comes from the clone`,
);

const uk = uiKitStatus({ explicit: uikitSrc });
if (uk.error) {
  console.log(`\n${uk.error}\n\nui-kit section skipped - this digest covers the client only.`);
} else {
  const ukGit = (argv, opts) => git(["-C", uk.path, ...argv], opts);
  // The same lines `locate.mjs --status` prints; a MISMATCH is the skill's cue to ask.
  statusLines(uk).forEach((l) => console.log(`- ${l}`));
  const ukBaseTip = ukGit(["rev-parse", "--verify", "--quiet", `${base}^{commit}`], { allowFail: true });
  if (!ukBaseTip) {
    console.log(
      `\nBase ref \`${base}\` does not exist in the clone - fetch it there, or pass a --base both repositories have. ui-kit section skipped.`,
    );
  } else {
    const ukMergeBase = ukGit(["merge-base", base, "HEAD"]);
    const ukHead = ukGit(["rev-parse", "--short", "HEAD"]);
    const ukBranch = ukGit(["rev-parse", "--abbrev-ref", "HEAD"]);
    console.log(
      `- base state: \`${base}\` tip = \`${ukBaseTip.slice(0, 11)}\`; merge-base with HEAD: \`${ukMergeBase.slice(0, 11)}\`; head: \`${ukHead}\` on \`${ukBranch}\``,
    );
    const scope = uikitPaths.length ? uikitPaths : ["."];
    const ukLog = ukGit([
      "log",
      "--no-merges",
      "--date=short",
      "--pretty=%h|%ad|%s",
      `${ukMergeBase}..HEAD`,
      "--",
      ...scope,
    ]);
    if (ukLog) {
      const lines = ukLog.split("\n");
      console.log(`\n${lines.length} ui-kit commits in range, newest first:\n`);
      capped(lines, (l) => {
        const [h, d, ...t] = l.split("|");
        return `- \`${h}\` ${d} ${t.join("|")}`;
      });
    } else {
      console.log("\n(no ui-kit commits touch the given paths)");
    }
    hotspots(ukGit(["diff", "--numstat", ukBaseTip, "--", ...scope], { allowFail: true }), "ui-kit scope");
    const ukStatus = ukGit(["status", "--porcelain", "--", ...scope]);
    if (ukStatus) {
      console.log("\nUncommitted in the ui-kit clone:");
      console.log(ukStatus);
    }
  }
}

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

// The OpenSpec CLI writes its skills for /opsx:* commands, which the plugin
// does not ship. Rewrites every /opsx:<workflow> in the generated skills to the
// plugin skill that runs it. Run after copying a fresh set into skills/.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = {
  propose: "openspec-propose",
  explore: "openspec-explore",
  apply: "openspec-apply-change",
  update: "openspec-update-change",
  sync: "openspec-sync-specs",
  archive: "openspec-archive-change",
  new: "openspec-new-change",
  continue: "openspec-continue-change",
  verify: "openspec-verify-change",
  onboard: "openspec-onboard",
};

const skillsDir =
  process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "skills");

let unknown = 0;
for (const dir of readdirSync(skillsDir).filter((d) => d.startsWith("openspec-"))) {
  const file = join(skillsDir, dir, "SKILL.md");
  const text = readFileSync(file, "utf8");
  const next = text.replace(/\/opsx:([\w-]+)/g, (whole, workflow) => {
    if (SKILL[workflow]) return `/docspace:${SKILL[workflow]}`;
    console.error(`${dir}: no plugin skill for ${whole}`);
    unknown++;
    return whole;
  });
  if (next !== text) writeFileSync(file, next);
}
process.exit(unknown ? 1 : 0);

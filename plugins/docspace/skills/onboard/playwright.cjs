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

// Playwright for the headless checks comes from the DocSpace client checkout:
// the working directory itself, or the `client` folder of the super-repo above
// it. DOCSPACE_CLIENT_ROOT overrides the search.

const { existsSync } = require("node:fs");
const { dirname, join, resolve } = require("node:path");

const MODULE = "packages/client/node_modules/@playwright/test";

function clientRoot() {
  if (process.env.DOCSPACE_CLIENT_ROOT) return resolve(process.env.DOCSPACE_CLIENT_ROOT);
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    if (existsSync(join(dir, MODULE))) return dir;
    if (existsSync(join(dir, "client", MODULE))) return join(dir, "client");
    if (dirname(dir) === dir) {
      console.error(
        "Playwright not found: no DocSpace client checkout with installed dependencies above the working directory. Set DOCSPACE_CLIENT_ROOT.",
      );
      process.exit(2);
    }
  }
}

module.exports = require(join(clientRoot(), MODULE));

/*
 * Paper.js - The Swiss Army Knife of Vector Graphics Scripting.
 * http://paperjs.org/
 *
 * Copyright (c) 2011 - 2020, Jürg Lehni & Jonathan Puckey
 * http://juerglehni.com/ & https://puckey.studio/
 *
 * Distributed under the MIT license. See LICENSE file for details.
 */

import path from 'node:path'
import { createRequire } from 'node:module'
import { buildFromSources } from '../build.mjs'

const require = createRequire(import.meta.url)

// Resolve `paper` in tests to the library built from the sources on the fly,
// so test runs always reflect the current state of src/. On Node, the built
// bundle's CommonJS export is the PaperScope (see dist/paper-full.js).
export function paperPlugin() {
  const virtualId = 'virtual:paper'
  const resolvedId = '\0' + virtualId
  let source = null

  return {
    name: 'paper',
    enforce: 'pre',

    resolveId(id) {
      if (id === 'paper' || id === virtualId) return resolvedId
      return null
    },

    load(id) {
      if (id !== resolvedId) return null
      if (source == null) {
        const options = require('../gulp/utils/options.js')
        const { code } = buildFromSources({
          ...options,
          paperScript: true,
          hosted: true,
          load: true,
          version: options.version + '-load'
        })
        // The bundle resolves its Node emulation layer relative to dist/node;
        // rewrite those requires to the sources so no dist build is needed
        // for the tests:
        const nodeDir = path.resolve('src/node')
        source = code.replace(
          /require\((['"])\.\/node\/([^'"]+)\1\)/g,
          (match, quote, file) => `require(${quote}${nodeDir}/${file}${quote})`
        )
      }
      return {
        code: source,
        moduleSideEffects: true
      }
    }
  }
}

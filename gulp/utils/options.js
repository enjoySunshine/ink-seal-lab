/*
 * Paper.js - The Swiss Army Knife of Vector Graphics Scripting.
 * http://paperjs.org/
 *
 * Copyright (c) 2011 - 2020, Jürg Lehni & Jonathan Puckey
 * http://juerglehni.com/ & https://puckey.studio/
 *
 * Distributed under the MIT license. See LICENSE file for details.
 */

// Minimal options module for build.mjs, mirroring src/options.js.

const version = '0.17.0'

const __options = {
  version,
  load: false,
  parser: 'acorn',
  svg: true,
  booleanOperations: true,
  nativeContains: false,
  paperScript: true,
  hosted: false
}

module.exports = __options

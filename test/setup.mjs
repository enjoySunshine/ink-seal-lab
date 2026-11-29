/*
 * Paper.js - The Swiss Army Knife of Vector Graphics Scripting.
 * http://paperjs.org/
 *
 * Copyright (c) 2011 - 2020, Jürg Lehni & Jonathan Puckey
 * http://juerglehni.com/ & https://puckey.studio/
 *
 * Distributed under the MIT license. See LICENSE file for details.
 */

// Tests load their assets relative to test/, which only child processes can
// change into (see vitest.config.mjs, the node project uses `pool: 'forks'`):
process.chdir(import.meta.dirname)

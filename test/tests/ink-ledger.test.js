/*
 * Ink-seal-lab: the ink ledger (账) must match the seal face (章面).
 *
 * A seal face is a set of contours inside one 30x30 frame:
 * - the outer frame, solid:           30x30 = 900
 * - a square hole cut into the middle (no solid ink there)
 * - a separate solid block stamped beside the ring, not overlapping it
 *
 * paper.js geometry:
 * - Path#area is a *signed* area: a contour and its reverse() have areas that
 *   are the negation of each other ("direction" / 方向).
 * - CompoundPath#area is the signed sum of the areas of its children.
 *
 * So a contour drawn in the same direction as the frame adds its area, and a
 * reversed contour subtracts it — exactly the two ways the ledger can be made
 * to agree with the solid ink actually on the face.
 */

import { beforeEach, describe, expect, it } from 'vitest'
import paper from 'paper'

const FRAME = 30
const FRAME_AREA = FRAME * FRAME // 900
const SIDE = 10
const SIDE_AREA = SIDE * SIDE // 100, stamped beside the ring
const BOTTLE_START = 2000

// Signed-area sums carry tiny float errors (e.g. 100.00000000000006).
function areaOf(item) {
  return Math.round(item.area)
}

// --- Seal construction -------------------------------------------------------

// The old seal: one solid 30x30 block, no cut-outs.
function createOldSeal() {
  return new paper.Path.Rectangle({ point: [0, 0], size: [FRAME, FRAME] })
}

// The new seal: the 30x30 frame, a centered `hole`x`hole` cut-out, and the
// 10x10 block beside it. All three contours start out in the same direction.
// `reverseHole` / `reverseSide` flip the direction ("转成反方向").
// The returned CompoundPath tags its hole contour on `.hole` so the helpers
// do not have to guess which child is the cut-out.
function createNewSeal(hole, {
  reverseHole = false,
  reverseSide = false
} = {}) {
  const offset = (FRAME - hole) / 2
  const frame = new paper.Path.Rectangle({
    point: [0, 0],
    size: [FRAME, FRAME]
  })
  const holePath = new paper.Path.Rectangle({
    point: [offset, offset],
    size: [hole, hole]
  })
  // Beside the ring: far enough out that it never overlaps the frame.
  const side = new paper.Path.Rectangle({
    point: [FRAME + SIDE, FRAME + SIDE],
    size: [SIDE, SIDE]
  })
  if (reverseHole) holePath.reverse()
  if (reverseSide) side.reverse()
  const seal = new paper.CompoundPath({ children: [frame, holePath, side] })
  seal.frame = frame
  seal.hole = holePath
  seal.side = side
  return seal
}

// Solid ink physically on the face: the frame, minus the real cut-out area,
// plus the side block. Independent of contour direction, always non-negative.
// `realHoleSize` covers the stale-ledger case where the hole contour no longer
// matches the area actually cut out of the face.
function solidInk(seal, realHoleSize = null) {
  const holeArea =
    realHoleSize != null
      ? realHoleSize * realHoleSize
      : Math.abs(areaOf(seal.hole))
  return (
    Math.abs(areaOf(seal.frame)) -
    holeArea +
    Math.abs(areaOf(seal.side))
  )
}

// --- The ledger --------------------------------------------------------------

// Ledger rule A — direction only: charge the signed sum of the three
// contours. A reversed hole returns its ink, the side block still charges.
function chargeByDirection(seal) {
  return areaOf(seal)
}

// Ledger rule B — direction untouched, face-based bookkeeping: the three
// contours are all positive in the sum, and the (still positive) hole is
// subtracted twice, once because it is empty on the face and once to undo the
// ink the raw sum wrongly charged for it.
function chargeByFace(seal) {
  const [frame, hole, side] = seal.children
  const rawSum = (
    Math.abs(areaOf(frame)) +
    Math.abs(areaOf(hole)) +
    Math.abs(areaOf(side))
  )
  return rawSum - 2 * Math.abs(areaOf(hole))
}

// Run a bottle of ink through a sequence of charges, keeping a record of the
// level after every charge.
function settleBottle(initial, charges) {
  const levels = [initial]
  for (const charge of charges) levels.push(levels.at(-1) - charge)
  return levels
}

// --- Tests -------------------------------------------------------------------

describe('ink ledger against the seal face', () => {
  beforeEach(() => {
    paper.setup(new paper.Size(200, 200))
  })

  it('keeps the old seal at 900 on both the face and the ledger', () => {
    const oldSeal = createOldSeal()
    expect(areaOf(oldSeal)).toBe(900)
    // The old seal is one solid block: it never enters the direction scheme.
    expect(oldSeal.clockwise).toBe(true)
    expect(areaOf(oldSeal)).toBe(FRAME_AREA)
  })

  it('counts 856 solid cells on the new 12x12-hole seal face', () => {
    const seal = createNewSeal(12)
    const holeArea = 12 * 12 // 144
    expect(seal.children).toHaveLength(3)
    expect(solidInk(seal)).toBe(FRAME_AREA - holeArea + SIDE_AREA) // 856
  })

  it('charges 1144 when all three contours run in the same direction', () => {
    // The broken ledger treats every contour, including the empty hole, as
    // ink to deduct: 900 + 144 + 100 = 1144.
    const seal = createNewSeal(12)
    expect(seal.children.every(child => child.clockwise)).toBe(true)
    expect(chargeByDirection(seal)).toBe(1144)
    expect(chargeByFace(seal)).toBe(856)
    // 1144 exceeds the 856 of real ink by twice the hole.
    expect(1144 - solidInk(seal)).toBe(2 * 144)
  })

  it('matches the face at 856 when only the hole direction is reversed', () => {
    const seal = createNewSeal(12, { reverseHole: true })
    // 900 - 144 + 100 = 856, signed sum and solid ink agree.
    expect(chargeByDirection(seal)).toBe(856)
    expect(solidInk(seal)).toBe(856)
    expect(seal.children[1].clockwise).toBe(false)
  })

  it('matches the face at 856 with directions untouched, face-based ledger', () => {
    const seal = createNewSeal(12)
    // 1144 - 2 * 144 = 856.
    expect(chargeByFace(seal)).toBe(856)
    expect(solidInk(seal)).toBe(856)
    expect(seal.children.every(child => child.clockwise)).toBe(true)
  })

  it('double-corrects to 568 when both rules are applied together', () => {
    // The reversed direction already returns the 144, then the face-based
    // rule subtracts the hole twice more: 856 - 288 = 568.
    const seal = createNewSeal(12, { reverseHole: true })
    const [, hole] = seal.children
    const overCorrected = chargeByDirection(seal) - 2 * Math.abs(areaOf(hole))
    expect(overCorrected).toBe(568)
  })

  it('never lets a real charge drive the bottle negative', () => {
    // Start 2000, old seal 900 first, then the new seal charged by face ink.
    const correct = settleBottle(BOTTLE_START, [900, 856])
    expect(correct).toEqual([2000, 1100, 244])
    expect(correct.at(-1)).toBeGreaterThanOrEqual(0)

    // The broken ledger ends 44 below zero: a negative entry the face never
    // earned, because the face did not carry that much ink.
    const broken = settleBottle(BOTTLE_START, [900, 1144])
    expect(broken).toEqual([2000, 1100, -44])
    expect(broken.at(-1)).toBeLessThan(0)

    // Charging only the new seal from a fresh bottle:
    expect(settleBottle(BOTTLE_START, [856])).toEqual([2000, 1144])
    expect(settleBottle(BOTTLE_START, [1144])).toEqual([2000, 856])
  })

  it('keeps the side block charging when just the hole is reversed', () => {
    const seal = createNewSeal(12, { reverseHole: true })
    const [, , side] = seal.children
    expect(areaOf(side)).toBe(100)
    expect(chargeByDirection(seal)).toBe(856)
  })

  it('returns the side block too when it is also reversed: 656, not 756', () => {
    // Reversing the side block turns its +100 into -100:
    // 900 - 144 - 100 = 656.
    const seal = createNewSeal(12, { reverseHole: true, reverseSide: true })
    expect(chargeByDirection(seal)).toBe(656)
    // The face itself still carries the 100 solid cells.
    expect(solidInk(seal)).toBe(856)
    // 756 would have subtracted the side block twice (856 already includes it).
    expect(856 - SIDE_AREA).toBe(756)
    expect(chargeByDirection(seal)).not.toBe(756)
  })

  it('grows the discrepancy when the hole grows to 16x16', () => {
    const bigHole = createNewSeal(16)
    const bigHoleArea = 16 * 16 // 256, still inside the 30x30 frame
    // Face ink shrinks: 900 - 256 + 100 = 744.
    expect(solidInk(bigHole)).toBe(744)
    // The all-positive ledger instead grows: 900 + 256 + 100 = 1256.
    expect(chargeByDirection(bigHole)).toBe(1256)
    expect(1256 - 744).toBe(2 * bigHoleArea)
  })

  it('must follow the hole to 256 for the direction rule to stay correct', () => {
    // A ledger still returning the old 144 stays at 900 - 144 + 100 = 856 and
    // disagrees with the 744 face. Emulate it by replacing the grown 16x16
    // hole with a reversed 12x12 contour: the direction rule refunds 144,
    // while the face really lost 256.
    const seal = createNewSeal(16)
    seal.hole.remove()
    const staleHole = new paper.Path.Rectangle({
      point: [9, 9],
      size: [12, 12]
    })
    staleHole.reverse()
    seal.addChild(staleHole)
    seal.hole = staleHole
    const stale = chargeByDirection(seal)
    expect(stale).toBe(856)
    expect(solidInk(seal, 16)).toBe(744)
    expect(stale).not.toBe(solidInk(seal, 16))

    // Reversing the resized hole returns 256; the books meet the face at 744.
    const corrected = createNewSeal(16, { reverseHole: true })
    expect(chargeByDirection(corrected)).toBe(744)
    expect(solidInk(corrected)).toBe(744)

    // The face-based rule tracks the hole automatically, no re-counting needed.
    expect(chargeByFace(createNewSeal(16))).toBe(744)
  })
})

describe('the three recorded bottle levels', () => {
  beforeEach(() => {
    paper.setup(new paper.Size(200, 200))
  })

  it('reconciles old seal, 12-hole seal and 16-hole seal in one run', () => {
    // Each stage records both what the face carries and what the ledger
    // charges; under either correct rule they are equal.
    const stages = [
      { label: 'old seal', face: 900, charge: areaOf(createOldSeal()) },
      {
        label: 'new seal, 12x12 hole',
        face: solidInk(createNewSeal(12, { reverseHole: true })),
        charge: chargeByDirection(createNewSeal(12, { reverseHole: true }))
      },
      {
        label: 'new seal, 16x16 hole',
        face: solidInk(createNewSeal(16, { reverseHole: true })),
        charge: chargeByDirection(createNewSeal(16, { reverseHole: true }))
      }
    ]
    for (const stage of stages) expect(stage.charge).toBe(stage.face)
    expect(stages.map(stage => stage.face)).toEqual([900, 856, 744])

    // The same three figures via the direction-untouched, face-based ledger.
    const faceBased = [
      chargeByFace(createNewSeal(12)),
      chargeByFace(createNewSeal(16))
    ]
    expect(faceBased).toEqual([856, 744])

    // The three levels each get their own bottle record, starting from a full
    // 2000 bottle: the two hole sizes are two versions of the same seal, not
    // a third stamping, so they are not charged on top of each other.
    expect(settleBottle(BOTTLE_START, [900])).toEqual([2000, 1100])
    expect(settleBottle(BOTTLE_START, [856])).toEqual([2000, 1144])
    expect(settleBottle(BOTTLE_START, [744])).toEqual([2000, 1256])

    // The actual closing sequence is old seal first, then the new seal:
    // 2000 -> 1100 -> 244, never below zero.
    expect(settleBottle(BOTTLE_START, [900, 856])).toEqual([2000, 1100, 244])
  })

  it('still reads the old seal as 900 after the hole changes', () => {
    createNewSeal(16, { reverseHole: true })
    const oldSeal = createOldSeal()
    expect(areaOf(oldSeal)).toBe(900)
  })
})

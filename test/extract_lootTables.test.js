'use strict'

const assert = require('assert')
const { extractBlockTable } = require('../extract_lootTables')

// 1. Stone: silk_touch alternative vs cobblestone fallback -> both 1.0 under their condition (not 0.5)
const stoneLoot = {
  type: 'minecraft:block',
  pools: [
    {
      rolls: 1,
      entries: [
        {
          type: 'minecraft:alternatives',
          children: [
            {
              type: 'minecraft:item',
              name: 'minecraft:stone',
              conditions: [
                {
                  condition: 'minecraft:match_tool',
                  predicate: {
                    enchantments: [{ enchantment: 'minecraft:silk_touch', levels: { min: 1 } }]
                  }
                }
              ]
            },
            {
              type: 'minecraft:item',
              name: 'minecraft:cobblestone'
            }
          ]
        }
      ]
    }
  ]
}

const stoneOut = []
extractBlockTable(stoneOut, stoneLoot, 'minecraft:stone')
assert.strictEqual(stoneOut[0].drops.length, 2)
assert.strictEqual(stoneOut[0].drops[0].item, 'stone')
assert.strictEqual(stoneOut[0].drops[0].silkTouch, true)
assert.strictEqual(stoneOut[0].drops[0].dropChance, 1)
assert.strictEqual(stoneOut[0].drops[1].item, 'cobblestone')
assert.strictEqual(stoneOut[0].drops[1].noSilkTouch, true)
assert.strictEqual(stoneOut[0].drops[1].dropChance, 1)

// 2. Gravel: silk_touch -> gravel (1.0), table_bonus [0.1, ...] -> flint (0.1), fallback -> gravel (0.9)
const gravelLoot = {
  type: 'minecraft:block',
  pools: [
    {
      rolls: 1,
      entries: [
        {
          type: 'minecraft:alternatives',
          children: [
            {
              type: 'minecraft:item',
              name: 'minecraft:gravel',
              conditions: [
                {
                  condition: 'minecraft:match_tool',
                  predicate: {
                    enchantments: [{ enchantment: 'minecraft:silk_touch', levels: { min: 1 } }]
                  }
                }
              ]
            },
            {
              type: 'minecraft:item',
              name: 'minecraft:flint',
              conditions: [
                {
                  condition: 'minecraft:table_bonus',
                  enchantment: 'minecraft:fortune',
                  chances: [0.1, 0.14285715, 0.25, 1.0]
                }
              ]
            },
            {
              type: 'minecraft:item',
              name: 'minecraft:gravel'
            }
          ]
        }
      ]
    }
  ]
}

const gravelOut = []
extractBlockTable(gravelOut, gravelLoot, 'minecraft:gravel')
assert.strictEqual(gravelOut[0].drops.length, 3)
assert.strictEqual(gravelOut[0].drops[0].dropChance, 1)
assert.strictEqual(gravelOut[0].drops[1].item, 'flint')
assert.strictEqual(gravelOut[0].drops[1].dropChance, 0.1)
assert.strictEqual(gravelOut[0].drops[2].item, 'gravel')
assert.strictEqual(gravelOut[0].drops[2].noSilkTouch, true)
assert.strictEqual(gravelOut[0].drops[2].dropChance, 0.9)

// 3. Multi-age group/alternatives crop (pitcher_crop pattern): each age drop has chance 1 (not 1/N)
const cropLoot = {
  type: 'minecraft:block',
  pools: [
    {
      rolls: 1,
      entries: [
        {
          type: 'minecraft:group',
          children: [0, 1, 2, 3, 4].map(age => ({
            type: 'minecraft:item',
            name: age === 4 ? 'minecraft:pitcher_plant' : 'minecraft:pitcher_pod',
            conditions: [
              {
                condition: 'minecraft:block_state_property',
                block: 'minecraft:pitcher_crop',
                properties: { age: String(age) }
              }
            ]
          }))
        }
      ]
    }
  ]
}

const cropOut = []
extractBlockTable(cropOut, cropLoot, 'minecraft:pitcher_crop')
assert.strictEqual(cropOut[0].drops.length, 5)
for (const d of cropOut[0].drops) {
  assert.strictEqual(d.dropChance, 1)
}

console.log('extract_lootTables tests passed')

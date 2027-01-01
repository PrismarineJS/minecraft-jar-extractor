'use strict'

const fs = require('fs')
const path = require('path')
const getPotentialDrops = require('prismarine-loottable').getPotentialDrops
const deepEqual = require('deep-equal')

function removeNamespace (name) {
  if (name.startsWith('minecraft:')) name = name.substring(10)
  return name
}

function conditionRandomChance (condition) {
  if (condition.type === 'minecraft:random_chance' && typeof condition.chance === 'number') {
    return condition.chance
  }
  if (condition.type === 'minecraft:random_chance_with_looting' && typeof condition.chance === 'number') {
    return condition.chance
  }
  if (condition.type === 'minecraft:random_chance_with_enchanted_bonus') {
    return typeof condition.unenchanted_chance === 'number' ? condition.unenchanted_chance : 1
  }
  if (condition.type === 'minecraft:table_bonus' && Array.isArray(condition.chances) && typeof condition.chances[0] === 'number') {
    return condition.chances[0]
  }
  return 1
}

function dropConditionChance (drop) {
  let chance = 1
  for (const condition of drop.conditions || []) {
    chance *= conditionRandomChance(condition)
  }
  return chance
}

function estimateExtractedDropChance (drop) {
  if (drop.entryType === 'minecraft:group' || drop.entryType === 'minecraft:sequence') {
    return dropConditionChance(drop)
  }

  if (drop.entryType === 'minecraft:alternatives') {
    let reachProbability = 1
    const selfIndex = drop.siblings.indexOf(drop)
    const limit = selfIndex === -1 ? 0 : selfIndex
    for (let i = 0; i < limit; i++) {
      const prev = drop.siblings[i]
      if (prev.entryType !== 'minecraft:alternatives') continue
      if (prev.requiresSilkTouch()) continue
      if (prev.getRequiredBlockAge() !== drop.getRequiredBlockAge()) continue
      const prevChance = dropConditionChance(prev)
      if (prevChance < 1) {
        reachProbability *= (1 - prevChance)
      }
    }
    return Number((reachProbability * dropConditionChance(drop)).toFixed(6))
  }

  const weightedSiblings = (drop.siblings || []).filter(sib => sib.entryType === drop.entryType)
  if (weightedSiblings.length <= 1) {
    return dropConditionChance(drop)
  }
  const myWeight = Math.floor(drop.weight)
  let totalWeight = 0
  for (const sib of weightedSiblings) {
    totalWeight += Math.floor(sib.weight)
  }
  const individualChance = totalWeight > 0 ? (myWeight / totalWeight) : 1
  return individualChance * dropConditionChance(drop)
}

function extractBlockTable (lootData, lootTable, name) {
  const obj = {}
  obj.block = removeNamespace(name)
  extractTable(obj, lootTable)
  lootData.push(obj)
}

function extractEntityTable (lootData, lootTable, name) {
  const obj = {}
  obj.entity = removeNamespace(name)
  extractTable(obj, lootTable)
  lootData.push(obj)
}

function removeDuplicates (list) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (deepEqual(list[i], list[j])) {
        list.splice(j, 1)
        removeDuplicates(list)
        return
      }
    }
  }
}

function extractTable (obj, lootTable) {
  const drops = getPotentialDrops(lootTable)

  obj.drops = []
  for (const drop of drops) {
    const dropInfo = {}
    obj.drops.push(dropInfo)

    dropInfo.item = removeNamespace(drop.itemType)
    dropInfo.dropChance = obj.block !== undefined ? estimateExtractedDropChance(drop) : drop.estimateDropChance()
    dropInfo.stackSizeRange = drop.getStackSizeRange()

    if (obj.block !== undefined) {
      dropInfo.silkTouch = drop.requiresSilkTouch() || undefined
      dropInfo.noSilkTouch = drop.requiresNoSilkTouch() || undefined
      dropInfo.blockAge = drop.getRequiredBlockAge() || undefined
    } else {
      dropInfo.playerKill = drop.requiresPlayerKill() || undefined
    }
  }

  removeDuplicates(obj.drops)
}

function generate (inputDir, outputFile, handlerFunction) {
  const lootData = []

  const lootFiles = fs.readdirSync(inputDir)
  for (const loot of lootFiles) {
    const fullPath = path.join(inputDir, loot)
    if (fs.statSync(fullPath).isDirectory()) continue

    const name = loot.substring(0, loot.length - 5)
    handlerFunction(lootData, require(fullPath), name)
  }

  fs.writeFileSync(outputFile, JSON.stringify(lootData, null, 2))
  return lootFiles.length
}

function handle (dataFolder, mcDataFolder, version) {
  dataFolder += '/' + version

  const raw = path.resolve(dataFolder + '/data/loot_tables')
  const dataPath = path.resolve(mcDataFolder + '/data/pc/' + version)
  fs.mkdirSync(dataPath, { recursive: true })

  let entryCount = 0
  entryCount += generate(path.join(raw, 'blocks'), path.join(dataPath, 'blockLoot.json'), extractBlockTable)
  entryCount += generate(path.join(raw, 'entities'), path.join(dataPath, 'entityLoot.json'), extractEntityTable)

  console.log(`Version ${version} finished. (${entryCount} entries processed)`)
}

if (require.main === module) {
  if (process.argv.length !== 5) {
    console.log('Usage: node extract_lootTables.js <version1,version2,...> <extractedDataFolder> <mcDataFolder>')
    process.exit(1)
  }

  const versions = process.argv[2].split(',')
  const dataFolder = path.resolve(process.argv[3])
  const mcDataFolder = path.resolve(process.argv[4])

  for (const version of versions) handle(dataFolder, mcDataFolder, version)
}

module.exports = {
  extractBlockTable,
  extractEntityTable,
  extractTable,
  estimateExtractedDropChance
}

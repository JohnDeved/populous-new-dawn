import levelOne from './level-one.ts'
import levelTwo from './level-two.ts'
import levelThree from './level-three.ts'
import levelFour from './level-four.ts'
import levelFive from './level-five.ts'
import levelSix from './level-six.ts'
import levelSeven from './level-seven.ts'
import levelEight from './level-eight.ts'
import levelNine from './level-nine.ts'
import levelTen from './level-ten.ts'
import levelEleven from './level-eleven.ts'
import levelTwelve from './level-twelve.ts'
import levelThirteen from './level-thirteen.ts'
import levelFourteen from './level-fourteen.ts'
import levelFifteen from './level-fifteen.ts'
import levelSixteen from './level-sixteen.ts'
import levelSeventeen from './level-seventeen.ts'
import levelEighteen from './level-eighteen.ts'
import levelNineteen from './level-nineteen.ts'
import levelTwenty from './level-twenty.ts'
import levelTwentyOne from './level-twenty-one.ts'
import levelTwentyTwo from './level-twenty-two.ts'
import levelTwentyThree from './level-twenty-three.ts'
import levelTutorial from './level-tutorial.ts'
import scriptOne from './original-script.json' with { type: 'json' }
import scriptTwo from './original-script-two.json' with { type: 'json' }
import scriptThree from './original-script-three.json' with { type: 'json' }
import scriptFour from './original-script-four.json' with { type: 'json' }
import scriptFive from './original-script-five.json' with { type: 'json' }
import scriptSix from './original-script-six.json' with { type: 'json' }
import scriptSeven from './original-script-seven.json' with { type: 'json' }
import scriptEight from './original-script-eight.json' with { type: 'json' }
import scriptNine from './original-script-nine.json' with { type: 'json' }
import scriptTen from './original-script-ten.json' with { type: 'json' }
import scriptEleven from './original-script-eleven.json' with { type: 'json' }
import scriptTwelve from './original-script-twelve.json' with { type: 'json' }
import scriptThirteen from './original-script-thirteen.json' with { type: 'json' }
import scriptFourteen from './original-script-fourteen.json' with { type: 'json' }
import scriptFifteen from './original-script-fifteen.json' with { type: 'json' }
import scriptSixteen from './original-script-sixteen.json' with { type: 'json' }
import scriptSeventeen from './original-script-seventeen.json' with { type: 'json' }
import scriptEighteen from './original-script-eighteen.json' with { type: 'json' }
import scriptNineteen from './original-script-nineteen.json' with { type: 'json' }
import scriptTwenty from './original-script-twenty.json' with { type: 'json' }
import scriptTwentyOne from './original-script-twenty-one.json' with { type: 'json' }
import scriptTwentyTwo from './original-script-twenty-two.json' with { type: 'json' }
import scriptTwentyThree from './original-script-twenty-three.json' with { type: 'json' }
import scriptTutorial from './original-script-tutorial.json' with { type: 'json' }
import { teamForTribe, tribeForTeam, type TribeTeam } from './world-types.ts'
import type { PopScript } from './popscript.ts'

const missions = [
  { number: 1, level: levelOne, script: scriptOne },
  { number: 2, level: levelTwo, script: scriptTwo },
  { number: 3, level: levelThree, script: scriptThree },
  { number: 4, level: levelFour, script: scriptFour },
  { number: 5, level: levelFive, script: scriptFive },
  { number: 6, level: levelSix, script: scriptSix },
  { number: 7, level: levelSeven, script: scriptSeven },
  { number: 8, level: levelEight, script: scriptEight },
  { number: 9, level: levelNine, script: scriptNine },
  { number: 10, level: levelTen, script: scriptTen },
  { number: 11, level: levelEleven, script: scriptEleven },
  { number: 12, level: levelTwelve, script: scriptTwelve },
  { number: 13, level: levelThirteen, script: scriptThirteen },
  { number: 14, level: levelFourteen, script: scriptFourteen },
  { number: 15, level: levelFifteen, script: scriptFifteen },
  { number: 16, level: levelSixteen, script: scriptSixteen },
  { number: 17, level: levelSeventeen, script: scriptSeventeen },
  { number: 18, level: levelEighteen, script: scriptEighteen },
  { number: 19, level: levelNineteen, script: scriptNineteen },
  { number: 20, level: levelTwenty, script: scriptTwenty },
  { number: 21, level: levelTwentyOne, script: scriptTwentyOne },
  { number: 22, level: levelTwentyTwo, script: scriptTwentyTwo },
  { number: 23, level: levelTwentyThree, script: scriptTwentyThree },
] as const

export const tutorialLevel = 79
const tutorial = { number: tutorialLevel, level: levelTutorial, script: scriptTutorial } as const

export const missionNumbers = missions.map(mission => mission.number)

export type Mission = (typeof missions)[number] | typeof tutorial

export function missionData(number = 1): Mission {
  if (number === tutorialLevel) return tutorial
  const mission = missions.find(mission => mission.number === number)
  if (!mission) throw new RangeError(`Unsupported campaign mission ${number}`)
  return mission
}

const headerMask = (header: readonly number[], offset: number) =>
  (header[offset] |
    (header[offset + 1] << 8) |
    (header[offset + 2] << 16) |
    (header[offset + 3] << 24)) >>>
  0

export const missionAllowsBuilding = (number: number, model: number) =>
  !!(headerMask(missionData(number).level.header, 4) & (1 << model))

export const missionSpellMask = (number: number) => headerMask(missionData(number).level.header, 0)

export function campaignSpellModels(number: number) {
  const models = new Set<number>(),
    header = missionData(number).level.header,
    available = missionSpellMask(number)
  for (let model = 1; model < 22; model++) if (available & (1 << model)) models.add(model)
  for (const mission of number === tutorialLevel ? [] : missions) {
    if (mission.number > number) break
    for (const object of mission.level.objects)
      if (object.type === 6 && object.settings?.[0] === 11) models.add(object.settings[1])
  }
  return models
}

export function missionPosition(number: number, team: TribeTeam) {
  const { level } = missionData(number),
    shamans = level.objects.filter(object => object.type === 1 && object.model === 7),
    object = shamans.find(object => object.owner === tribeForTeam(team))
  if (!object) throw new Error(`Missing ${team} shaman in campaign mission ${number}`)
  return { x: object.x, z: object.z }
}

export function missionScript(number: number, tribe = missionEnemyTribe(number)) {
  const source = missionData(number).script
  if (!('tribes' in source)) return source
  const script = (source.tribes as Partial<Record<1 | 2 | 3, PopScript>>)[tribe as 1 | 2 | 3]
  if (!script)
    throw new Error(`Missing ${teamForTribe(tribe)} script in campaign mission ${number}`)
  return script
}

// 00484edc counts owners before allocation, including non-person records.
// Type 7 model 81 and type 6 model 6 are assigned to Blue first.
export function missionObjectTribes(number: number) {
  const owners = new Set<number>()
  for (const { type, model, owner } of missionData(number).level.objects) {
    if ((type === 7 && model === 81) || (type === 6 && model === 6)) owners.add(0)
    else if (owner >= 0 && owner < 4) owners.add(owner)
  }
  return owners
}

export const missionComputerTribes = (number: number) =>
  [
    ...new Set(
      missionData(number)
        .level.objects.filter(
          object => object.type === 1 && object.model === 7 && object.owner > 0 && object.owner < 4
        )
        .map(object => object.owner)
    ),
  ].sort((a, b) => a - b)

export function missionEnemyTribe(number: number) {
  const shaman = missionData(number).level.objects.find(
    object => object.type === 1 && object.model === 7 && object.owner > 0 && object.owner < 4
  )
  if (!shaman) throw new Error(`Missing enemy shaman in campaign mission ${number}`)
  return shaman.owner
}

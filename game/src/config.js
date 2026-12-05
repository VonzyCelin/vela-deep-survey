// VELA — Deep Survey of the Kestrel Reach
// config.js — every tuning number in one place, so the game can be balanced
// without touching the simulation code.

export const CONFIG = {
  // World
  worldSize: 6800, // the Kestrel Reach is a square of space, worldSize px a side
  starRadius: 260, // Kestrel, the orange star at the centre
  starDangerRadius: 520, // inside this, solar flares burn the hull
  seed: 20261204, // one fixed seed: every run charts the same Reach

  // Ship
  shipRadius: 14,
  thrustAccel: 260, // px/s^2
  boostAccel: 520, // hold Shift: twice the thrust, four times the fuel
  maxSpeed: 340,
  boostMaxSpeed: 520,
  drag: 0.35, // gentle space drag so the ship stays controllable
  turnRate: 0, // the ship points where it flies; no steering needed
  fuelCapacity: 100,
  fuelBurnThrust: 2.6, // fuel per second at full thrust
  fuelBurnBoost: 9.0, // fuel per second while boosting
  hullMax: 100,

  // Mission clock: 12 sols, one sol every 42 real seconds.
  missionSols: 12,
  solSeconds: 42,
  surveySeconds: 3.0, // how long a scan channel takes

  // Economy
  dataPerCredit: 1, // selling survey data at the relay pays 1 credit per data point
  refuelCostPerUnit: 1.2, // credits per unit of fuel at the relay
  repairCostPerUnit: 2.0, // credits per unit of hull at the relay
  rescueCost: 150, // credits lost when the rescue tug drags you back
  rescueTimeCostSols: 0.5, // ...and half a sol of mission time

  // Hazards
  asteroidDamage: 9,
  asteroidDamageCooldown: 0.8, // seconds between damage ticks
  flareInterval: 26, // seconds between solar flare warnings
  flareDuration: 5,
  flareDamagePerSec: 7,
  raiderCount: 2,
  raiderSpeed: 300,
  raiderRamDamage: 12,
  raiderChaseRadius: 900,
  raiderGiveUpSeconds: 24,

  // Planets: 7 worlds, each with a survey value in data points.
  // Their orbits are laid out in world.js from these entries.
  planets: [
    { name: 'Theros', kind: 'Ferric plains', color: '#c96b3a', radius: 64, orbit: 780, value: 120, blurb: 'Iron deserts under a thin amber sky.' },
    { name: 'Nerys', kind: 'Ocean world', color: '#3a7bd5', radius: 72, orbit: 1150, value: 180, blurb: 'One endless sea, and something singing under it.' },
    { name: 'Voss', kind: 'Volcanic forge', color: '#e04a2f', radius: 58, orbit: 1520, value: 200, blurb: 'Lava rivers bright enough to read by.' },
    { name: 'Ilyra', kind: 'Ringed giant', color: '#d9a45b', radius: 118, orbit: 2050, value: 260, blurb: 'Bands of gold gas, wider than a moon.' },
    { name: 'Kess', kind: 'Frozen archive', color: '#9fd8e8', radius: 52, orbit: 2450, value: 220, blurb: 'Glaciers that keep a dead city perfectly.' },
    { name: 'Ondar', kind: 'Storm giant', color: '#8f7fd0', radius: 104, orbit: 2880, value: 240, blurb: 'A storm that has raged for three centuries.' },
    { name: 'Mira', kind: 'Garden world', color: '#58b368', radius: 66, orbit: 3250, value: 300, blurb: 'The green one. The one worth coming home for.' },
  ],

  // Anomalies: one-off discoveries, each worth a flat data bonus.
  anomalies: [
    { name: 'Derelict Ark', kind: 'Anomaly', value: 150, blurb: 'A generation ship, dark for two hundred years.' },
    { name: 'Comet Halcyon', kind: 'Anomaly', value: 120, blurb: 'A comet with a heart of blue ice.' },
    { name: 'The Monolith', kind: 'Anomaly', value: 200, blurb: 'It was not built by anyone we know.' },
  ],

  // The asteroid belt sits between Voss and Ilyra.
  beltInner: 1680,
  beltOuter: 1900,
  beltCount: 90,

  // Scoring
  scorePerData: 10,
  scorePerCredit: 2,
  scorePerDiscovery: 250,
  chartBonusPerPercent: 15,
  dockBonus: 500, // finishing the survey and docking at the relay
  timeBonusPerSolLeft: 400,
};

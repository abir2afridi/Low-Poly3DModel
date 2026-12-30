import { DEFAULT_MODEL_CONTROLS, type ModelEntry } from './types';

import { FloatingIsland } from './items/FloatingIsland';
import floatingIslandCode from './items/FloatingIsland.tsx?raw';

import { JourneyDiorama } from './items/JourneyDiorama';
import journeyDioramaCode from './items/JourneyDiorama.tsx?raw';

import { MountainRiverCamp } from './items/MountainRiverCamp';
import mountainRiverCampCode from './items/MountainRiverCamp.tsx?raw';

import { TravelGlobe } from './items/TravelGlobe';
import travelGlobeCode from './items/TravelGlobe.tsx?raw';

import { TropicalPack } from './items/TropicalPack';
import tropicalPackCode from './items/TropicalPack.tsx?raw';

import { CityParkPack } from './items/CityParkPack';
import cityParkPackCode from './items/CityParkPack.tsx?raw';

import { SakuraShrineDiorama } from './items/SakuraShrineDiorama';
import sakuraShrineDioramaCode from './items/SakuraShrineDiorama.tsx?raw';

import { LighthouseCove } from './items/LighthouseCove';
import lighthouseCoveCode from './items/LighthouseCove.tsx?raw';

import { DesertOasisCamp } from './items/DesertOasisCamp';
import desertOasisCampCode from './items/DesertOasisCamp.tsx?raw';

import { SnowySkiCabin } from './items/SnowySkiCabin';
import snowySkiCabinCode from './items/SnowySkiCabin.tsx?raw';

import { WindmillTulipValley } from './items/WindmillTulipValley';
import windmillTulipValleyCode from './items/WindmillTulipValley.tsx?raw';

import { MedievalCastleKeep } from './items/MedievalCastleKeep';
import medievalCastleKeepCode from './items/MedievalCastleKeep.tsx?raw';

import { VolcanoObservatory } from './items/VolcanoObservatory';
import volcanoObservatoryCode from './items/VolcanoObservatory.tsx?raw';

import { HarborFishingPier } from './items/HarborFishingPier';
import harborFishingPierCode from './items/HarborFishingPier.tsx?raw';

import { TreehouseHideout } from './items/TreehouseHideout';
import treehouseHideoutCode from './items/TreehouseHideout.tsx?raw';

import { LighthouseHarborVillage } from './items/LighthouseHarborVillage';
import lighthouseHarborVillageCode from './items/LighthouseHarborVillage.tsx?raw';

import { AlpineSkiResort } from './items/AlpineSkiResort';
import alpineSkiResortCode from './items/AlpineSkiResort.tsx?raw';

import { DesertOasisVillage } from './items/DesertOasisVillage';
import desertOasisVillageCode from './items/DesertOasisVillage.tsx?raw';

import { SakuraToriiShrine } from './items/SakuraToriiShrine';
import sakuraToriiShrineCode from './items/SakuraToriiShrine.tsx?raw';

import { PirateSkullCove } from './items/PirateSkullCove';
import pirateSkullCoveCode from './items/PirateSkullCove.tsx?raw';

import { WindmillFarmValley } from './items/WindmillFarmValley';
import windmillFarmValleyCode from './items/WindmillFarmValley.tsx?raw';

export const MODEL_REGISTRY: ModelEntry[] = [
  {
    id: 'floating-island',
    name: 'Floating Island Ecosystem',
    componentName: 'FloatingIsland',
    fileName: 'FloatingIsland.tsx',
    category: 'Nature & Islands',
    description:
      'Floating faceted island with rolling grassy hills, layered pines and round-canopy trees, a flush low-poly pond with reeds and boulders, winding tan paths, chunky clouds, flying birds, faceted sun/moon, and crystals with drifting rock debris under the cliff.',
    tags: ['island', 'clouds', 'birds', 'rain', 'ecosystem'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_floating_island_1798467165902.jpg',
    component: FloatingIsland,
    sourceCode: floatingIslandCode,
    usageSnippet: `import { FloatingIsland } from './components/FloatingIsland';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <FloatingIsland
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'journey-diorama',
    name: 'Journey Day Diorama',
    componentName: 'JourneyDiorama',
    fileName: 'JourneyDiorama.tsx',
    category: 'Vehicles & City',
    description:
      'Low-poly floating slab with twin green peaks, a block-stone tunnel portal, wide S-curve road, looping school bus and patchwork hatchback that dive through a rock underpass, turquoise waterfall and pool, tall palm with a hopping monkey, playful foxes, wooden arrow sign, flowers and faceted cliff rocks.',
    tags: ['bus', 'tunnel', 'waterfall', 'monkey', 'foxes'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_journey_diorama_1798467167905.jpg',
    component: JourneyDiorama,
    sourceCode: journeyDioramaCode,
    usageSnippet: `import { JourneyDiorama } from './components/JourneyDiorama';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <JourneyDiorama
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'mountain-river-camp',
    name: 'Mountain River Camp',
    componentName: 'MountainRiverCamp',
    fileName: 'MountainRiverCamp.tsx',
    category: 'Characters & Animals',
    description:
      'Isometric low-poly alpine camp diorama on a three-layer earth plinth: a horseshoe of faceted slate-capped green peaks, winding turquoise river with log footbridge, two wooden canoes and a plank dock, sandy bank trail, orange A-frame tent with guy ropes, flickering stone-ring campfire, stacked firewood, two animated campers watering a sapling and tending flowers, and scattered pines, boulders and grass tufts.',
    tags: ['camp', 'river', 'tent', 'campfire', 'characters'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_mountain_camp_1798467167962.jpg',
    component: MountainRiverCamp,
    sourceCode: mountainRiverCampCode,
    usageSnippet: `import { MountainRiverCamp } from './components/MountainRiverCamp';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <MountainRiverCamp
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'travel-globe',
    name: 'Travel Globe',
    componentName: 'TravelGlobe',
    fileName: 'TravelGlobe.tsx',
    category: 'Weather & Sky',
    description:
      'Low-poly Earth globe with extruded continent plates, desert and snow biomes, white lat/lon graticule, glass pedestal, orbiting clouds, snow-capped mountain peaks, a red-and-white prop plane circling overhead, and a tiny sailing ship.',
    tags: ['globe', 'earth', 'airplane', 'ship', 'clouds'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_travel_globe_1798467167771.jpg',
    component: TravelGlobe,
    sourceCode: travelGlobeCode,
    usageSnippet: `import { TravelGlobe } from './components/TravelGlobe';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <TravelGlobe
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'tropical-pack',
    name: 'Tropical Banana & Palm Pack',
    componentName: 'TropicalPack',
    fileName: 'TropicalPack.tsx',
    category: 'Props & Trees',
    description:
      'Low-poly tropical plant pack on a circular grey studio plinth: a dark-green segmented banana tree with broad faceted leaves, a hanging yellow banana bunch and purple bud, a curved ringed fan palm with coconuts, plus a fern, potted shrub, agave, fallen coconuts and bird-of-paradise flowers.',
    tags: ['banana', 'palm', 'foliage', 'props', 'tree'],
    difficulty: 'Beginner',
    previewImage: '/src/assets/images/preview_tropical_pack_1798467168839.jpg',
    component: TropicalPack,
    sourceCode: tropicalPackCode,
    usageSnippet: `import { TropicalPack } from './components/TropicalPack';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <TropicalPack
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'city-park-pack',
    name: 'Low-Poly City & Park Pack',
    componentName: 'CityParkPack',
    fileName: 'CityParkPack.tsx',
    category: 'Vehicles & City',
    description:
      'Isometric low-poly city park on a square concrete plinth: rounded-square asphalt loop with white curbs, dashed lane markings and three driving hatchbacks, an X of sandy paths around a central wooden gazebo, curved flowerbeds, duck pond, small tiered fountain, benches, street lamps, rounded and conifer trees, tiny park-goers and corner entrance benches, with warm lamp glow at night.',
    tags: ['city', 'park', 'cars', 'lamps', 'road'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_city_park_1798467168246.jpg',
    component: CityParkPack,
    sourceCode: cityParkPackCode,
    usageSnippet: `import { CityParkPack } from './components/CityParkPack';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <CityParkPack
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'sakura-shrine-diorama',
    name: 'Sakura Shrine & Koi Pond',
    componentName: 'SakuraShrineDiorama',
    fileName: 'SakuraShrineDiorama.tsx',
    category: 'Nature & Islands',
    description:
      'Low-poly cherry blossom shrine island on a sculpted cutaway earth-and-slate plinth: a vermilion Shinto shrine with slate-blue tiled roof, glowing shoji screens, veranda railing and hanging paper lanterns, a two-tier waterfall cascading down a mossy boulder mountain into a turquoise koi pond, arched vermilion drum bridge, torii gate and stepping-stone path, stone lanterns, four sakura trees, bamboo groves, red parasol tea bench, swimming koi, lotus flowers, drifting petals and night fireflies.',
    tags: ['sakura', 'shrine', 'koi', 'bridge', 'waterfall'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_sakura_shrine_1798626657243.jpg',
    component: SakuraShrineDiorama,
    sourceCode: sakuraShrineDioramaCode,
    usageSnippet: `import { SakuraShrineDiorama } from './components/SakuraShrineDiorama';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <SakuraShrineDiorama
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'lighthouse-cove',
    name: 'Coastal Lighthouse Cove',
    componentName: 'LighthouseCove',
    fileName: 'LighthouseCove.tsx',
    category: 'Nature & Islands',
    description:
      'Low-poly coastal cliff diorama on a chamfered square base cutaway with a translucent teal ocean block: a red-and-white striped lighthouse with balcony gallery and glowing lantern room, a tiled keeper cottage with glowing windows, chimney smoke and crate, winding dirt path, timber pier with crates and harbor lamp, bobbing red-and-cream fishing boat with rigging and fenders, rocky cliff boulders, sandy beach, layered pines, shoreline foam, and circling seagulls.',
    tags: ['lighthouse', 'ocean', 'boat', 'pier', 'seagulls'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_lighthouse_cove_1798626838014.jpg',
    component: LighthouseCove,
    sourceCode: lighthouseCoveCode,
    usageSnippet: `import { LighthouseCove } from './components/LighthouseCove';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <LighthouseCove
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'desert-oasis-camp',
    name: 'Desert Oasis Camp',
    componentName: 'DesertOasisCamp',
    fileName: 'DesertOasisCamp.tsx',
    category: 'Characters & Animals',
    description:
      'Octagonal low-poly desert diorama with sandstone strata and rolling dunes cradling a turquoise oasis pool: a striped crimson-and-cream Bedouin tent with woven rug and cushions, flickering stone-ring campfire, brass lanterns, clay amphora jars, curved date palms swaying in the breeze, a gently idling resting camel, and glowing night dust motes.',
    tags: ['desert', 'oasis', 'camel', 'tent', 'campfire'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_desert_oasis_1798626826995.jpg',
    component: DesertOasisCamp,
    sourceCode: desertOasisCampCode,
    usageSnippet: `import { DesertOasisCamp } from './components/DesertOasisCamp';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <DesertOasisCamp
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'snowy-ski-cabin',
    name: 'Snowy Ski Cabin',
    componentName: 'SnowySkiCabin',
    fileName: 'SnowySkiCabin.tsx',
    category: 'Weather & Sky',
    description:
      'Winter alpine diorama on a rock-and-frost cutaway plinth: sculpted snowdrifts, frozen ice pond, cozy A-frame timber ski cabin with snow-blanketed roof, glowing amber windows, stone chimney puffing smoke, leaning skis, stacked firewood, red sled, snow-dusted spruce trees, and gentle falling snow that builds into a blizzard in rain/storm mode.',
    tags: ['snow', 'cabin', 'winter', 'ski', 'fireplace'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_snowy_ski_cabin_1798630301429.jpg',
    component: SnowySkiCabin,
    sourceCode: snowySkiCabinCode,
    usageSnippet: `import { SnowySkiCabin } from './components/SnowySkiCabin';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <SnowySkiCabin
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'windmill-tulip-valley',
    name: 'Windmill Tulip Valley',
    componentName: 'WindmillTulipValley',
    fileName: 'WindmillTulipValley.tsx',
    category: 'Props & Trees',
    description:
      'Octagonal countryside diorama with soil-and-slate cutaway strata and a winding blue canal spanned by a wooden footbridge: a cream-and-terracotta Dutch windmill with smoothly rotating wooden sail blades, striped rows of vibrant red, yellow, pink, and purple tulips, a white picket fence, leafy rounded trees, and warm garden lamp glow at night.',
    tags: ['windmill', 'tulips', 'canal', 'bridge', 'countryside'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_windmill_tulip_valley_1798630308648.jpg',
    component: WindmillTulipValley,
    sourceCode: windmillTulipValleyCode,
    usageSnippet: `import { WindmillTulipValley } from './components/WindmillTulipValley';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <WindmillTulipValley
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'medieval-castle-keep',
    name: 'Medieval Castle Keep',
    componentName: 'MedievalCastleKeep',
    fileName: 'MedievalCastleKeep.tsx',
    category: 'Nature & Islands',
    description:
      'Hilltop low-poly stone castle surrounded by a sparkling blue moat: four corner watchtowers with indigo conical roofs and fluttering crimson pennants, raised central keep, wooden drawbridge, flickering gate torch sconces, pine trees, and a wooden market cart.',
    tags: ['castle', 'medieval', 'moat', 'towers', 'fantasy'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_medieval_castle_1798630460514.jpg',
    component: MedievalCastleKeep,
    sourceCode: medievalCastleKeepCode,
    usageSnippet: `import { MedievalCastleKeep } from './components/MedievalCastleKeep';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <MedievalCastleKeep
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'volcano-observatory',
    name: 'Volcano Observatory',
    componentName: 'VolcanoObservatory',
    fileName: 'VolcanoObservatory.tsx',
    category: 'Weather & Sky',
    description:
      'Octagonal basalt volcanic diorama with glowing orange lava crater, winding magma stream, rising ember particles, and a sleek white domed astronomical observatory with a slowly rotating telescope, blinking red antenna beacon, warm windows, and steel catwalk.',
    tags: ['volcano', 'lava', 'observatory', 'telescope', 'night'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_volcano_observatory_1798630454903.jpg',
    component: VolcanoObservatory,
    sourceCode: volcanoObservatoryCode,
    usageSnippet: `import { VolcanoObservatory } from './components/VolcanoObservatory';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <VolcanoObservatory
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'harbor-fishing-pier',
    name: 'Harbor Fishing Pier',
    componentName: 'HarborFishingPier',
    fileName: 'HarborFishingPier.tsx',
    category: 'Vehicles & City',
    description:
      'Coastal low-poly fishing harbor on a translucent faceted ocean slab: three colorful clapboard fisherman shacks (blue, yellow, red) with glowing windows and chimneys, L-shaped wooden pier on pilings, dockside crane, glowing brass harbor lamps, and two bobbing wooden fishing boats.',
    tags: ['harbor', 'pier', 'boats', 'fishing', 'ocean'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_harbor_pier_1798630477480.jpg',
    component: HarborFishingPier,
    sourceCode: harborFishingPierCode,
    usageSnippet: `import { HarborFishingPier } from './components/HarborFishingPier';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <HarborFishingPier
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'treehouse-hideout',
    name: 'Treehouse Forest Hideout',
    componentName: 'TreehouseHideout',
    fileName: 'TreehouseHideout.tsx',
    category: 'Props & Trees',
    description:
      'Octagonal layered woodland plinth with a babbling blue brook and red toadstools: giant gnarled oak with green-and-gold canopy puffs cradling a cozy wooden treehouse, wrap-around balcony, rope ladder, glowing attic window, hanging lanterns, gently swinging branch swing, and night fireflies.',
    tags: ['treehouse', 'forest', 'oak', 'swing', 'fireflies'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_treehouse_hideout_1798630484629.jpg',
    component: TreehouseHideout,
    sourceCode: treehouseHideoutCode,
    usageSnippet: `import { TreehouseHideout } from './components/TreehouseHideout';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <TreehouseHideout
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'lighthouse-harbor-village',
    name: 'Lighthouse Harbor Village',
    componentName: 'LighthouseHarborVillage',
    fileName: 'LighthouseHarborVillage.tsx',
    category: 'Vehicles & City',
    description:
      'Coastal cutaway island with a red-and-white striped lighthouse on a rocky cliff, keeper cottage with chimney smoke, terraced harbor village cottages, stone stairs and arch bridge, wooden piers with bobbing sailboats, turquoise lagoon, twin waterfalls, round-canopy trees, pines and circling seagulls.',
    tags: ['lighthouse', 'harbor', 'village', 'boats', 'waterfalls'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_lighthouse_harbor_village_1798656333127.jpg',
    component: LighthouseHarborVillage,
    sourceCode: lighthouseHarborVillageCode,
    usageSnippet: `import { LighthouseHarborVillage } from './components/LighthouseHarborVillage';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <LighthouseHarborVillage
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'alpine-ski-resort',
    name: 'Alpine Ski Resort',
    componentName: 'AlpineSkiResort',
    fileName: 'AlpineSkiResort.tsx',
    category: 'Weather & Sky',
    description:
      'Snowy alpine diorama with a snow-capped mountain and rail tunnel, animated cable car gondolas and ski-lift chairs, looping railway with red train, timber lodge with glowing windows and snow roof, clock tower, campfire, snowmen, snowy pines, hot spring with steam, and layered rocky cliff sides.',
    tags: ['snow', 'ski', 'cable-car', 'train', 'resort'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_alpine_ski_resort_1798656335700.jpg',
    component: AlpineSkiResort,
    sourceCode: alpineSkiResortCode,
    usageSnippet: `import { AlpineSkiResort } from './components/AlpineSkiResort';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <AlpineSkiResort
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'desert-oasis-village',
    name: 'Desert Oasis Village',
    componentName: 'DesertOasisVillage',
    fileName: 'DesertOasisVillage.tsx',
    category: 'Nature & Islands',
    description:
      'Layered sandstone desert island with a central adobe fortress and ladder, domed mudbrick houses with awnings and rugs, turquoise oasis pool with cascading waterfalls and rotating waterwheel, palm groves, carved cave openings, sandstone stairs, ruined arches, tent, campfire, pottery and cacti.',
    tags: ['desert', 'oasis', 'adobe', 'palms', 'waterfall'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_desert_oasis_village_1798656338577.jpg',
    component: DesertOasisVillage,
    sourceCode: desertOasisVillageCode,
    usageSnippet: `import { DesertOasisVillage } from './components/DesertOasisVillage';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <DesertOasisVillage
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'sakura-torii-shrine',
    name: 'Sakura Torii Shrine',
    componentName: 'SakuraToriiShrine',
    fileName: 'SakuraToriiShrine.tsx',
    category: 'Props & Trees',
    description:
      'Floating woodland island with a hilltop Japanese shrine and red torii gates, red staircases, pink cherry blossom trees with drifting petals, waterfall-fed koi pond with arched wooden bridge and waterwheel, stone lanterns, tea house, bamboo grove and wooden watchtower.',
    tags: ['sakura', 'torii', 'shrine', 'koi', 'bridge'],
    difficulty: 'Intermediate',
    previewImage: '/src/assets/images/preview_sakura_torii_shrine_1798656341372.jpg',
    component: SakuraToriiShrine,
    sourceCode: sakuraToriiShrineCode,
    usageSnippet: `import { SakuraToriiShrine } from './components/SakuraToriiShrine';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <SakuraToriiShrine
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'pirate-skull-cove',
    name: 'Pirate Skull Cove',
    componentName: 'PirateSkullCove',
    fileName: 'PirateSkullCove.tsx',
    category: 'Vehicles & City',
    description:
      'Tropical cove slab with a giant faceted skull cliff, moored pirate ship with billowing sails and rigging, waterfall, rope bridge to a tree watchtower, stilt huts with stairs, docks, rowboat, treasure chest, campfire, palms, underwater coral, golden treasure caves and circling gulls.',
    tags: ['pirate', 'skull', 'ship', 'treasure', 'cove'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_pirate_skull_cove_1798656344645.jpg',
    component: PirateSkullCove,
    sourceCode: pirateSkullCoveCode,
    usageSnippet: `import { PirateSkullCove } from './components/PirateSkullCove';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <PirateSkullCove
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'windmill-farm-valley',
    name: 'Windmill Farm Valley',
    componentName: 'WindmillFarmValley',
    fileName: 'WindmillFarmValley.tsx',
    category: 'Nature & Islands',
    description:
      'Rolling farmland slab with three spinning wind turbines on a back hill, stone-arch stream bridge and waterwheel, red barn with silo, white farmhouse and rotating Dutch windmill, wheat, corn and sunflower fields, fenced pasture with cows and sheep, tractor, hay bales, cart, utility poles and flying birds.',
    tags: ['farm', 'windmill', 'turbines', 'barn', 'fields'],
    difficulty: 'Advanced',
    previewImage: '/src/assets/images/preview_windmill_farm_valley_1798656347695.jpg',
    component: WindmillFarmValley,
    sourceCode: windmillFarmValleyCode,
    usageSnippet: `import { WindmillFarmValley } from './components/WindmillFarmValley';

export function ScenePage() {
  return (
    <div className="h-[520px] w-full">
      <WindmillFarmValley
        playing={true}
        speed={1}
        skyMode="day"
        weather="clear"
        stageTheme="light"
      />
    </div>
  );
}`,
    controls: DEFAULT_MODEL_CONTROLS,
    dependencies: ['three', '@types/three'],
  },
];

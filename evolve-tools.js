/* ==========================================================================
   Evolve Tools — Client-Side Save Decoder & Bioseed Bottleneck Analyzer
   Vanilla JS (Zero Build Step, 100% Client-Side via local lz-string.min.js)
   Grounded in Evolve/src/, Evolve/strings/strings.json, and Evolve-Automation
   Scoped to #tool-evolve and .et-* to coexist cleanly inside MyHub.
   ========================================================================== */

(function () {
  'use strict';

  const SPECIES_GENUS = {
    protoplasm: 'organism',
    human: 'humanoid', elven: 'humanoid', orc: 'humanoid',
    cath: 'carnivore', wolven: 'carnivore', vulpine: 'carnivore',
    centaur: 'herbivore', rhinotaur: 'herbivore', capybara: 'herbivore',
    porkenari: 'omnivore', hedgeoken: 'omnivore',
    kobold: 'small', goblin: 'small', gnome: 'small',
    ogre: 'giant', cyclops: 'giant', troll: 'giant',
    tortoisan: 'reptilian', gecko: 'reptilian', slitheryn: 'reptilian',
    arraak: 'avian', pterodacti: 'avian', dracnid: 'avian',
    entish: 'plant', cacti: 'plant', pinguicula: 'plant',
    sporgar: 'fungi', shroomi: 'fungi', moldling: 'fungi',
    mantis: 'insectoid', scorpid: 'insectoid', antid: 'insectoid',
    sharkin: 'aquatic', octigoran: 'aquatic',
    dryad: 'fey', satyr: 'fey',
    phoenix: 'heat', salamander: 'heat',
    yeti: 'polar', wendigo: 'polar',
    tuskin: 'sand', kamel: 'sand',
    balorg: 'demonic', imp: 'demonic', hellspawn: 'demonic',
    seraph: 'angelic', unicorn: 'angelic',
    synth: 'synthetic', nano: 'synthetic',
    ghast: 'eldritch', shoggoth: 'eldritch'
  };

  // Exact species home & solar region names extracted from Evolve/strings/strings.json
  const SPECIES_SOLAR = {
    human: { home: 'Terra', red: 'Mars', hell: 'Mercury', gas: 'Jupiter', gas_moon: 'Ganymede', dwarf: 'Ceres' },
    zombie: { home: 'Grave', red: 'Brains', hell: 'Rigor Mortis', gas: 'Decompose', gas_moon: 'Bones', dwarf: 'Double Tap' },
    elven: { home: 'Valinor', red: 'Aman', hell: 'Eremandu', gas: 'Elenion', gas_moon: 'Tirion', dwarf: 'Naugrim' },
    xmas_elf: { home: 'North Pole', red: 'Claus', hell: 'Krampus', gas: 'Sleigh', gas_moon: 'Reindeer', dwarf: 'Mistletoe' },
    orc: { home: 'Roneard', red: 'Krom', hell: 'Mordor', gas: 'Crush', gas_moon: 'Hammerfell', dwarf: 'Mace' },
    cath: { home: 'Cathar', red: 'Tabbi', hell: 'Vac', gas: 'Garth', gas_moon: 'Purrth', dwarf: 'Kith' },
    wolven: { home: 'Wolvar', red: 'Pack', hell: 'Howl', gas: 'Rayet', gas_moon: 'Fang', dwarf: 'Runt' },
    rabbit: { home: 'Chocolate', red: 'Basket', hell: 'Peeps', gas: 'Egg', gas_moon: 'Hunt', dwarf: 'Jelly Bean' },
    vulpine: { home: 'Vulpecula', red: 'Corsac', hell: 'Swift', gas: 'Vulpes', gas_moon: 'Kit', dwarf: 'Fennec' },
    chocolate_rabbit: { home: 'Dark Chocolate', red: 'Milk Chocolate', hell: 'White Chocolate', gas: 'Bittersweet Chocolate', gas_moon: 'Semisweet Chocolate', dwarf: 'Cocoa' },
    centaur: { home: 'Sagittarius', red: 'Chiron', hell: 'Hydra', gas: 'Barnard', gas_moon: 'Hay', dwarf: 'Pony' },
    reindeer: { home: 'North Pole', red: 'Rudolph', hell: 'Dasher', gas: 'Blitzen', gas_moon: 'Comet', dwarf: 'Vixen' },
    rhinotaur: { home: 'Monoceros', red: 'Karkadann', hell: 'Charge', gas: 'Elasmotherium', gas_moon: 'Teleoceras', dwarf: 'Horn' },
    capybara: { home: 'Gnaw', red: 'Degus', hell: 'Lemming', gas: 'Josephoartigasia', gas_moon: 'Mocó', dwarf: 'Guinea Pig' },
    donkey: { home: 'Dominick', red: 'Brookalyn', hell: 'Hee Haw', gas: 'Italy', gas_moon: 'Hills', dwarf: 'Sled' },
    bearkin: { home: 'Jellystone', red: 'Grizzly', hell: 'Stuffed', gas: 'Ursa Major', gas_moon: 'Ursa Minor', dwarf: 'Artaios' },
    porkenari: { home: 'Ganon', red: 'Bacon', hell: 'Ham', gas: 'Gammon', gas_moon: 'Sowbelly', dwarf: 'Pancetta' },
    hedgeoken: { home: 'Mobius', red: 'Sonic', hell: 'Eggman', gas: 'Tails', gas_moon: 'Knuckle', dwarf: 'Ring' },
    kobold: { home: 'Wax', red: 'Wick', hell: 'Melt', gas: 'Horde', gas_moon: 'Task', dwarf: 'Satchel' },
    goblin: { home: 'Crassus', red: 'Cixi', hell: 'Sixtus', gas: 'Ponzi', gas_moon: 'Tweed', dwarf: 'Marcos' },
    gnome: { home: 'Lawn', red: 'Shire', hell: 'Boot', gas: 'Dwarf', gas_moon: 'Trogg', dwarf: 'Napoleon' },
    ogre: { home: 'Mourn', red: 'Latva', hell: 'Maw', gas: 'Tanoth', gas_moon: 'Goria', dwarf: 'Grok' },
    cyclops: { home: 'Unus', red: 'Hesiod', hell: 'Phemus', gas: 'Balor', gas_moon: 'Jian', dwarf: 'Sokhor' },
    troll: { home: 'Brücke', red: 'Mojo', hell: 'Sulfide', gas: 'Voodoo', gas_moon: 'Hex', dwarf: 'Shadow' },
    tortoisan: { home: 'Splinter', red: 'Rock', hell: 'Shade', gas: 'Ooze', gas_moon: 'Shred', dwarf: 'Shell' },
    ninja_turtle: { home: 'Sewer', red: 'Yoshi', hell: 'Donatello', gas: 'Leonardo', gas_moon: 'Michelangelo', dwarf: 'Raphael' },
    gecko: { home: 'Ijsabom', red: 'Setae', hell: 'Claim', gas: 'Godzilla', gas_moon: 'Gekkota', dwarf: 'Ackie' },
    slitheryn: { home: 'Viper', red: 'Cobra', hell: 'Ecdysis', gas: 'Serpens', gas_moon: 'Python', dwarf: 'Boa' },
    arraak: { home: 'Daphne', red: 'Hitch', hell: 'Flock', gas: 'Down', gas_moon: 'Peck', dwarf: 'Chick' },
    turkey: { home: 'Fryer', red: 'Cranberry', hell: 'Stuffing', gas: 'Sweet Potato', gas_moon: 'Corn', dwarf: 'Pie' },
    pterodacti: { home: 'Crichton', red: 'Jurassic', hell: 'Prey', gas: 'Andromeda', gas_moon: 'Sphere', dwarf: 'Micro' },
    dracnid: { home: 'Draco', red: 'Onyx', hell: 'Slayer', gas: 'Ancalagon', gas_moon: 'Wyrm', dwarf: 'Drake' },
    entish: { home: 'Fangorn', red: 'Entmoot', hell: 'Orthanc', gas: 'Yavanna', gas_moon: 'Onodrim', dwarf: 'Branch' },
    spruce: { home: 'Livingroom', red: 'Ornament', hell: 'Tinsel', gas: 'Lights', gas_moon: 'Candycane', dwarf: 'Popcorn' },
    cacti: { home: 'Bikanel', red: 'Corel', hell: 'Ruin', gas: 'Saguaro', gas_moon: 'Cholla', dwarf: 'Thorn' },
    pinguicula: { home: 'Sap', red: 'Butterwart', hell: 'Gympie', gas: 'Chilensis', gas_moon: 'Acacia', dwarf: 'Manchineel' },
    sporgar: { home: 'Zanger', red: 'Ophio', hell: 'Cymbo', gas: 'Tyrant', gas_moon: 'Nemesis', dwarf: 'Whesker' },
    shroomi: { home: 'Armillaria', red: 'Bloom', hell: 'Polypore', gas: 'Psilocybin', gas_moon: 'Skullcap', dwarf: 'Crimini' },
    moldling: { home: 'Bread', red: 'Mildew', hell: 'Tilex', gas: 'Rhizopus', gas_moon: 'Penicillium', dwarf: 'Yeast' },
    mantis: { home: 'Chryssalid', red: 'Nineveh', hell: 'Molt', gas: 'Devil', gas_moon: 'Ghost', dwarf: 'Empusa' },
    scorpid: { home: 'Scorpio', red: 'Pincer', hell: 'Boil', gas: 'Emperor', gas_moon: 'Utescorpio', dwarf: 'Leiurus' },
    antid: { home: 'Menzel', red: 'Hill', hell: 'Fluva', gas: 'Thorax', gas_moon: 'Pharaoh', dwarf: 'Odorous' },
    sharkin: { home: 'Baidam', red: 'Mako', hell: 'Hammerhead', gas: 'Whale', gas_moon: 'Bull', dwarf: 'Thresher' },
    octigoran: { home: 'Cetus', red: 'Kraken', hell: 'Siren', gas: 'Godzilla', gas_moon: 'Moby', dwarf: 'Jaws' },
    dryad: { home: 'Tree', red: 'Meliae', hell: 'Daphnaie', gas: 'Hamadryad', gas_moon: 'Karya', dwarf: 'Epimeliad' },
    satyr: { home: 'Feywood', red: 'Hallerbos', hell: 'Aokigahara', gas: 'Tsingy', gas_moon: 'Stanton Moor', dwarf: 'Otzarreta' },
    phoenix: { home: 'Inferno', red: 'Rise', hell: 'Ash', gas: 'Pyre', gas_moon: 'Flame', dwarf: 'Spark' },
    salamander: { home: 'Lacerta', red: 'Axolotl', hell: 'Hellbender', gas: 'Metoposaurus', gas_moon: 'Mudpuppy', dwarf: 'Newt' },
    yeti: { home: 'Hymalaia', red: 'Sasquatch', hell: 'Spring', gas: 'Glacier', gas_moon: 'Iceberg', dwarf: 'Homosapien' },
    snowman: { home: 'Frosty', red: 'Top Hat', hell: 'Pipe', gas: 'Carrot', gas_moon: 'Button', dwarf: 'Scarf' },
    wendigo: { home: 'Nitassinan', red: 'Wechuge', hell: 'Bakadewin', gas: 'Kanata', gas_moon: 'Wiiyaasimaa', dwarf: 'Anishinaabe' },
    krampus: { home: 'Krampusnacht', red: 'Schnapps', hell: 'Chains', gas: 'Goat', gas_moon: 'Bell', dwarf: 'Birch' },
    tuskin: { home: 'Rakis', red: 'Bestine', hell: 'Sarlacc', gas: 'Krayt', gas_moon: 'Eisley', dwarf: 'Toshi' },
    kamel: { home: 'Wednes', red: 'Dromedarius', hell: 'Australia', gas: 'Hump', gas_moon: 'Day', dwarf: 'Protylopus' },
    balorg: { home: 'Abyss', red: 'Azzagrat', hell: 'Smaragd', gas: 'Thanatos', gas_moon: 'Shedaklah', dwarf: 'Belistor' },
    imp: { home: 'Baator', red: 'Avernus', hell: 'Dis', gas: 'Minauros', gas_moon: 'Phlegethos', dwarf: 'Stygia' },
    seraph: { home: 'Araboth', red: 'Michael', hell: 'Lucifer', gas: 'Gabriel', gas_moon: 'Raphael', dwarf: 'Uriel' },
    cherub: { home: 'Cupid', red: 'Arrow', hell: 'Heartbreak', gas: 'Chocolate', gas_moon: 'Rose', dwarf: 'Love' },
    unicorn: { home: 'Celestia', red: 'Lunia', hell: 'Mercuria', gas: 'Jovar', gas_moon: 'Venya', dwarf: 'Chronias' },
    emocorn: { home: 'Goth', red: 'Wednesday', hell: 'Crow', gas: 'Abby', gas_moon: 'Lydia', dwarf: 'Raven' },
    synth: { home: 'Sythonia', red: 'Roy', hell: 'Rachael', gas: 'Leon', gas_moon: 'Zhora', dwarf: 'Pris' },
    nano: { home: 'P3S-517', red: 'Asura', hell: 'Halla', gas: 'Fran', gas_moon: 'Reese', dwarf: 'Dakara' },
    ghast: { home: 'Zin', red: 'Faceless', hell: 'Dark Fiend', gas: 'Creeping Hopper', gas_moon: 'Crypt Lurker', dwarf: 'Shunned' },
    shoggoth: { home: 'Takkeli', red: 'Madness', hell: 'Ghol', gas: 'Blob', gas_moon: 'Stench', dwarf: 'Ubbo-Sathla' },
    dwarf: { home: 'Dwargon', red: 'Beer', hell: 'Gin', gas: 'Ale', gas_moon: 'Mead', dwarf: 'Whiskey' },
    raccoon: { home: 'Trashcan', red: 'Pickpocket', hell: 'Swindler', gas: 'Burglar', gas_moon: 'Pilferer', dwarf: 'Cutpurse' },
    lichen: { home: 'Symbiosis', red: 'Amalgamate', hell: 'Meld', gas: 'Foliose', gas_moon: 'Fruticose', dwarf: 'Crustose' },
    wyvern: { home: 'Quetzalcoatl', red: 'Kukulkan', hell: "Q'uq'umatz", gas: 'Amphiptere', gas_moon: 'Lindworm', dwarf: 'Guivre' },
    beholder: { home: 'Socket', red: 'Iris', hell: 'Glasses', gas: 'Cornea', gas_moon: 'Lid', dwarf: 'Pupil' },
    djinn: { home: 'Lamp', red: 'Wish', hell: 'Ifrit', gas: 'Marid', gas_moon: 'Nasnas', dwarf: 'Shiqq' },
    narwhal: { home: 'Arctica', red: 'One Tusk', hell: 'Halibut', gas: 'Cod', gas_moon: 'Squid', dwarf: 'Shrimp' },
    penguin: { home: 'Antarctica', red: 'Emperor', hell: 'Macaroni', gas: 'Galápagos', gas_moon: 'Magellanic', dwarf: 'Adélie' },
    bombardier: { home: 'Grenade', red: 'Cluster', hell: 'Incendiary', gas: 'Fertilizer', gas_moon: 'Nail', dwarf: 'Pipe' },
    nephilim: { home: 'Canaan', red: 'Tyre', hell: 'Sidon', gas: 'Bethsaida', gas_moon: 'Chorazin', dwarf: 'Capernaum' },
    junker: { home: 'Syndrome', red: 'Anemia', hell: 'Cancer', gas: 'Fibrosis', gas_moon: 'Thalassemia', dwarf: 'Malform' },
    ghoul: { home: 'Necropolis', red: 'Grave', hell: 'Hunger', gas: 'Stench', gas_moon: 'Rot', dwarf: 'Creeper' },
    sludge: { home: 'Rimuru', red: 'Slime', hell: 'Ooze', gas: 'Pudding', gas_moon: 'Jelly', dwarf: 'Muck' },
    hellspawn: { home: 'Hell', red: 'Blood', hell: 'Pentagram', gas: 'Beast', gas_moon: 'Devil', dwarf: 'Demon' }
  };

  const CHALLENGE_LABELS = {
    no_plasmid: 'No Starting Plasmids',
    weak_mastery: 'Weak Mastery',
    no_trade: 'No Free Trade',
    no_craft: 'No Manual Crafting',
    no_crispr: 'Junk Gene',
    nerfed: 'Nerfed',
    badgenes: 'Bad Genes'
  };

  // Exact in-game Display Names & prerequisites from Evolve/src/tech.js & Evolve/strings/strings.json
  const BIOSEED_TECHS = [
    { id: 'astrophysics', label: 'Astrophysics', req: ['space_explore', 1], knowledge: 125000, prereq: 'Test Launch (Space)' },
    { id: 'rover', label: 'Rovers', req: ['space_explore', 2], knowledge: 135000, prereq: 'Astrophysics', extra: '22K Alloy, 18K Polymer, 750 Uranium' },
    { id: 'probes', label: 'Space Probes', req: ['space_explore', 3], knowledge: 168000, prereq: 'Rovers', extra: '100K Steel, 5K Iridium, 2,250 Uranium, 3.5K Helium-3' },
    { id: 'starcharts', label: 'Star Charts', req: ['space_explore', 4], knowledge: 185000, prereq: 'Space Probes + Observatory', extra: 'Requires science 9' },
    { id: 'zero_g_mining', label: 'Zero G Mining', req: ['asteroid', 2], knowledge: 210000, prereq: 'Asteroid Belt Mission + Advanced Robotics' },
    { id: 'elerium_mining', label: 'Elerium Mining', req: ['asteroid', 5], knowledge: 235000, prereq: 'Elerium Discovery (active Belt ships)', extra: '1 Elerium' },
    { id: 'elerium_tech', label: 'Elerium Theory', req: ['elerium', 1], knowledge: 275000, prereq: 'Elerium Mining', extra: '20 Elerium' },
    { id: 'elerium_reactor', label: 'Elerium Reactor', req: ['elerium', 2], knowledge: 325000, prereq: 'Dwarf Planet Mission + Elerium Theory', extra: '180 Elerium' },
    { id: 'laser_mining', label: 'Laser Mining', req: ['asteroid', 6], knowledge: 350000, prereq: 'Elerium Mining + Elerium Theory + Lasers' },
    { id: 'robotics', label: 'Advanced Robotics', req: ['high_tech', 8], knowledge: 125000, prereq: 'Rocketry' },
    { id: 'lasers', label: 'Lasers', req: ['high_tech', 9], knowledge: 280000, prereq: 'Advanced Robotics + Supercollider + Elerium Theory', extra: '100 Elerium' },
    { id: 'artifical_intelligence', label: 'Artificial Intelligence', req: ['high_tech', 10], knowledge: 325000, prereq: 'Lasers' },
    { id: 'nano_tubes', label: 'Nano Tubes', req: ['nano', 1], knowledge: 375000, prereq: 'Artificial Intelligence', extra: '100K Coal, 1K Neutronium' },
    { id: 'genesis', label: 'Genesis Project', req: ['genesis', 2], knowledge: 350000, prereq: 'Artificial Intelligence + World Deterioration' },
    { id: 'star_dock', label: 'Space Dock', req: ['genesis', 3], knowledge: 380000, prereq: 'Genesis Project + Gas Giant Mission' },
    { id: 'interstellar', label: 'Interstellar Probes', req: ['genesis', 4], knowledge: 400000, prereq: 'Space Dock (tech)' },
    { id: 'genesis_ship', label: 'Genesis Ship', req: ['genesis', 5], knowledge: 425000, prereq: 'Interstellar Probes' }
  ];

  // Exact Space Dock (Evolve/src/space.js:1930-1968) & Bioseeder Ship (Evolve/src/actions.js:4289-4361) costs
  const SPACE_DOCK_COST = {
    Money: 1500000,
    Steel: 500000,
    Helium_3: 10000,
    Nano_Tube: 250000,
    Mythril: 10000
  };

  const SEEDER_SEGMENTS = 100;
  const SEEDER_PER_SEGMENT = {
    Money: 100000,
    Steel: 25000,
    Neutronium: 240,
    Elerium: 10,
    Nano_Tube: 12000
  };

  const PROBE_BASE_COST = {
    Money: 350000,
    Alloy: 75000,
    Polymer: 85000,
    Iridium: 12000,
    Mythril: 3500
  };

  const TOTAL_BIOSEED_NANO = SPACE_DOCK_COST.Nano_Tube + (SEEDER_PER_SEGMENT.Nano_Tube * SEEDER_SEGMENTS); // 1,450,000
  const TOTAL_BIOSEED_NEUTRONIUM = SEEDER_PER_SEGMENT.Neutronium * SEEDER_SEGMENTS; // 24,000
  const TOTAL_BIOSEED_ELERIUM = SEEDER_PER_SEGMENT.Elerium * SEEDER_SEGMENTS; // 1,000
  const TARGET_KNOWLEDGE_CAP = 425000;
  const TARGET_PROBES = 3;

  const BIOSEED_CRAFTABLES = [
    { id: 'Plywood', label: 'Plywood', inputs: [{ id: 'Lumber', label: 'Lumber', a: 100 }] },
    { id: 'Brick', label: 'Brick', inputs: [{ id: 'Cement', label: 'Cement', a: 40 }] },
    { id: 'Wrought_Iron', label: 'Wrought Iron', inputs: [{ id: 'Iron', label: 'Iron', a: 80 }] },
    { id: 'Sheet_Metal', label: 'Sheet Metal', inputs: [{ id: 'Aluminium', label: 'Aluminium', a: 120 }] },
    { id: 'Mythril', label: 'Mythril', inputs: [{ id: 'Iridium', label: 'Iridium', a: 100 }, { id: 'Alloy', label: 'Alloy', a: 250 }] }
  ];

  const RESOURCE_META = [
    { id: 'Knowledge', label: 'Knowledge', goal: TARGET_KNOWLEDGE_CAP, note: 'Genesis Ship research (425K cap)' },
    { id: 'Alloy', label: 'Alloy', goal: PROBE_BASE_COST.Alloy, note: 'Space Probe (75K base) & Mythril input (250)' },
    { id: 'Iridium', label: 'Iridium', goal: PROBE_BASE_COST.Iridium, note: 'Space Probe (12K base) & Mythril input (100)' },
    { id: 'Mythril', label: 'Mythril', goal: SPACE_DOCK_COST.Mythril, note: 'Space Dock (10K) + Space Probes (3.5K base)' },
    { id: 'Nano_Tube', label: 'Nano Tube', goal: TOTAL_BIOSEED_NANO, note: 'Space Dock (250K) + 100 Bioseeder Ship segments (1.2M)' },
    { id: 'Neutronium', label: 'Neutronium', goal: TOTAL_BIOSEED_NEUTRONIUM, note: '100 Bioseeder Ship segments (24K) + Nano Tube input' },
    { id: 'Elerium', label: 'Elerium', goal: TOTAL_BIOSEED_ELERIUM, note: '100 Bioseeder Ship segments (1K) + Lasers/Reactor techs' },
    { id: 'Steel', label: 'Steel', goal: SPACE_DOCK_COST.Steel + SEEDER_PER_SEGMENT.Steel * SEEDER_SEGMENTS, note: 'Space Dock (500K) + 100 Bioseeder Ship segments (2.5M)' },
    { id: 'Helium_3', label: 'Helium-3', goal: 75000, note: 'Prep Ship fuel (75K; 150K in Gravity Well)' },
    { id: 'Oil', label: 'Oil', goal: 12000, note: 'Moon Base / Mining Outpost upkeep & missions' },
    { id: 'Coal', label: 'Coal', goal: 100000, note: 'Nano Tubes tech (100K) & Factory Nano Tube input' }
  ];

  let state = {
    initialized: false,
    save: null,
    prevSave: null,
    vollchSettings: null
  };

  // =========================================================================
  // Recursive Bottleneck Resolver (grounded in Evolve/src/ cost & cap rules)
  // =========================================================================
  const MAX_RECURSION_DEPTH = 5;

  function creepAdjust(mult, save, sector) {
    let m = mult;
    if (save.race?.universe === 'micro') m -= 0.01;
    const creep = Number(save.genes?.creep || 0);
    if (creep > 0) m -= save.race?.no_crispr ? creep * 0.002 : creep * 0.01;
    if (save.race?.small) m -= 0.01;
    if (save.race?.compact) m -= 0.01;
    return Math.max(sector === 'space' ? 1.005 : 1.005, m);
  }

  function expCost(base, mult, count, save, sector, subtract) {
    return Math.max(0, Math.round((creepAdjust(mult, save, sector) ** count) * base) - (subtract || 0));
  }

  function buildResolverCatalog(ui) {
    const cnt = (s, sec, k) => Number(s[sec]?.[k]?.count || 0);
    const on = (s, sec, k) => {
      const o = s[sec]?.[k];
      return o ? Number(o.on != null ? o.on : o.count || 0) : 0;
    };
    const tl = (s, k) => Number(s.tech?.[k] || 0);

    return {
      'city:library': {
        id: 'city:library', section: 'city', key: 'library', name: 'Library', where: ui.city('Library'),
        raises: ['Knowledge'], reqs: { science: 2 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: s => Math.round((tl(s, 'science') >= 8 ? 175 : 125) * (tl(s, 'science') >= 5 ? 1 + Number(s.civic?.scientist?.workers || 0) * 0.12 : 1) * (tl(s, 'anthropology') >= 2 ? 1 + cnt(s, 'city', 'temple') * 0.05 : 1)),
        cost: s => { const c = cnt(s, 'city', 'library'); return { Money: expCost(45, 1.2, c, s, 'city'), Furs: expCost(22, 1.2, c, s, 'city'), Plywood: expCost(20, 1.2, c, s, 'city'), Brick: expCost(15, 1.2, c, s, 'city') }; }
      },
      'city:university': {
        id: 'city:university', section: 'city', key: 'university', name: 'University', where: ui.city('University'),
        raises: ['Knowledge'], reqs: { science: 1 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: s => {
          let g = (tl(s, 'science') >= 8 ? 700 : 500) * (1 + (tl(s, 'science') >= 4 ? cnt(s, 'city', 'library') * 0.02 : 0) + on(s, 'space', 'observatory') * 0.05);
          const sc = tl(s, 'supercollider');
          if (sc > 0) g *= 1 + sc / (tl(s, 'particles') >= 3 ? 12.5 : 25);
          return Math.round(g);
        },
        cost: s => { const c = cnt(s, 'city', 'university'); return { Money: expCost(900, 1.5, c, s, 'city', 500), Lumber: expCost(500, 1.36, c, s, 'city', 200), Stone: expCost(750, 1.36, c, s, 'city', 350) }; }
      },
      'city:wardenclyffe': {
        id: 'city:wardenclyffe', section: 'city', key: 'wardenclyffe', name: 'Wardenclyffe', where: ui.city('Wardenclyffe'),
        raises: ['Knowledge'], reqs: { high_tech: 1 }, powerCost: 2, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: s => {
          let g = 1000 + (s.city?.powered ? (tl(s, 'science') >= 7 ? 1500 : 1000) : 0);
          const sc = tl(s, 'supercollider');
          if (sc > 0) g *= 1 + sc / (tl(s, 'particles') >= 3 ? 12.5 : 25);
          return Math.round(g * (1 + cnt(s, 'space', 'satellite') * 0.04));
        },
        cost: s => { const c = cnt(s, 'city', 'wardenclyffe'); return { Money: expCost(5000, 1.22, c, s, 'city'), Knowledge: expCost(1000, 1.22, c, s, 'city'), Copper: expCost(500, 1.22, c, s, 'city'), Cement: expCost(350, 1.22, c, s, 'city'), Sheet_Metal: expCost(125, 1.2, c, s, 'city') }; }
      },
      'city:biolab': {
        id: 'city:biolab', section: 'city', key: 'biolab', name: 'Bioscience Lab', where: ui.city('Bioscience Lab'),
        raises: ['Knowledge'], reqs: { genetics: 1 }, powerCost: 2, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: () => 3000,
        cost: s => { const c = cnt(s, 'city', 'biolab'); return { Money: expCost(25000, 1.3, c, s, 'city'), Knowledge: expCost(5000, 1.3, c, s, 'city'), Copper: expCost(1250, 1.3, c, s, 'city'), Alloy: expCost(350, 1.3, c, s, 'city') }; }
      },
      'city:shed': {
        id: 'city:shed', section: 'city', key: 'shed', name: 'Shed / Warehouse', where: ui.city('Shed / Warehouse'),
        raises: ['Lumber', 'Stone', 'Copper', 'Iron', 'Aluminium', 'Cement', 'Coal', 'Steel', 'Titanium'], reqs: { storage: 1 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: (s, r) => ({ Lumber: 300, Stone: 300, Copper: 90, Iron: 125, Aluminium: 90, Cement: 100, Coal: 75, Steel: tl(s, 'storage') >= 3 ? 40 : 0, Titanium: tl(s, 'storage') >= 4 ? 20 : 0 }[r] || 0),
        cost: s => {
          const c = cnt(s, 'city', 'shed'); const st = tl(s, 'storage');
          const o = { Money: expCost(75, 1.22, c, s, 'city') };
          if (st < 4) o.Lumber = expCost(55, 1.32, c, s, 'city');
          if (st < 3) o.Stone = expCost(45, 1.32, c, s, 'city');
          if (st >= 4) o.Iron = expCost(22, 1.32, c, s, 'city');
          if (st >= 3) o.Cement = expCost(18, 1.32, c, s, 'city');
          return o;
        }
      },
      'city:warehouse': {
        id: 'city:warehouse', section: 'city', key: 'warehouse', name: 'Container Port', where: ui.city('Container Port'),
        raises: ['Containers', 'Alloy', 'Polymer', 'Iridium', 'Steel', 'Titanium'], reqs: { steel_container: 1 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: () => 20,
        cost: s => { const c = cnt(s, 'city', 'warehouse'); return { Money: expCost(400, 1.26, c, s, 'city'), Cement: expCost(75, 1.26, c, s, 'city'), Sheet_Metal: expCost(25, 1.25, c, s, 'city') }; }
      },
      'city:bank': {
        id: 'city:bank', section: 'city', key: 'bank', name: 'Bank', where: ui.city('Bank'),
        raises: ['Money'], reqs: { banking: 1 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: s => (tl(s, 'banking') >= 8 ? 100000 : tl(s, 'banking') >= 4 ? 25000 : 1800),
        cost: s => { const c = cnt(s, 'city', 'bank'); return { Money: expCost(250, 1.35, c, s, 'city'), Lumber: expCost(75, 1.32, c, s, 'city'), Stone: expCost(100, 1.35, c, s, 'city') }; }
      },
      'city:oil_depot': {
        id: 'city:oil_depot', section: 'city', key: 'oil_depot', name: 'Fuel Depot', where: ui.city('Fuel Depot'),
        raises: ['Oil', 'Helium_3', 'Uranium'], reqs: { oil: 2 }, powerCost: 0, notTraits: ['cataclysm', 'lone_survivor'],
        capGain: (_s, r) => (r === 'Oil' ? 1000 : r === 'Helium_3' ? 400 : 250),
        cost: s => { const c = cnt(s, 'city', 'oil_depot'); return { Money: expCost(2500, 1.46, c, s, 'city'), Cement: expCost(3750, 1.46, c, s, 'city'), Sheet_Metal: expCost(100, 1.45, c, s, 'city') }; }
      },
      'space:satellite': {
        id: 'space:satellite', section: 'space', key: 'satellite', name: 'Satellite', where: ui.homeSpace('Satellite'),
        raises: ['Knowledge'], reqs: { space: 2 }, powerCost: 0,
        capGain: s => 750 + Math.round(cnt(s, 'city', 'wardenclyffe') * 100),
        cost: s => { const c = cnt(s, 'space', 'satellite'); return { Money: expCost(72000, 1.22, c, s, 'space'), Knowledge: expCost(28000, 1.22, c, s, 'space'), Oil: expCost(3200, 1.22, c, s, 'space'), Alloy: expCost(8000, 1.22, c, s, 'space') }; }
      },
      'space:propellant_depot': {
        id: 'space:propellant_depot', section: 'space', key: 'propellant_depot', name: 'Propellant Depot', where: ui.homeSpace('Propellant Depot'),
        raises: ['Oil', 'Helium_3'], reqs: { space_explore: 1 }, powerCost: 0,
        capGain: (_s, r) => (r === 'Oil' ? 1250 : 1000),
        cost: s => { const c = cnt(s, 'space', 'propellant_depot'); return { Money: expCost(55000, 1.35, c, s, 'space'), Aluminium: expCost(22000, 1.35, c, s, 'space'), Oil: expCost(5500, 1.35, c, s, 'space') }; }
      },
      'space:moon_base': {
        id: 'space:moon_base', section: 'space', key: 'moon_base', name: 'Moon Base', where: ui.moon('Moon Base'),
        raises: ['Iridium'], reqs: { space: 3 }, powerCost: 4,
        capGain: () => 500,
        cost: s => { const c = cnt(s, 'space', 'moon_base'); return { Money: expCost(22000, 1.32, c, s, 'space'), Cement: expCost(18000, 1.32, c, s, 'space'), Alloy: expCost(7800, 1.32, c, s, 'space'), Polymer: expCost(12500, 1.32, c, s, 'space') }; }
      },
      'space:helium_mine': {
        id: 'space:helium_mine', section: 'space', key: 'helium_mine', name: 'Helium-3 Mine', where: ui.moon('Helium-3 Mine'),
        raises: ['Helium_3'], reqs: { space: 3, luna: 1 }, powerCost: 0, supportReq: { section: 'space', id: 'moon_base', need: 1, label: 'Moon Support' },
        capGain: () => 100,
        cost: s => { const c = cnt(s, 'space', 'helium_mine'); return { Money: expCost(38000, 1.35, c, s, 'space'), Aluminium: expCost(9000, 1.35, c, s, 'space'), Steel: expCost(17500, 1.35, c, s, 'space') }; }
      },
      'space:observatory': {
        id: 'space:observatory', section: 'space', key: 'observatory', name: 'Observatory', where: ui.moon('Observatory'),
        raises: ['Knowledge'], reqs: { science: 9, luna: 1 }, powerCost: 0, supportReq: { section: 'space', id: 'moon_base', need: 1, label: 'Moon Support' },
        capGain: () => 5000,
        cost: s => { const c = cnt(s, 'space', 'observatory'); return { Money: expCost(200000, 1.28, c, s, 'space'), Knowledge: expCost(69000, 1.28, c, s, 'space'), Stone: expCost(125000, 1.28, c, s, 'space'), Iron: expCost(65000, 1.28, c, s, 'space'), Iridium: expCost(1250, 1.28, c, s, 'space') }; }
      },
      'space:spaceport': {
        id: 'space:spaceport', section: 'space', key: 'spaceport', name: 'Spaceport', where: ui.red('Spaceport'),
        raises: [], reqs: { space: 4 }, powerCost: 5,
        capGain: () => 0,
        cost: s => { const c = cnt(s, 'space', 'spaceport'); return { Money: expCost(47500, 1.32, c, s, 'space'), Iridium: expCost(1750, 1.32, c, s, 'space'), Mythril: expCost(25, 1.32, c, s, 'space'), Titanium: expCost(22500, 1.32, c, s, 'space') }; }
      },
      'space:garage': {
        id: 'space:garage', section: 'space', key: 'garage', name: 'Garage', where: ui.red('Garage'),
        raises: ['Copper', 'Iron', 'Cement', 'Steel', 'Titanium', 'Alloy', 'Nano_Tube', 'Neutronium'], reqs: { mars: 1 }, powerCost: 0,
        capGain: (_s, r) => ({ Copper: 6500, Iron: 5500, Cement: 6000, Steel: 4500, Titanium: 3500, Alloy: 2500, Nano_Tube: 25000, Neutronium: 125 }[r] || 0),
        cost: s => { const c = cnt(s, 'space', 'garage'); return { Money: expCost(75000, 1.28, c, s, 'space'), Iron: expCost(12000, 1.28, c, s, 'space'), Brick: expCost(3000, 1.28, c, s, 'space'), Sheet_Metal: expCost(1500, 1.28, c, s, 'space') }; }
      },
      'space:exotic_lab': {
        id: 'space:exotic_lab', section: 'space', key: 'exotic_lab', name: 'Exotic Materials Lab', where: ui.red('Exotic Materials Lab'),
        raises: ['Knowledge', 'Elerium'], reqs: { mars: 5 }, powerCost: 0, supportReq: { section: 'space', id: 'spaceport', need: 1, label: 'Red Support' },
        capGain: (_s, r) => (r === 'Knowledge' ? 500 : 10),
        cost: s => { const c = cnt(s, 'space', 'exotic_lab'); return { Money: expCost(750000, 1.28, c, s, 'space'), Steel: expCost(100000, 1.28, c, s, 'space'), Mythril: expCost(1000, 1.28, c, s, 'space'), Elerium: Math.max(0, expCost(20, 1.28, c, s, 'space', 4)) }; }
      },
      'space:gas_storage': {
        id: 'space:gas_storage', section: 'space', key: 'gas_storage', name: 'Fuel Depot (Gas Giant)', where: ui.gas('Fuel Depot'),
        raises: ['Oil', 'Helium_3', 'Uranium'], reqs: { gas_giant: 1 }, powerCost: 0,
        capGain: (_s, r) => (r === 'Oil' ? 3500 : r === 'Helium_3' ? 2500 : 1000),
        cost: s => { const c = cnt(s, 'space', 'gas_storage'); return { Money: expCost(125000, 1.32, c, s, 'space'), Iridium: expCost(3000, 1.32, c, s, 'space'), Sheet_Metal: expCost(2000, 1.32, c, s, 'space'), Helium_3: expCost(1000, 1.32, c, s, 'space') }; }
      },
      'space:outpost': {
        id: 'space:outpost', section: 'space', key: 'outpost', name: 'Mining Outpost', where: ui.gasMoon('Mining Outpost'),
        raises: ['Neutronium'], reqs: { gas_moon: 1 }, powerCost: 3,
        capGain: () => 500,
        cost: s => { const c = cnt(s, 'space', 'outpost'); return { Money: expCost(666000, 1.3, c, s, 'space'), Titanium: expCost(18000, 1.3, c, s, 'space'), Iridium: expCost(2500, 1.3, c, s, 'space'), Helium_3: expCost(6000, 1.3, c, s, 'space'), Mythril: expCost(300, 1.3, c, s, 'space') }; }
      },
      'space:space_station': {
        id: 'space:space_station', section: 'space', key: 'space_station', name: 'Space Station', where: ui.belt('Space Station'),
        raises: ['Elerium'], reqs: { asteroid: 2 }, powerCost: 3,
        capGain: s => (tl(s, 'asteroid') >= 5 ? 5 : 0),
        cost: s => { const c = cnt(s, 'space', 'space_station'); return { Money: expCost(250000, 1.3, c, s, 'space'), Iron: expCost(85000, 1.3, c, s, 'space'), Polymer: expCost(18000, 1.3, c, s, 'space'), Iridium: expCost(2800, 1.28, c, s, 'space'), Helium_3: expCost(2000, 1.3, c, s, 'space'), Mythril: expCost(75, 1.25, c, s, 'space') }; }
      },
      'space:elerium_contain': {
        id: 'space:elerium_contain', section: 'space', key: 'elerium_contain', name: 'Elerium Storage', where: ui.dwarf('Elerium Storage'),
        raises: ['Elerium'], reqs: { dwarf: 1 }, powerCost: 6,
        capGain: () => 100,
        cost: s => { const c = cnt(s, 'space', 'elerium_contain'); return { Money: expCost(800000, 1.28, c, s, 'space'), Cement: expCost(120000, 1.28, c, s, 'space'), Iridium: expCost(50000, 1.28, c, s, 'space'), Neutronium: expCost(250, 1.28, c, s, 'space') }; }
      },
      'space:star_dock': {
        id: 'space:star_dock', section: 'space', key: 'star_dock', name: 'Space Dock', where: ui.gas('Space Dock'),
        raises: [], reqs: { genesis: 3 }, powerCost: 0, maxCount: 1,
        capGain: () => 0,
        cost: () => ({ Money: 1500000, Steel: 500000, Helium_3: 10000, Nano_Tube: 250000, Mythril: 10000 })
      },
      'tech:genesis_ship': {
        id: 'tech:genesis_ship', section: 'tech', key: 'genesis_ship', name: 'Genesis Ship', where: ui.research('Genesis Ship'),
        raises: [], reqs: { genesis: 4 }, powerCost: 0, doneCheck: s => tl(s, 'genesis') >= 5,
        capGain: () => 0,
        cost: () => ({ Knowledge: 425000 })
      },
      'tech:nano_tubes': {
        id: 'tech:nano_tubes', section: 'tech', key: 'nano_tubes', name: 'Nano Tubes', where: ui.research('Nano Tubes'),
        raises: [], reqs: { high_tech: 10 }, powerCost: 0, doneCheck: s => tl(s, 'nano') >= 1,
        capGain: () => 0,
        cost: () => ({ Knowledge: 375000, Coal: 100000, Neutronium: 1000 })
      }
    };
  }

  function resolveAction(actionId, save, catalog, visited = new Set(), depth = 0) {
    const entry = catalog[actionId];
    if (!entry) return { id: actionId, status: 'unknown', tier: 4, chain: [] };
    if (visited.has(actionId) || depth > MAX_RECURSION_DEPTH) {
      return { id: actionId, name: entry.name, status: 'circular', tier: 4, chain: [] };
    }
    if (entry.doneCheck && entry.doneCheck(save)) return { id: actionId, name: entry.name, status: 'done', tier: 0, chain: [] };
    if (entry.maxCount && Number(save[entry.section]?.[entry.key]?.count || 0) >= entry.maxCount) {
      return { id: actionId, name: entry.name, status: 'done', tier: 0, chain: [] };
    }
    if (entry.notTraits && entry.notTraits.some(t => Boolean(save.race?.[t]))) {
      return { id: actionId, name: entry.name, status: 'locked', tier: 4, chain: [] };
    }
    for (const [k, need] of Object.entries(entry.reqs || {})) {
      if (techLevel(save, k) < need) {
        return { id: actionId, name: entry.name, where: entry.where, status: 'locked', tier: 4, reason: `Requires ${k} >= ${need}`, chain: [] };
      }
    }

    const nextVisited = new Set(visited);
    nextVisited.add(actionId);
    const costs = entry.cost(save);
    const capBlockers = [];
    const shortages = [];
    let maxWaitSec = 0;

    for (const [resId, qty] of Object.entries(costs)) {
      if (!qty || qty <= 0) continue;
      const r = resInfo(save, resId);
      if (r.max > 0 && qty > r.max) {
        capBlockers.push({ resId, cost: qty, max: r.max, deficit: qty - r.max });
      } else if (r.amount < qty) {
        const waitSec = r.diff > 0 ? Math.ceil((qty - r.amount) / r.diff) : Infinity;
        if (waitSec > maxWaitSec) maxWaitSec = waitSec;
        shortages.push({ resId, deficit: qty - r.amount, waitSec });
      }
    }

    const powerMW = Number(save.city?.power || 0);
    const powerBlocked = entry.powerCost > 0 && powerMW < entry.powerCost;
    let supportBlocked = false;
    if (entry.supportReq) {
      const prov = save[entry.supportReq.section]?.[entry.supportReq.id];
      const free = (prov && Number(prov.on || 0) > 0) ? Math.max(0, Number(prov.s_max || 0) - Number(prov.support || 0)) : 0;
      supportBlocked = free < entry.supportReq.need;
    }

    if (capBlockers.length > 0) {
      const unblockers = [];
      for (const blk of capBlockers) {
        const cands = Object.values(catalog)
          .filter(c => c.id !== actionId && c.raises.includes(blk.resId) && c.capGain(save, blk.resId) > 0)
          .map(c => ({ cand: c, gain: c.capGain(save, blk.resId), res: resolveAction(c.id, save, catalog, nextVisited, depth + 1) }))
          .filter(x => x.res.status !== 'circular' && x.res.status !== 'locked' && x.res.status !== 'done');
        const rOrd = { ready: 0, farmable: 1, power_blocked: 2, support_blocked: 2, cap_blocked: 3 };
        cands.sort((a, b) => ((rOrd[a.res.status] ?? 9) - (rOrd[b.res.status] ?? 9)) || ((a.res.maxWaitSec || 0) - (b.res.maxWaitSec || 0)) || (b.gain - a.gain));
        if (cands[0]) unblockers.push({ forResource: blk.resId, deficit: blk.deficit, best: cands[0].res, gain: cands[0].gain });
      }
      const chain = [];
      unblockers.forEach(u => { if (u.best.chain) chain.push(...u.best.chain); chain.push(u.best); });
      return {
        id: actionId, name: entry.name, where: entry.where, status: 'cap_blocked', tier: 3,
        capBlockers, unblockers, chain,
        reason: `Cap-blocked: ${capBlockers.map(b => `${b.resId} cost ${fmt(b.cost)} > max ${fmt(b.max)}`).join(', ')}`
      };
    }
    if (powerBlocked) return { id: actionId, name: entry.name, where: entry.where, status: 'power_blocked', tier: 2, chain: [], reason: `Needs ${entry.powerCost} MW (have ${fmt(powerMW)} MW)` };
    if (supportBlocked) return { id: actionId, name: entry.name, where: entry.where, status: 'support_blocked', tier: 2, chain: [], reason: `Needs ${entry.supportReq.need} ${entry.supportReq.label}` };
    if (shortages.length > 0) return { id: actionId, name: entry.name, where: entry.where, status: 'farmable', tier: 2, shortages, maxWaitSec, chain: [], reason: `Within cap; waiting on ${shortages.map(s => `${s.resId} (${fmt(s.deficit)} short)`).join(', ')}` };
    return { id: actionId, name: entry.name, where: entry.where, status: 'ready', tier: 1, maxWaitSec: 0, chain: [], reason: 'Immediately buildable (cost ≤ cap & funds ready)' };
  }

  // Transient Negative vs Real Bottleneck Classifier
  function classifyNegativeRate(id, res, save) {
    if (res.diff >= 0) return { severity: 'ok', tags: [], timeToEmptySec: Infinity, ratio: res.max > 0 ? res.amount / res.max : 1 };
    const ratio = res.max > 0 ? res.amount / res.max : 1;
    const tte = res.amount / Math.abs(res.diff);
    const season = Number(save.city?.calendar?.season ?? -1);
    const weather = Number(save.city?.calendar?.weather ?? -1);
    const powerMW = Number(save.city?.power ?? 0);
    const tags = [];
    const isSeasonalFood = id === 'Food' && (season === 3 || weather === 0);
    if (isSeasonalFood) tags.push('seasonal dip');
    if (res.trade < 0) tags.push(`export route ${res.trade}`);
    if (powerMW < 0) tags.push('power shortage');
    let severity = 'critical';
    if (isSeasonalFood && tte >= 30) {
      severity = 'transient';
    } else if (res.amount > 0 && ratio >= 0.20 && tte >= 60) {
      severity = 'transient';
    }
    return { severity, tags, timeToEmptySec: tte, ratio };
  }

  // Two-Save Snapshot Diff Helper
  function diffSaveSnapshots(s1, s2, catalog) {
    const deltaDays = Number(s2.stats?.days || 0) - Number(s1.stats?.days || 0);
    const stalled = [];
    const recoveredDips = [];
    const capIncreases = [];
    const allRes = new Set([...Object.keys(s1.resource || {}), ...Object.keys(s2.resource || {})]);
    for (const id of allRes) {
      const r1 = s1.resource?.[id];
      const r2 = s2.resource?.[id];
      if (!r2 || !r2.display) continue;
      if (id === s2.race?.species || id === 'Crates' || id === 'Containers' || id === 'Genes' || id === 'Horseshoe') continue;
      const a1 = Number(r1?.amount || 0), a2 = Number(r2?.amount || 0);
      const m1 = Number(r1?.max ?? -1), m2 = Number(r2?.max ?? -1);
      const d1 = Number(r1?.diff || 0), d2 = Number(r2?.diff || 0);
      if (m1 > 0 && m2 > m1) capIncreases.push({ id, from: m1, to: m2, delta: m2 - m1 });
      if ((d1 <= 0 && d2 <= 0) || (m2 > 0 && a2 < m2 * 0.95 && a2 <= a1 && d2 <= 0)) {
        stalled.push({ id, a1, a2, d1, d2 });
      } else if (d1 < 0 && (d2 > 0 || a2 > a1)) {
        recoveredDips.push({ id, a1, a2, d1, d2 });
      }
    }
    const built = [];
    for (const sec of ['city', 'space']) {
      for (const [k, obj] of Object.entries(s2[sec] || {})) {
        const diff = Number(obj?.count || 0) - Number(s1[sec]?.[k]?.count || 0);
        if (diff > 0) {
          const cat = catalog[`${sec}:${k}`];
          built.push({ id: `${sec}:${k}`, name: cat ? cat.name : k, delta: diff, raises: cat ? cat.raises : [] });
        }
      }
    }
    const techsGained = [];
    for (const [k, v2] of Object.entries(s2.tech || {})) {
      const v1 = Number(s1.tech?.[k] || 0);
      if (Number(v2) > v1) techsGained.push({ key: k, from: v1, to: Number(v2) });
    }
    return { deltaDays, stalled, recoveredDips, capIncreases, built, techsGained };
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function titleCase(str) {
    return String(str || 'unknown').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  function fmt(num, digits) {
    const n = Number(num);
    if (!Number.isFinite(n)) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e9) return (n / 1e9).toFixed(digits ?? 2) + 'B';
    if (abs >= 1e6) return (n / 1e6).toFixed(digits ?? 2) + 'M';
    if (abs >= 1e4) return (n / 1e3).toFixed(digits ?? 1) + 'K';
    if (abs >= 100) return Math.round(n).toLocaleString();
    if (abs >= 1) return n.toFixed(digits ?? (Number.isInteger(n) ? 0 : 2));
    if (abs === 0) return '0';
    return n.toFixed(digits ?? 2);
  }

  function fmtRate(diff) {
    const n = Number(diff) || 0;
    const prefix = n > 0 ? '+' : '';
    return `${prefix}${fmt(n, 2)}/s`;
  }

  function techLevel(save, key) {
    return Number(save.tech?.[key] || 0);
  }

  function resInfo(save, id) {
    const r = save.resource?.[id] || {};
    return {
      display: Boolean(r.display),
      amount: Number(r.amount || 0),
      max: Number(r.max ?? -1),
      diff: Number(r.diff || 0),
      trade: Number(r.trade || 0)
    };
  }

  function structInfo(save, section, id) {
    const s = save[section]?.[id] || {};
    return {
      count: Number(s.count || 0),
      on: s.on != null ? Number(s.on) : Number(s.count || 0),
      support: Number(s.support || 0),
      s_max: Number(s.s_max || 0)
    };
  }

  // Exact planet/system UI breadcrumb builder for the player's species
  function getPlanetNames(speciesId) {
    const entry = SPECIES_SOLAR[speciesId] || {};
    return {
      home: entry.home || 'Homeworld',
      red: entry.red || 'Red Planet',
      hell: entry.hell || 'Hell Planet',
      gas: entry.gas || 'Gas Giant',
      gas_moon: entry.gas_moon || 'Gas Moon',
      dwarf: entry.dwarf || 'Dwarf Planet'
    };
  }

  function makePaths(planets) {
    return {
      city: (name) => `Civilization → City → ${name}`,
      homeSpace: (name) => `Civilization → Space → ${planets.home} (Home) → ${name}`,
      moon: (name) => `Civilization → Space → Moon → ${name}`,
      red: (name) => `Civilization → Space → ${planets.red} (Red Planet) → ${name}`,
      hell: (name) => `Civilization → Space → ${planets.hell} (Hell Planet) → ${name}`,
      sun: (name) => `Civilization → Space → Sun → ${name}`,
      gas: (name) => `Civilization → Space → ${planets.gas} (Gas Giant) → ${name}`,
      gasMoon: (name) => `Civilization → Space → ${planets.gas_moon} (Gas Moon) → ${name}`,
      belt: (name) => `Civilization → Space → Asteroid Belt → ${name}`,
      dwarf: (name) => `Civilization → Space → ${planets.dwarf} (Dwarf Planet) → ${name}`,
      spaceDock: (name) => `Civilization → Space → ${planets.gas} (Gas Giant) → Space Dock → ${name}`,
      job: (name) => `Civics → Government → Jobs → ${name}`,
      crafter: (mat) => `Civics → Government → Crafters Assigned → ${mat}`,
      factory: (prod) => `Civics → Industry → Factory → ${prod}`,
      research: (tech) => `Research → ${tech}`
    };
  }

  // Exact universeAffix & masteryType port from Evolve/src/achieve.js:294-316 & functions.js:1376-1416
  function universeAffix(universe) {
    switch (universe) {
      case 'evil': return 'e';
      case 'antimatter': return 'a';
      case 'micro': return 'm';
      case 'heavy': return 'h';
      case 'magic': return 'mg';
      default: return 'l';
    }
  }

  function calcMasteryPercent(save) {
    const challengeGene = Number(save.genes?.challenge || 0);
    if (challengeGene < 2) return 0;

    const universe = save.race?.universe || 'standard';
    const affix = universeAffix(universe);
    const achieves = save.stats?.achieve || {};
    let aLvl = 0;
    let uLvl = 0;

    Object.keys(achieves).forEach(key => {
      const a = achieves[key];
      if (!a) return;
      aLvl += Math.min(5, Number(a.l || 0));
      if (a[affix]) uLvl += Math.min(5, Number(a[affix] || 0));
    });

    let mRate = universe === 'standard' ? 0.25 : 0.15;
    let uRate = challengeGene >= 3 ? 0.15 : 0.1;
    if (challengeGene >= 4 && universe !== 'standard') {
      mRate += 0.05;
      uRate -= 0.05;
    }

    const corrupted = Number(save.stats?.achieve?.corrupted?.l || 0);
    const grandmaster = Number(save.stats?.feat?.grandmaster || 0);
    const perkRank = (grandmaster > 0 && corrupted > 0) ? Math.min(corrupted, grandmaster) : 0;
    if (perkRank > 0) {
      mRate *= 1 + perkRank / 100;
      uRate *= 1 + perkRank / 100;
    }

    if (save.race?.weak_mastery && universe === 'antimatter') {
      mRate /= 10;
      uRate /= 10;
    }
    if (save.race?.nerfed) {
      const div = universe === 'antimatter' ? 5 : 2;
      mRate /= div;
      uRate /= div;
    }

    return aLvl * mRate + (universe !== 'standard' ? uLvl * uRate : 0);
  }

  function detectPhase(save) {
    if (Object.keys(save.galaxy || {}).length > 0 || techLevel(save, 'xeno') >= 1) return 'Intergalactic';
    if (Object.keys(save.interstellar || {}).length > 0 || techLevel(save, 'genesis') >= 6) return 'Interstellar';
    if (techLevel(save, 'genesis') >= 1 || techLevel(save, 'dwarf') >= 1 || techLevel(save, 'nano') >= 1 || techLevel(save, 'high_tech') >= 9) {
      return 'Deep Space';
    }
    if (techLevel(save, 'space') >= 1) return 'Space';
    if (techLevel(save, 'high_tech') >= 4 || techLevel(save, 'foundry') >= 5) return 'Mid Game';
    return 'Early Game';
  }

  // --- Save Decoder (100% Client-Side) ---
  function decodeSaveString(rawInput) {
    const cleaned = String(rawInput || '').trim().replace(/\s+/g, '');
    if (!cleaned) {
      throw new Error('Paste an Evolve exported save string or upload a .txt save file first.');
    }
    if (typeof window.LZString === 'undefined' || typeof window.LZString.decompressFromBase64 !== 'function') {
      throw new Error('Local LZ-String decoder (vendor/lz-string.min.js) failed to load.');
    }

    const jsonStr = cleaned.startsWith('{') ? cleaned : window.LZString.decompressFromBase64(cleaned);
    if (!jsonStr || typeof jsonStr !== 'string') {
      throw new Error('Could not decompress save string. Make sure you copied the full Evolve base64 export (Settings → Export).');
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (_err) {
      throw new Error('Decompressed data is not valid JSON. The save string may be truncated or corrupted.');
    }

    if (!parsed || typeof parsed !== 'object' || !parsed.race || !parsed.resource || !parsed.tech) {
      throw new Error('This JSON does not look like an Evolve save file (missing race/resource/tech fields).');
    }

    return parsed;
  }

  // --- Ground-Truth Bioseed Analyzer ---
  function analyzeSave(save, vollchSettings, prevSave) {
    const race = save.race || {};
    const speciesId = race.species || 'unknown';
    const genus = SPECIES_GENUS[speciesId] || 'unknown';
    const planets = getPlanetNames(speciesId);
    const ui = makePaths(planets);
    const resolverCatalog = buildResolverCatalog(ui);
    const snapshotDiff = prevSave ? diffSaveSnapshots(prevSave, save, resolverCatalog) : null;
    const universe = race.universe || 'standard';
    const activeChallenges = Object.keys(CHALLENGE_LABELS).filter(k => Boolean(race[k]));
    const noCraft = Boolean(race.no_craft);
    const noTrade = Boolean(race.no_trade);

    const plasmids = Number(save.prestige?.Plasmid?.count || 0);
    const antiPlasmids = Number(save.prestige?.AntiPlasmid?.count || 0);
    const phage = Number(save.prestige?.Phage?.count || 0);
    const mastery = calcMasteryPercent(save);
    const phase = detectPhase(save);
    const days = Number(save.stats?.days || 0);
    const version = save.version || save.stats?.version || '—';

    // Resources
    const knowledge = resInfo(save, 'Knowledge');
    const alloy = resInfo(save, 'Alloy');
    const iridium = resInfo(save, 'Iridium');
    const mythril = resInfo(save, 'Mythril');
    const nano = resInfo(save, 'Nano_Tube');
    const neutronium = resInfo(save, 'Neutronium');
    const elerium = resInfo(save, 'Elerium');
    const steel = resInfo(save, 'Steel');
    const polymer = resInfo(save, 'Polymer');
    const coal = resInfo(save, 'Coal');
    const oil = resInfo(save, 'Oil');
    const helium = resInfo(save, 'Helium_3');
    const money = resInfo(save, 'Money');

    // Structures
    const university = structInfo(save, 'city', 'university');
    const library = structInfo(save, 'city', 'library');
    const wardenclyffe = structInfo(save, 'city', 'wardenclyffe');
    const foundry = structInfo(save, 'city', 'foundry');
    const factory = structInfo(save, 'city', 'factory');
    const storageYard = structInfo(save, 'city', 'storage_yard');
    const oilDepot = structInfo(save, 'city', 'oil_depot');
    const massDriver = structInfo(save, 'city', 'mass_driver');
    const coalPower = structInfo(save, 'city', 'coal_power');
    const oilPower = structInfo(save, 'city', 'oil_power');
    const fissionPower = structInfo(save, 'city', 'fission_power');

    const satellite = structInfo(save, 'space', 'satellite');
    const propDepot = structInfo(save, 'space', 'propellant_depot');
    const moonBase = structInfo(save, 'space', 'moon_base');
    const iridiumMine = structInfo(save, 'space', 'iridium_mine');
    const observatory = structInfo(save, 'space', 'observatory');
    const spaceport = structInfo(save, 'space', 'spaceport');
    const livingQuarters = structInfo(save, 'space', 'living_quarters');
    const garage = structInfo(save, 'space', 'garage');
    const fabrication = structInfo(save, 'space', 'fabrication');
    const ziggurat = structInfo(save, 'space', 'ziggurat');
    const geothermal = structInfo(save, 'space', 'geothermal');
    const swarmControl = structInfo(save, 'space', 'swarm_control');
    const swarmSat = structInfo(save, 'space', 'swarm_satellite');
    const gasStorage = structInfo(save, 'space', 'gas_storage');
    const spaceDock = structInfo(save, 'space', 'star_dock');
    const outpost = structInfo(save, 'space', 'outpost');
    const drone = structInfo(save, 'space', 'drone');
    const spaceStation = structInfo(save, 'space', 'space_station');
    const eleriumShip = structInfo(save, 'space', 'elerium_ship');
    const iridiumShip = structInfo(save, 'space', 'iridium_ship');
    const ironShip = structInfo(save, 'space', 'iron_ship');
    const eleriumStorage = structInfo(save, 'space', 'elerium_contain');
    const eReactor = structInfo(save, 'space', 'e_reactor');

    const probes = structInfo(save, 'starDock', 'probes');
    const seeder = structInfo(save, 'starDock', 'seeder');

    const powerMW = Number(save.city?.power || 0);
    const genesisStage = techLevel(save, 'genesis');
    const dwarfUnlocked = techLevel(save, 'dwarf') >= 1;
    const nanoUnlocked = techLevel(save, 'nano') >= 1;
    const prepCostHe = race.gravity_well ? 150000 : 75000;

    // Missing Bioseed techs
    const missingTechs = BIOSEED_TECHS.filter(t => techLevel(save, t.req[0]) < t.req[1]);
    const remainingTechKnowledge = missingTechs.reduce((acc, t) => acc + t.knowledge, 0);

    // Jobs
    const crafterJob = save.civic?.craftsman || {};
    const colonistJob = save.civic?.colonist || {};
    const spaceMinerJob = save.civic?.space_miner || {};
    const spaceMinerWorkers = Number(spaceMinerJob.workers || 0);
    const spaceMinerMax = Number(spaceMinerJob.max || 0);

    // Asteroid Belt Support math (Evolve/src/space.js:2165-2336)
    // Space Station grants 3 Space Miner slots; each Elerium Ship uses 2 support, Iridium/Iron Ship uses 1
    const beltSupportCap = spaceStation.s_max > 0 ? spaceStation.s_max : spaceMinerWorkers;
    const beltSupportUsed = (eleriumShip.on * 2) + iridiumShip.on + ironShip.on;
    const beltShipDemand = (eleriumShip.count * 2) + iridiumShip.count + ironShip.count;
    const beltSupportFree = Math.max(0, beltSupportCap - beltSupportUsed);
    const highValueUnpowered = (eleriumShip.count - eleriumShip.on) + (iridiumShip.count - iridiumShip.on);

    // Foundry assignments
    const fObj = save.city?.foundry || {};
    const activeCrafts = BIOSEED_CRAFTABLES.map(c => ({
      ...c,
      assigned: Number(fObj[c.id] || 0),
      res: resInfo(save, c.id)
    }));
    const totalCraftersMax = Number(crafterJob.max || foundry.count || 0);
    const totalCraftersAssigned = activeCrafts.reduce((sum, c) => sum + c.assigned, 0);
    const zeroAssignedCrafts = activeCrafts.filter(c => c.res.display && c.assigned === 0);
    const singleDumpCraft = activeCrafts.find(c => totalCraftersMax >= 4 && c.assigned >= totalCraftersMax);

    // Factory assignments
    const facObj = save.city?.factory || {};
    const facTotal = Number(facObj.count || 0);
    const facOn = Number(facObj.on || 0);
    const facAlloy = Number(facObj.Alloy || 0);
    const facPolymer = Number(facObj.Polymer || 0);
    const facNano = Number(facObj.Nano || 0);
    const facStanene = Number(facObj.Stanene || 0);

    // Collections
    const bottlenecks = [];
    const immediateFixes = [];
    const stages = [
      { id: 1, title: 'Stage 1: Active Bottlenecks & Deficit Fixes', sub: 'Fix starved inputs, power shortfalls, crafter/factory stalls, and Belt support traps first.', items: [] },
      { id: 2, title: 'Stage 2: Unlock Prerequisites & Storage Caps', sub: 'Clear Knowledge, Elerium, Fuel, and Material storage ceilings + key mission unlocks.', items: [] },
      { id: 3, title: 'Stage 3: Core Bioseed Production Scaling', sub: 'Multiply Iridium, Neutronium, Elerium, Alloy, Mythril, and Nano Tube output.', items: [] },
      { id: 4, title: 'Stage 4: Final Assembly & Launch', sub: 'Build Space Dock, Probes, 100 Bioseeder Ship segments, Prep Ship, and launch.', items: [] }
    ];
    const vollchTips = [];

    function addBottleneck(severity, title, desc, where, idTag, meta, tier, chain) {
      bottlenecks.push({ severity, title, desc, where: where || '', idTag: idTag || '', meta: meta || '', tier: tier || 0, chain: chain || '' });
    }
    function addFix(severity, title, desc, where, idTag, tier, chain) {
      immediateFixes.push({ severity, title, desc, where: where || '', idTag: idTag || '', tier: tier || 0, chain: chain || '' });
    }
    function addStageItem(stageNum, severity, title, desc, where, idTag, meta, tier, chain) {
      stages[stageNum - 1].items.push({ severity, title, desc, where: where || '', idTag: idTag || '', meta: meta || '', tier: tier || 0, chain: chain || '' });
    }
    function addVollchTip(severity, key, title, desc) {
      vollchTips.push({ severity, key, title, desc });
    }

    // ------------------------------------------------------------------
    // STAGE 1 & IMMEDIATE FIXES: Power, Inputs, Crafters, Factory, Belt Support
    // ------------------------------------------------------------------

    // Power
    if (powerMW < 0) {
      const pwrName = (techLevel(save, 'elerium') >= 2 && elerium.max >= 180) ? 'Elerium Reactor' : 'Geothermal Plant';
      const pwrWhere = pwrName === 'Elerium Reactor' ? ui.dwarf('Elerium Reactor') : ui.hell('Geothermal Plant');
      const pwrId = pwrName === 'Elerium Reactor' ? 'space-e_reactor' : 'space-geothermal';
      addBottleneck('critical', `Power Deficit (${fmt(powerMW)} MW)`, 'Negative power browns out Space buildings — threatening Elerium Storage cap, Mining Outpost Neutronium, Moon/Red support, and Factories.', pwrWhere, pwrId, `CoalPwr ${coalPower.on}/${coalPower.count} · OilPwr ${oilPower.on}/${oilPower.count} · Fission ${fissionPower.on}/${fissionPower.count} · Geo ${geothermal.on}/${geothermal.count} · E-Reactor ${eReactor.on}/${eReactor.count}`);
      addFix('critical', `Restore Power Margin (${pwrName})`, `Power is ${fmt(powerMW)} MW. Build ${pwrName} (or Fission Reactor / Swarm Satellites) to restore Space buildings.`, pwrWhere, pwrId);
      addStageItem(1, 'critical', pwrName, `Power is negative (${fmt(powerMW)} MW). Add generation before expanding Space support or Elerium Storage.`, pwrWhere, pwrId);
    } else if (powerMW < 10) {
      addBottleneck('warning', `Low Power Buffer (+${fmt(powerMW)} MW)`, 'One new Elerium Storage (6 MW) or Spaceport (5 MW) will drop power near zero. Build spare generation before expanding.', ui.hell('Geothermal Plant'), 'space-geothermal', `Geo ${geothermal.on}/${geothermal.count} · Swarm ${swarmSat.count}/${swarmControl.s_max} · E-Reactor ${eReactor.on}/${eReactor.count}`);
      addStageItem(1, 'warning', 'Geothermal Plant / Swarm Satellite', `Only +${fmt(powerMW)} MW spare. One Elerium Storage needs 6 MW and one Spaceport needs 5 MW.`, ui.hell('Geothermal Plant'), 'space-geothermal', 'Geothermal: +8 MW (0.5 He-3/s)');
    } else {
      addBottleneck('ok', `Power Surplus (+${fmt(powerMW)} MW)`, 'Healthy energy headroom for Space expansion.', ui.hell('Geothermal Plant'), 'space-geothermal', `Geo ${geothermal.on}/${geothermal.count} · Swarm ${swarmSat.count}/${swarmControl.s_max} · E-Reactor ${eReactor.on}/${eReactor.count}`);
    }

    // Input Starvation Chains — distinguish Transient vs Critical (<20% cap or <60s TTE)
    const deficitChecks = [
      { id: 'Alloy', res: alloy, msg: `Alloy is ${fmtRate(alloy.diff)} (${fmt(alloy.amount)} stored), stalling Mythril crafting, Moon/Red buildings, and Space Probes.`, fixTitle: `Fix Alloy Deficit (${fmtRate(alloy.diff)})`, bnTitle: `Alloy Deficit (${fmtRate(alloy.diff)})`, where: ui.factory('Alloy'), idTag: 'city-factory', meta: `Alloy factories: ${facAlloy}/${facOn}`, stageTitle: 'Factory → Alloy' },
      { id: 'Neutronium', res: neutronium, msg: `Neutronium is ${fmtRate(neutronium.diff)} (${fmt(neutronium.amount)} stored), stalling Nano Tube production and 100 Bioseeder Ship segments.`, fixTitle: `Fix Neutronium Deficit (${fmtRate(neutronium.diff)})`, bnTitle: `Neutronium Deficit (${fmtRate(neutronium.diff)})`, where: ui.gasMoon('Mining Outpost'), idTag: 'space-outpost', meta: `Outposts: ${outpost.on}/${outpost.count} · Drones: ${drone.count}`, stageTitle: 'Mining Outpost / Mining Drone' },
      { id: 'Coal', res: coal, skip: !nanoUnlocked, msg: `Coal is ${fmtRate(coal.diff)} (${fmt(coal.amount)} stored), starving Nano Tube factories.`, fixTitle: `Fix Coal Deficit (${fmtRate(coal.diff)})`, bnTitle: `Coal Deficit (${fmtRate(coal.diff)})`, where: ui.city('Coal Mine'), idTag: 'city-coal_mine', meta: `Coal: ${fmt(coal.amount)}/${fmt(coal.max)}`, stageTitle: null },
      { id: 'Helium_3', res: helium, msg: `Helium-3 is ${fmtRate(helium.diff)} (${fmt(helium.amount)} stored), threatening Spaceport, Space Station, Geothermal Plant, and Prep Ship fuel.`, fixTitle: `Fix Helium-3 Deficit (${fmtRate(helium.diff)})`, bnTitle: `Helium-3 Deficit (${fmtRate(helium.diff)})`, where: ui.gas('Helium-3 Collector'), idTag: 'space-gas_mining', meta: `He-3: ${fmt(helium.amount)}/${fmt(helium.max)}`, stageTitle: 'Helium-3 Collector' },
      { id: 'Oil', res: oil, msg: `Oil is ${fmtRate(oil.diff)} (${fmt(oil.amount)} stored), threatening Moon Bases and Mining Outposts (Neutronium).`, fixTitle: `Fix Oil Deficit (${fmtRate(oil.diff)})`, bnTitle: `Oil Deficit (${fmtRate(oil.diff)})`, where: ui.gasMoon('Oil Extractor'), idTag: 'space-oil_extractor', meta: `Oil: ${fmt(oil.amount)}/${fmt(oil.max)}`, stageTitle: null }
    ];
    deficitChecks.forEach(dc => {
      if (dc.skip || !dc.res.display || dc.res.diff >= 0) return;
      const cls = classifyNegativeRate(dc.id, dc.res, save);
      const tteLabel = Number.isFinite(cls.timeToEmptySec) ? `${Math.round(cls.timeToEmptySec)}s to empty` : '';
      const pctLabel = dc.res.max > 0 ? `${Math.round(cls.ratio * 100)}% full` : '';
      const extraMeta = [dc.meta, pctLabel, tteLabel, ...cls.tags].filter(Boolean).join(' · ');
      if (cls.severity === 'critical') {
        addBottleneck('critical', dc.bnTitle, dc.msg, dc.where, dc.idTag, extraMeta);
        addFix('critical', dc.fixTitle, `${dc.msg} (${[pctLabel, tteLabel, ...cls.tags].filter(Boolean).join(', ')})`, dc.where, dc.idTag);
        if (dc.stageTitle) addStageItem(1, 'critical', dc.stageTitle, dc.msg, dc.where, dc.idTag, extraMeta);
      } else {
        addBottleneck('transient', `Transient Dip: ${dc.bnTitle}`, `${dc.msg} Buffered for now (${[pctLabel, tteLabel, ...cls.tags].filter(Boolean).join(', ')}) — watch, do not panic.`, dc.where, dc.idTag, extraMeta);
      }
    });

    // Foundry Crafters (No Manual Crafting)
    if (noCraft) {
      if (totalCraftersMax > 0 && totalCraftersAssigned === 0) {
        addBottleneck('critical', '0 Crafters Assigned (No Manual Crafting)', `You have ${totalCraftersMax} crafter slots, all idle! Manual crafting is disabled, stalling Plywood, Brick, Wrought Iron, Sheet Metal, and Mythril at 0/s.`, ui.crafter('Mythril'), 'city-foundry', `Foundry ${foundry.count} · Fabrication ${fabrication.count}`);
        addFix('critical', 'Assign Crafters Now', `Assign your ${totalCraftersMax} idle crafters (and enable autoCraftsmen in Vollch).`, ui.crafter('Mythril'), 'city-foundry');
        addStageItem(1, 'critical', 'Crafters Assigned', `0/${totalCraftersMax} crafters assigned under No Manual Crafting — all crafted materials are frozen at 0/s.`, ui.crafter('Mythril'), 'city-foundry');
      } else if (singleDumpCraft) {
        const starvedInputs = singleDumpCraft.inputs.filter(inp => {
          const r = resInfo(save, inp.id);
          return r.diff < 0 || r.amount < inp.a * 2;
        });
        addBottleneck(
          starvedInputs.length > 0 ? 'critical' : 'warning',
          `100% of Crafters Dumped on ${singleDumpCraft.label}`,
          `${singleDumpCraft.assigned}/${totalCraftersMax} crafters are assigned to ${singleDumpCraft.label}, leaving the other 4 craftables at 0/s.${starvedInputs.length ? ` Raw input starved: ${starvedInputs.map(i => `${i.label} (${fmt(resInfo(save, i.id).amount)}, ${fmtRate(resInfo(save, i.id).diff)})`).join(', ')}.` : ''}`,
          ui.crafter(singleDumpCraft.label),
          'city-foundry',
          `Mythril ${fmt(mythril.amount)} (${fmtRate(mythril.diff)}) · Alloy ${fmt(alloy.amount)} (${fmtRate(alloy.diff)})`
        );
        if (starvedInputs.length > 0) {
          addFix('critical', `Pull Crafters Off ${singleDumpCraft.label}`, `${starvedInputs.map(i => i.label).join(' & ')} is running dry while ${singleDumpCraft.assigned}/${totalCraftersMax} crafters craft ${singleDumpCraft.label}. Split crafters across Plywood/Brick/Wrought Iron/Sheet Metal.`, ui.crafter(singleDumpCraft.label), 'city-foundry');
          addStageItem(1, 'critical', `Crafters Assigned → Rebalance ${singleDumpCraft.label}`, `${singleDumpCraft.assigned}/${totalCraftersMax} crafters on ${singleDumpCraft.label} are draining ${starvedInputs.map(i => i.label).join(' & ')}.`, ui.crafter(singleDumpCraft.label), 'city-foundry');
        } else {
          addFix('warning', `Spread Crafters Beyond ${singleDumpCraft.label}`, `All ${totalCraftersMax} crafters are on ${singleDumpCraft.label}; move a share to keep Plywood, Brick, Wrought Iron, and Sheet Metal stocked.`, ui.crafter(singleDumpCraft.label), 'city-foundry');
        }
      } else if (zeroAssignedCrafts.length > 0) {
        addBottleneck('warning', `0 Crafters on ${zeroAssignedCrafts.map(c => c.label).join(', ')}`, 'Under No Manual Crafting, these craftables produce 0/s with no crafters assigned.', ui.crafter(zeroAssignedCrafts[0].label), 'city-foundry', `Assigned ${totalCraftersAssigned}/${totalCraftersMax}`);
      } else if (totalCraftersMax > 0) {
        addBottleneck('ok', 'Crafters Assigned Balanced', `${totalCraftersAssigned}/${totalCraftersMax} crafters spread across Bioseed craftables.`, ui.crafter('Mythril'), 'city-foundry', `Mythril ${fmt(mythril.amount)} (${fmtRate(mythril.diff)})`);
      }
    }

    // Factory Allocation
    if (facTotal > 0) {
      if (facStanene > 0) {
        addBottleneck('warning', `${facStanene} Factor${facStanene === 1 ? 'y' : 'ies'} Wasted on Stanene`, 'Stanene is unused for Bioseed and burns both Aluminium and Nano Tubes.', ui.factory('Stanene'), 'city-factory', `Alloy ${facAlloy} · Polymer ${facPolymer} · Nano ${facNano} · Stanene ${facStanene}`);
        addFix('warning', 'Stop Stanene Production', `Reassign ${facStanene} Stanene factories to Alloy or Nano Tube.`, ui.factory('Stanene'), 'city-factory');
        addStageItem(1, 'warning', 'Factory → Disable Stanene', `Reassign ${facStanene} factories burning Aluminium & Nano Tube.`, ui.factory('Stanene'), 'city-factory');
      }
      if (nanoUnlocked && facNano === 0) {
        addBottleneck('critical', '0 Factories Making Nano Tube', 'Nano Tube is unlocked and you need 1,450,000 total (250K Space Dock + 1.2M Bioseeder Ship).', ui.factory('Nano Tube'), 'city-factory', `Neutronium ${fmt(neutronium.amount)} (${fmtRate(neutronium.diff)}) · Coal ${fmt(coal.amount)} (${fmtRate(coal.diff)})`);
        addFix('critical', 'Assign Factories to Nano Tube', 'Move idle/Polymer factories to Nano Tube (uses Coal + Neutronium).', ui.factory('Nano Tube'), 'city-factory');
        addStageItem(1, 'critical', 'Factory → Nano Tube', '0 factories assigned while 1.45M Nano Tube is required.', ui.factory('Nano Tube'), 'city-factory');
      }
      if (alloy.amount < 500 && alloy.diff <= 0 && facPolymer > facAlloy) {
        addBottleneck('critical', `Alloy Starved (${facAlloy} Alloy vs ${facPolymer} Polymer)`, `Alloy is at ${fmt(alloy.amount)} (${fmtRate(alloy.diff)}) while ${facPolymer}/${facOn} factories make Polymer.`, ui.factory('Alloy'), 'city-factory', `Polymer stored: ${fmt(polymer.amount)}/${fmt(polymer.max)}`);
        if (!immediateFixes.some(f => f.title.includes('Alloy'))) {
          addFix('critical', 'Shift Factories: Polymer → Alloy', `Move 2–4 factories from Polymer (${fmt(polymer.amount)}) to Alloy (${fmt(alloy.amount)}).`, ui.factory('Alloy'), 'city-factory');
        }
      }
      if (facStanene === 0 && (!nanoUnlocked || facNano > 0) && !(alloy.amount < 500 && alloy.diff <= 0)) {
        addBottleneck('ok', 'Factory Allocation Healthy', `Active factories (${facOn}/${facTotal}): Alloy ${facAlloy}, Polymer ${facPolymer}, Nano Tube ${facNano}.`, ui.factory('Alloy'), 'city-factory', `Alloy ${fmtRate(alloy.diff)} · Nano Tube ${fmtRate(nano.diff)}`);
      }
    }

    // Space Miners vs Asteroid Belt Support Cap (Dependency-Aware!)
    if (techLevel(save, 'asteroid') >= 2) {
      const beltMeta = `Stations: ${spaceStation.on}/${spaceStation.count} · Miners: ${spaceMinerWorkers}/${spaceMinerMax} · Support: ${beltSupportUsed}/${beltSupportCap} · Ships On/Built: El ${eleriumShip.on}/${eleriumShip.count}, Ir ${iridiumShip.on}/${iridiumShip.count}, Fe ${ironShip.on}/${ironShip.count}`;

      if (spaceStation.count === 0 || spaceStation.on === 0) {
        addBottleneck('critical', 'No Active Space Station (Belt Support 0/0)', 'Build and power a Space Station in the Asteroid Belt to unlock Space Miners and mining ships.', ui.belt('Space Station'), 'space-space_station', beltMeta);
        addFix('critical', 'Build/Power Space Station', 'Belt Support is 0/0. Power a Space Station before trying to assign Space Miners.', ui.belt('Space Station'), 'space-space_station');
      } else if (beltShipDemand > spaceMinerMax) {
        // True blocker is Space Station capacity, NOT unassigned jobs!
        addBottleneck('warning', `Belt Support Cap Maxed by Ships (${beltShipDemand} needed > ${spaceMinerMax} max)`, `Your mining ships need ${beltShipDemand} Belt Support, but ${spaceStation.on} Space Station(s) only grant ${spaceMinerMax} Space Miner slots. Build more Space Stations first.`, ui.belt('Space Station'), 'space-space_station', beltMeta);
        addFix('warning', 'Build Space Station (Not Just Miners)', `Belt ship demand (${beltShipDemand}) exceeds your ${spaceStation.on} Space Station capacity (${spaceMinerMax} max). Build more Space Stations before assigning more Space Miners.`, ui.belt('Space Station'), 'space-space_station');
      } else if (spaceMinerWorkers < spaceMinerMax && beltShipDemand > spaceMinerWorkers) {
        const usable = Math.min(spaceMinerMax - spaceMinerWorkers, beltShipDemand - spaceMinerWorkers);
        addBottleneck('warning', `${usable} Space Miner Slot(s) Limiting Built Ships`, `You have ${spaceMinerWorkers}/${spaceMinerMax} Space Miners assigned, while built ships need ${beltShipDemand} support. Assigning ${usable} more Space Miner(s) unlocks existing ships.`, ui.job('Space Miner'), 'job-space_miner', beltMeta);
        addFix('warning', `Assign ${usable} Space Miner(s)`, `Built Belt ships need ${beltShipDemand} support, but only ${spaceMinerWorkers} Space Miners are assigned (max ${spaceMinerMax}).`, ui.job('Space Miner'), 'job-space_miner');
      } else if (spaceMinerWorkers < spaceMinerMax && beltShipDemand <= spaceMinerWorkers) {
        addBottleneck('ok', `Space Miners Sufficient for Built Ships (${spaceMinerWorkers}/${spaceMinerMax})`, `Current ships only need ${beltShipDemand} support (using ${beltSupportUsed}/${beltSupportCap}). No extra Space Miners needed until you build more ships.`, ui.belt('Iridium Mining Ship'), 'space-iridium_ship', beltMeta);
      }

      if (ironShip.on > 0 && highValueUnpowered > 0) {
        addBottleneck('warning', `Iron Mining Ships Consuming Support Over Iridium/Elerium`, `${ironShip.on} active Iron Mining Ship(s) are using Belt Support while ${highValueUnpowered} Iridium/Elerium ship(s) are unpowered. Power down Iron Mining Ships first!`, ui.belt('Iron Mining Ship'), 'space-iron_ship', beltMeta);
        addFix('warning', 'Prioritize Iridium/Elerium Over Iron Ships', `Turn off ${ironShip.on} Iron Mining Ship(s) so active Belt Support goes to Iridium/Elerium ships.`, ui.belt('Iron Mining Ship'), 'space-iron_ship');
        addStageItem(1, 'warning', 'Power Off Iron Mining Ships', `${ironShip.on} Iron Mining Ship(s) are taking Belt Support while higher-value Iridium/Elerium ships sit unpowered.`, ui.belt('Iron Mining Ship'), 'space-iron_ship');
      }

      if (ironShip.count > 0 && ironShip.on === 0 && iridiumShip.on === 0 && !elerium.display) {
        addFix('critical', 'Turn On Belt Iron/Iridium Mining Ships', 'Elerium discovery requires at least 1 active Iron or Iridium Mining Ship in the Asteroid Belt (Evolve/src/main.js:10885).', ui.belt('Iron Mining Ship'), 'space-iron_ship');
        addStageItem(1, 'critical', 'Enable Iron Mining Ship (Elerium Discovery)', `All ${ironShip.count} Iron Mining Ships are OFF — Elerium cannot be discovered until at least one Belt ship runs.`, ui.belt('Iron Mining Ship'), 'space-iron_ship');
      }
    }

    // ------------------------------------------------------------------
    // STAGE 2: Unlock Prerequisites & Storage Caps
    // ------------------------------------------------------------------

    // Red Planet Spaceport gate
    if (techLevel(save, 'space') >= 4 && spaceport.count === 0) {
      addBottleneck('critical', 'Spaceport Not Built (Red Planet Locked)', `You unlocked ${planets.red} (Red Planet), yet Spaceport count is 0 — blocking Living Quarters (Colonists), Ziggurat bonuses, Garage storage, and Fabrication crafters.`, ui.red('Spaceport'), 'space-spaceport', `Colonists: ${Number(colonistJob.workers || 0)}/${Number(colonistJob.max || 0)}`);
      addFix('critical', `Build First Spaceport on ${planets.red}`, `Unlocks Colonists, Living Quarters, Garage, Fabrication, and Ziggurat scaling.`, ui.red('Spaceport'), 'space-spaceport');
      addStageItem(2, 'critical', 'Spaceport', `0 built on ${planets.red} (Red Planet). Mandatory to unlock Colonists, Living Quarters, Fabrication, and Garage.`, ui.red('Spaceport'), 'space-spaceport', '5 MW + 1.25 He-3/s + 25 Food/s');
    }

    // Knowledge Cap -> 425K (Recursive Feasibility-Checked!)
    const knowGap = Math.max(0, TARGET_KNOWLEDGE_CAP - knowledge.max);
    if (genesisStage >= 5 || knowledge.max >= TARGET_KNOWLEDGE_CAP) {
      addBottleneck('ok', 'Knowledge Cap ≥ 425K Target', `Current cap ${fmt(knowledge.max)} covers Genesis Ship (425K).${missingTechs.length ? ` ${missingTechs.length} Bioseed tech(s) still remain (${fmt(remainingTechKnowledge)} total Knowledge).` : ' All core Bioseed techs researched.'}`, ui.research('Genesis Ship'), 'tech-genesis_ship', `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count}`);
    } else {
      const sev = knowGap > 50000 ? 'critical' : 'warning';
      const obsCheck = resolveAction('space:observatory', save, resolverCatalog);
      if (obsCheck.status === 'cap_blocked' && obsCheck.chain.length > 0) {
        const unblk = obsCheck.chain.find(s => s.status === 'ready' || s.status === 'farmable') || obsCheck.chain[0];
        const chainStr = [...obsCheck.chain.map(s => s.name), 'Observatory'].join(' → ');
        addBottleneck(sev, `Knowledge Cap Short by ${fmt(knowGap)} (Observatory Cap-Blocked!)`, `Observatory's own Knowledge cost exceeds your ${fmt(knowledge.max)} cap (${obsCheck.reason}). Build ${unblk.name} first (${unblk.reason}).`, unblk.where, unblk.id.replace(':', '-'), `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count}`, unblk.tier, `Unblocker chain: ${chainStr}`);
        addStageItem(2, sev, `${unblk.name} (Unblocks Observatory)`, `Do NOT wait for Observatory yet — ${obsCheck.reason}. Build ${unblk.name} first to raise Knowledge cap.`, unblk.where, unblk.id.replace(':', '-'), `Current ${fmt(knowledge.max)} / 425K`, unblk.tier, `Unblocker chain: ${chainStr}`);
      } else if (obsCheck.status === 'ready' || obsCheck.status === 'farmable') {
        addBottleneck(sev, `Knowledge Cap Short by ${fmt(knowGap)}`, `Genesis Ship tech needs 425K Knowledge cap (current: ${fmt(knowledge.max)}). Observatory is within cap (${obsCheck.reason}).`, ui.moon('Observatory'), 'space-observatory', `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count}`, obsCheck.tier);
        addStageItem(2, sev, `Observatory (+5K Knowledge Cap)`, `${obsCheck.reason}. Needed to close ${fmt(knowGap)} gap to 425K.`, ui.moon('Observatory'), 'space-observatory', `Current ${fmt(knowledge.max)} / 425K`, obsCheck.tier);
      } else {
        const uniCheck = resolveAction('city:university', save, resolverCatalog);
        const alt = (uniCheck.status === 'ready' || uniCheck.status === 'farmable') ? uniCheck : resolveAction('city:library', save, resolverCatalog);
        addBottleneck(sev, `Knowledge Cap Short by ${fmt(knowGap)}`, `Observatory unavailable (${obsCheck.reason}). Recommended feasible cap-raiser: ${alt.name} (${alt.reason}).`, alt.where || ui.city('University'), (alt.id || 'city:university').replace(':', '-'), `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count}`, alt.tier);
        addStageItem(2, sev, `${alt.name} (Raise Knowledge Cap)`, `${alt.reason}. Closes gap toward 425K.`, alt.where || ui.city('University'), (alt.id || 'city:university').replace(':', '-'), `Current ${fmt(knowledge.max)} / 425K`, alt.tier);
      }
    }

    // Elerium Cap & Dwarf Planet
    if (elerium.display && elerium.max < 100) {
      const where = dwarfUnlocked ? ui.dwarf('Elerium Storage') : ui.dwarf(`${planets.dwarf} Mission`);
      const idTag = dwarfUnlocked ? 'space-elerium_contain' : 'space-dwarf_mission';
      const msg = dwarfUnlocked
        ? `Cap is ${fmt(elerium.max)}. Need 100 for Lasers, 180 for Elerium Reactor, and 1,000 total for 100 Bioseeder Ship segments. Build Elerium Storage (+100 cap each, 6 MW).`
        : `Cap is ${fmt(elerium.max)} — cannot hold Lasers (100) or Elerium Reactor (180). Launch ${planets.dwarf} Mission (45K He-3) after Elerium Theory (20 Elerium) to unlock Elerium Storage.`;
      addBottleneck('critical', `Elerium Cap Too Low (${fmt(elerium.max)})`, msg, where, idTag, `Elerium Storage: ${eleriumStorage.count} · Elerium Ships: ${eleriumShip.on}/${eleriumShip.count}`);
      addStageItem(2, 'critical', dwarfUnlocked ? 'Elerium Storage' : `${planets.dwarf} Mission`, msg, where, idTag, dwarfUnlocked ? '6 MW, 50K Iridium, 250 Neutronium' : '45K Helium-3');
    } else if (elerium.display && elerium.max < 250) {
      addBottleneck('warning', `Elerium Cap Low (${fmt(elerium.max)})`, 'Optional Quantum Computing needs 250 Elerium cap; Elerium Reactor needs 180. Add 1–2 Elerium Storage buildings.', ui.dwarf('Elerium Storage'), 'space-elerium_contain', `Elerium Storage: ${eleriumStorage.count}`);
      addStageItem(2, 'warning', 'Elerium Storage', `Cap ${fmt(elerium.max)} < 250. Add Elerium Storage (+100 cap each) to clear tech & Seeder headroom.`, ui.dwarf('Elerium Storage'), 'space-elerium_contain');
    }

    // Specific Storage Cap Blockers for Space Dock / Prep Ship / Probes
    const capChecks = [
      {
        label: 'Helium-3',
        res: helium,
        need: prepCostHe,
        targetName: 'Prep Ship Fuel',
        storageName: `${planets.gas} Fuel Depot / Propellant Depot`,
        where: techLevel(save, 'gas_giant') >= 1 ? ui.gas(`${planets.gas} Fuel Depot`) : ui.homeSpace('Propellant Depot'),
        idTag: techLevel(save, 'gas_giant') >= 1 ? 'space-gas_storage' : 'space-propellant_depot'
      },
      {
        label: 'Alloy',
        res: alloy,
        need: PROBE_BASE_COST.Alloy,
        targetName: 'Space Probe (first probe)',
        storageName: spaceport.count > 0 ? 'Garage' : 'Container Port',
        where: spaceport.count > 0 ? ui.red('Garage') : ui.city('Container Port'),
        idTag: spaceport.count > 0 ? 'space-garage' : 'city-warehouse'
      },
      {
        label: 'Nano Tube',
        res: nano,
        need: SPACE_DOCK_COST.Nano_Tube,
        targetName: 'Space Dock',
        storageName: `Garage (${planets.red} / Red Planet)`,
        where: ui.red('Garage'),
        idTag: 'space-garage',
        skip: spaceDock.count >= 1
      },
      {
        label: 'Steel',
        res: steel,
        need: SPACE_DOCK_COST.Steel,
        targetName: 'Space Dock',
        storageName: spaceport.count > 0 ? 'Garage / Freight Yard' : 'Freight Yard',
        where: spaceport.count > 0 ? ui.red('Garage') : ui.city('Freight Yard'),
        idTag: spaceport.count > 0 ? 'space-garage' : 'city-storage_yard',
        skip: spaceDock.count >= 1
      },
      {
        label: 'Money',
        res: money,
        need: SPACE_DOCK_COST.Money,
        targetName: 'Space Dock',
        storageName: 'Bank',
        where: ui.city('Bank'),
        idTag: 'city-bank',
        skip: spaceDock.count >= 1
      }
    ];

    capChecks.forEach(c => {
      if (c.skip || !c.res.display || c.res.max <= 0) return;
      if (c.res.max < c.need) {
        const deficit = c.need - c.res.max;
        addStageItem(
          2,
          c.label === 'Nano Tube' || c.need >= 250000 ? 'critical' : 'warning',
          `Raise ${c.label} Storage Cap (+${fmt(deficit)})`,
          `Need ${fmt(c.need)} cap for ${c.targetName}, currently capped at ${fmt(c.res.max)}. Build ${c.storageName}.`,
          c.where,
          c.idTag,
          `Current ${fmt(c.res.amount)} / ${fmt(c.res.max)} cap`
        );
      }
    });

    // ------------------------------------------------------------------
    // STAGE 3: Core Bioseed Production Scaling
    // ------------------------------------------------------------------
    if (spaceport.count > 0 && livingQuarters.count < 6) {
      addStageItem(3, 'warning', 'Living Quarters', `Adds Colonists (${Number(colonistJob.workers || 0)} active), which directly multiply Ziggurat bonuses on Iridium, Neutronium, and Elerium.`, ui.red('Living Quarters'), 'space-living_quarters', `${livingQuarters.count} built · 1 Red support`);
    }
    if (spaceport.count > 0 && ziggurat.count < 3 && techLevel(save, 'theology') >= 4) {
      addStageItem(3, 'warning', 'Ziggurat', 'Multiplies ALL space mining (Iridium, Neutronium, Elerium) by Temples × Colonists × 0.4–0.6%.', ui.red('Ziggurat'), 'space-ziggurat', `${ziggurat.count} built · 250 Mythril base`);
    }
    if (spaceport.count > 0 && fabrication.count < 4) {
      addStageItem(3, noCraft ? 'warning' : 'ok', 'Fabrication', 'Under No Manual Crafting, each Fabrication adds +1 Crafter AND +2% crafting bonus per Colonist.', ui.red('Fabrication'), 'space-fabrication', `${fabrication.count} built · 1 Red support`);
    }
    if (techLevel(save, 'asteroid') >= 2 && iridiumShip.count < 5) {
      addBottleneck(iridiumMine.count <= 1 && iridiumShip.count === 0 ? 'critical' : 'warning', `Low Belt Iridium Mining Ships (${iridiumShip.count})`, `Moon Iridium Mine (${iridiumMine.count}) gives 0.035/s base vs 0.055–0.08/s base per Iridium Mining Ship. Essential for Mythril (100 Ir) & Space Probes (12K Ir base).`, ui.belt('Iridium Mining Ship'), 'space-iridium_ship', `Iridium: ${fmt(iridium.amount)}/${fmt(iridium.max)} (${fmtRate(iridium.diff)})`);
      addStageItem(3, iridiumShip.count === 0 ? 'critical' : 'warning', 'Iridium Mining Ship', `Currently ${iridiumShip.count} built. Faster than Moon mines and helps keep Elerium discovery running.`, ui.belt('Iridium Mining Ship'), 'space-iridium_ship', '1 Belt support · 48K Alloy, 2.8K Ir base');
    }
    if (techLevel(save, 'gas_moon') >= 1 && outpost.count < 8) {
      addStageItem(3, neutronium.diff < 0.25 ? 'warning' : 'ok', 'Mining Outpost', `Currently ${outpost.on}/${outpost.count} active (${fmtRate(neutronium.diff)} Neutronium). Needed for 100 Bioseeder Ship segments (24K N) & Nano Tube factories.`, ui.gasMoon('Mining Outpost'), 'space-outpost', '3 MW + 2 Oil/s · +500 N cap');
    }
    if (techLevel(save, 'drone') >= 1 && drone.count < 6) {
      addStageItem(3, 'ok', 'Mining Drone', 'Each Mining Drone multiplies ALL Outpost Neutronium output by +6% (+12% with Iron Will 3).', ui.gasMoon('Mining Drone'), 'space-drone', '500 N, 25 El, 45K Nano Tube base');
    }
    if (techLevel(save, 'mars') >= 1 && garage.count < 8) {
      addStageItem(3, 'ok', 'Garage', 'Adds +25K Nano Tube, +2.5K Alloy, +125 Neutronium storage base, plus +20 Containers each.', ui.red('Garage'), 'space-garage', `${garage.count} built`);
    }
    if (techLevel(save, 'mass') >= 1 && massDriver.count < 10) {
      addStageItem(3, 'ok', 'Mass Driver', 'Cuts Space fuel costs & Helium-3/Oil upkeep by 5% multiplicatively per Mass Driver.', ui.city('Mass Driver'), 'city-mass_driver', `${massDriver.count} built · 4–5 MW`);
    }

    // ------------------------------------------------------------------
    // STAGE 4: Final Assembly & Launch
    // ------------------------------------------------------------------
    if (spaceDock.count === 0) {
      addBottleneck(genesisStage >= 3 ? 'critical' : 'warning', 'Space Dock Not Built Yet', `Requires Space Dock tech (380K Know) plus 1.5M $, 500K Steel, 10K He-3, 250K Nano Tube, 10K Mythril.`, ui.gas('Space Dock'), 'space-star_dock', `Genesis stage ${genesisStage} · Mythril ${fmt(mythril.amount)} · Nano ${fmt(nano.amount)}`);
      addStageItem(4, genesisStage >= 3 ? 'critical' : 'warning', 'Space Dock', 'Mandatory gateway to Space Probes and Bioseeder Ship segments. Costs 1.5M $, 500K Steel, 10K He-3, 250K Nano Tube, 10K Mythril.', ui.gas('Space Dock'), 'space-star_dock');
    } else if (seeder.count < SEEDER_SEGMENTS) {
      const remSeg = SEEDER_SEGMENTS - seeder.count;
      const needNano = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Nano_Tube - nano.amount);
      const needNeut = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Neutronium - neutronium.amount);
      const needEler = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Elerium - elerium.amount);
      const sev = (needNano > 250000 || needNeut > 5000 || needEler > 200) ? 'critical' : 'warning';
      addBottleneck(sev, `Bioseeder Ship (${seeder.count}/100 segments)`, `Remaining: ${fmt(needNano)} Nano Tube, ${fmt(needNeut)} Neutronium, ${fmt(needEler)} Elerium, ${fmt(Math.max(0, remSeg * SEEDER_PER_SEGMENT.Steel - steel.amount))} Steel.`, ui.spaceDock('Bioseeder Ship'), 'starDock-seeder', `Space Dock ✓ · Probes ${probes.count}/${TARGET_PROBES}`);
      addStageItem(4, sev, `Bioseeder Ship (${seeder.count}/100)`, `Build remaining ${remSeg} segments (${fmt(needNano)} Nano Tube, ${fmt(needNeut)} Neutronium, ${fmt(needEler)} Elerium left).`, ui.spaceDock('Bioseeder Ship'), 'starDock-seeder');
    }

    if (probes.count < TARGET_PROBES) {
      addStageItem(4, spaceDock.count >= 1 ? 'warning' : 'ok', `Space Probe (${probes.count}/${TARGET_PROBES})`, 'Each probe expands your selectable target planets after Bioseed launch.', ui.spaceDock('Space Probe'), 'starDock-probes', 'Base: 350K $, 75K Alloy, 85K Poly, 12K Ir, 3.5K Mythril');
    }

    if (spaceDock.count >= 1 && seeder.count >= SEEDER_SEGMENTS) {
      if (helium.amount < prepCostHe) {
        addBottleneck('warning', 'Prep Ship Waiting on Helium-3', `Bioseeder Ship is 100/100! Need ${fmt(prepCostHe - helium.amount)} more Helium-3 (cap ≥ ${fmt(prepCostHe)}).`, ui.spaceDock('Prep Ship'), 'starDock-prep_ship', `He-3 ${fmt(helium.amount)} / ${fmt(prepCostHe)}`);
        addStageItem(4, 'warning', 'Prep Ship', `Fill Helium-3 to ${fmt(prepCostHe)} to fuel the Bioseeder Ship for launch.`, ui.spaceDock('Prep Ship'), 'starDock-prep_ship');
      } else {
        addBottleneck('ok', 'Bioseeder Ship Ready to Launch!', `100/100 segments built, ${probes.count} Space Probe(s), and ${fmt(helium.amount)} Helium-3 ready.`, ui.spaceDock('Launch Ship'), 'starDock-launch_ship');
        addStageItem(4, 'ok', 'Launch Ship (Bioseed!)', 'Everything is ready — open Space Dock to trigger Prep Ship → Launch Ship.', ui.spaceDock('Launch Ship'), 'starDock-launch_ship');
      }
    }

    void storageYard;

    // Sort bottlenecks: Critical → Warning → Transient → OK, and include tier when sorting roadmap
    const sevOrder = { critical: 0, warning: 1, transient: 2, ok: 3 };
    bottlenecks.sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9));
    stages.forEach(st => st.items.sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9) || ((a.tier || 9) - (b.tier || 9))));

    // --- Vollch Automation Tip Panel ---
    if (vollchSettings) {
      if (noCraft && !vollchSettings.autoCraftsmen) {
        addVollchTip('critical', 'autoCraftsmen: false', 'Enable autoCraftsmen in Jobs tab', 'autoCraft() exits immediately under no_craft (line 8805), and autoJobs() skips all crafters unless autoCraftsmen is true (line 9277).');
      }
      if (vollchSettings.productionCraftsmen !== 'nocraft' && vollchSettings.productionCraftsmen !== 'always') {
        addVollchTip('warning', `productionCraftsmen: "${vollchSettings.productionCraftsmen}"`, 'Set Assign Craftsmen to "No Manual Crafting"', 'Ensures Foundry workers are assigned whenever no_craft is active (line 9282).');
      }
      if (vollchSettings['batspace-iridium_ship'] === false) {
        addVollchTip('critical', 'batspace-iridium_ship: false', 'Re-enable Iridium Mining Ship', 'Disabled Iridium Mining Ships starve Alloy/Mythril/Space Probes and slow Elerium discovery (main.js:10885).');
      }
      if (vollchSettings.production_Stanene === true) {
        addVollchTip('warning', 'production_Stanene: true', 'Disable Stanene in Production → Factory', 'Stanene is unused for Bioseed and steals factory slots plus Aluminium & Nano Tube.');
      }
      if (vollchSettings.researchRequestSpace === false) {
        addVollchTip('warning', 'researchRequestSpace: false', 'Enable Prioritize Space+ Researches', 'Marks Space tech prerequisites as isDemanded() in factories, crafters, and trade routes (line 13292).');
      }
      if (vollchSettings.productionFactoryWeighting === 'none') {
        addVollchTip('warning', 'productionFactoryWeighting: "none"', 'Switch Factory Weightings to "demanded"', 'Prevents Polymer from hogging slots when Alloy or Nano Tube is actively blocking buildings.');
      }
      if (Number(vollchSettings.foundry_p_Mythril || 0) === 0 && noCraft) {
        addVollchTip('warning', 'foundry_p_Mythril: 0', 'Set Mythril Min Materials to 0.2', 'Stops Mythril crafters from draining Iridium & Alloy down to 0.');
      }
      if (Number(vollchSettings.tradeRouteMinimumMoneyPercentage || 0) > 20) {
        addVollchTip('warning', `tradeRouteMinimumMoneyPercentage: ${vollchSettings.tradeRouteMinimumMoneyPercentage}`, 'Lower Trade Route Min Cash % to 10', 'No Free Trade only disables manual buy/sell — Trade Routes stay active (line 11121) and can import Iridium/Alloy.');
      }
      if (Number(vollchSettings['bld_m_starDock-probes'] ?? -1) === -1) {
        addVollchTip('warning', 'bld_m_starDock-probes: -1', 'Cap Space Probes at 3 (prestigeBioseedProbes)', 'Prevents spending extra Alloy/Iridium/Mythril on probes after hitting your Bioseed target.');
      }
      if (Number(vollchSettings['bld_p_space-elerium_contain'] || 0) > 150) {
        addVollchTip('warning', `bld_p_space-elerium_contain: ${vollchSettings['bld_p_space-elerium_contain']}`, 'Promote Space power priority (bld_p_*)', 'Lower bld_p_ numbers get powered FIRST in autoPower() (line 6093). Keep Elerium Storage, Mining Outpost, Space Station, and Helium-3 Collector above fillers.');
      }
    } else {
      if (noCraft && (totalCraftersAssigned === 0 || singleDumpCraft)) {
        addVollchTip('critical', 'autoCraftsmen / autoJobs()', 'Check autoCraftsmen & Vollch Crafter Bug', 'Enable autoCraftsmen + productionCraftsmen: "nocraft" + foundry_p_Mythril: 0.2. Note: stock Vollch autoJobs() also has a hard-coded single-resource dump (line 9362) and checks output rateOfChange instead of input reqResource.rateOfChange (line 9315).');
      }
      if (facStanene > 0 || (nanoUnlocked && facNano === 0) || (alloy.amount < 500 && facPolymer > facAlloy)) {
        addVollchTip('warning', 'production_w_Nano_Tube / production_Stanene', 'Rebalance Factory Weights & Disable Stanene', 'Disable production_Stanene, set productionFactoryWeighting: "demanded", production_p_Nano_Tube: 5 / Alloy: 4 / Polymer: 3, and note stock autoFactory() hard-stops Nano Tube when Neutronium < 250 (line 10319-10325).');
      }
      if (noTrade) {
        addVollchTip('ok', 'tradeRouteMinimumMoneyPercentage', 'Keep Trade Routes Active Under No Free Trade', 'no_trade only disables instant Buy/Sell — Vollch still adjusts Trade Routes (line 11121). Set res_trade_p_Iridium: 10, Alloy: 9, and lower tradeRouteMinimumMoneyPercentage to 10.');
      }
      addVollchTip('ok', 'bld_w_space-star_dock / bld_w_starDock-seeder', 'Boost Bioseed Build Weights (bld_w_*)', 'bld_p_* only controls power-on order (line 6093); build order uses bld_w_*. Raise space-star_dock / starDock-seeder to 300, space-outpost / space-elerium_contain / space-ziggurat to 250, and space-living_quarters / space-drone / space-garage to 200.');
    }

    const progressBars = [
      { label: 'Knowledge Cap → 425K (Genesis Ship Research)', current: knowledge.max, target: TARGET_KNOWLEDGE_CAP, meta: `${fmt(knowledge.max)} / 425K (${Math.min(100, Math.round(knowledge.max / TARGET_KNOWLEDGE_CAP * 100))}%)` },
      { label: 'Nano Tube → 250K (Space Dock)', current: spaceDock.count >= 1 ? 250000 : nano.amount, target: 250000, meta: spaceDock.count >= 1 ? 'Space Dock already built (250K spent)' : `${fmt(nano.amount)} / 250K` },
      { label: 'Total Bioseed Nano Tube → 1.45M', current: (spaceDock.count >= 1 ? 250000 : 0) + (seeder.count * 12000) + nano.amount, target: TOTAL_BIOSEED_NANO, meta: `${fmt((spaceDock.count >= 1 ? 250000 : 0) + (seeder.count * 12000) + nano.amount)} / 1.45M` },
      { label: `Space Dock Built (${planets.gas})`, current: spaceDock.count >= 1 ? 1 : 0, target: 1, meta: spaceDock.count >= 1 ? 'Built (1/1)' : `Not built (genesis stage ${genesisStage})` },
      { label: `Space Probes → ${TARGET_PROBES}`, current: probes.count, target: TARGET_PROBES, meta: `${probes.count} / ${TARGET_PROBES}` },
      { label: 'Bioseeder Ship Segments → 100', current: seeder.count, target: SEEDER_SEGMENTS, meta: `${seeder.count} / 100 segments` }
    ];

    return {
      summary: {
        species: titleCase(speciesId),
        genus: titleCase(genus),
        planets,
        universe: titleCase(universe),
        challenges: activeChallenges.map(c => CHALLENGE_LABELS[c]),
        plasmids,
        antiPlasmids,
        phage,
        mastery,
        phase,
        days,
        version
      },
      progressBars,
      immediateFixes,
      stages,
      bottlenecks,
      vollchTips,
      resources: RESOURCE_META.map(meta => ({ ...meta, ...resInfo(save, meta.id) })),
      missingTechs,
      remainingTechKnowledge,
      powerMW,
      snapshotDiff
    };
  }

  // --- Shared UI Helpers ---
  function renderBreadcrumb(where) {
    if (!where) return '';
    return `<div class="et-breadcrumb"><span class="et-breadcrumb-label">Where:</span><span>${escapeHtml(where)}</span></div>`;
  }

  function renderIdTag(idTag) {
    if (!idTag) return '';
    return `<span class="et-id-tag" title="Internal ID / Vollch key">${escapeHtml(idTag)}</span>`;
  }

  function renderTierBadge(tier) {
    if (!tier || tier > 3) return '';
    const labels = { 1: 'Tier 1 · Ready Now', 2: 'Tier 2 · Farmable', 3: 'Tier 3 · Cap-Blocked' };
    return `<span class="et-tier-badge tier-${tier}">${labels[tier]}</span>`;
  }

  function renderItemCard(item) {
    return `
      <li class="et-list-item sev-${item.severity}">
        <div class="et-item-top">
          <span class="et-item-title">${escapeHtml(item.title)} ${renderIdTag(item.idTag)}</span>
          <span class="et-badge-group">
            ${renderTierBadge(item.tier)}
            <span class="et-sev-badge ${item.severity}">${escapeHtml(item.severity)}</span>
          </span>
        </div>
        ${renderBreadcrumb(item.where)}
        ${item.chain ? `<div class="et-chain-note">${escapeHtml(item.chain)}</div>` : ''}
        <div class="et-item-desc">${escapeHtml(item.desc)}</div>
        ${item.meta ? `<div class="et-item-meta">${escapeHtml(item.meta)}</div>` : ''}
      </li>
    `;
  }

  // --- Rendering ---
  function renderAnalysis(result) {
    const resWrap = document.getElementById('etResults');
    if (!resWrap) return;
    resWrap.classList.add('active');

    const s = result.summary;
    const challengeChips = s.challenges.length
      ? s.challenges.map(c => `<span class="et-chip is-warning">${escapeHtml(c)}</span>`).join('')
      : '<span class="et-chip is-success">0★ Standard (No Challenges)</span>';

    document.getElementById('etSummary').innerHTML = `
      <div class="et-summary-grid">
        <div class="et-stat">
          <span class="et-stat-label">Species / Genus</span>
          <span class="et-stat-value">${escapeHtml(s.species)}</span>
          <span class="et-stat-sub">${escapeHtml(s.genus)} · v${escapeHtml(s.version)}</span>
        </div>
        <div class="et-stat">
          <span class="et-stat-label">Universe / Phase</span>
          <span class="et-stat-value">${escapeHtml(s.universe)}</span>
          <span class="et-stat-sub">${escapeHtml(s.phase)} · Day ${s.days.toLocaleString()}</span>
        </div>
        <div class="et-stat">
          <span class="et-stat-label">Plasmids / Phage</span>
          <span class="et-stat-value">${s.plasmids.toLocaleString()} / ${s.phage.toLocaleString()}</span>
          <span class="et-stat-sub">${s.antiPlasmids > 0 ? `Anti-Plasmids: ${s.antiPlasmids.toLocaleString()}` : `${s.challenges.length}★ run`}</span>
        </div>
        <div class="et-stat">
          <span class="et-stat-label">Mastery %</span>
          <span class="et-stat-value">${s.mastery.toFixed(2)}%</span>
          <span class="et-stat-sub">Net Power: <strong class="${result.powerMW < 0 ? 'et-res-negative' : result.powerMW < 10 ? 'et-res-warn' : 'et-res-positive'}">${result.powerMW >= 0 ? '+' : ''}${fmt(result.powerMW)} MW</strong></span>
        </div>
      </div>
      <div class="et-chip-row" style="margin-top: 12px;">
        <span class="et-chip is-primary">${escapeHtml(s.challenges.length)}★ Challenge Genes:</span>
        ${challengeChips}
      </div>
      <div class="et-chip-row" style="margin-top: 8px;">
        <span class="et-chip">Home: ${escapeHtml(s.planets.home)}</span>
        <span class="et-chip">Red Planet: ${escapeHtml(s.planets.red)}</span>
        <span class="et-chip">Hell Planet: ${escapeHtml(s.planets.hell)}</span>
        <span class="et-chip">Gas Giant: ${escapeHtml(s.planets.gas)}</span>
        <span class="et-chip">Gas Moon: ${escapeHtml(s.planets.gas_moon)}</span>
        <span class="et-chip">Dwarf Planet: ${escapeHtml(s.planets.dwarf)}</span>
      </div>
    `;

    document.getElementById('etProgress').innerHTML = result.progressBars.map(bar => {
      const pct = Math.max(0, Math.min(100, (bar.current / Math.max(1, bar.target)) * 100));
      const fillClass = pct >= 100 ? 'is-done' : (pct < 25 ? 'is-warn' : '');
      return `
        <div class="et-progress-item">
          <div class="et-progress-head">
            <strong>${escapeHtml(bar.label)}</strong>
            <span class="et-progress-meta">${escapeHtml(bar.meta)}</span>
          </div>
          <div class="et-progress-track">
            <div class="et-progress-fill ${fillClass}" style="width: ${pct.toFixed(1)}%;"></div>
          </div>
        </div>
      `;
    }).join('');

    document.getElementById('etFixes').innerHTML = result.immediateFixes.length
      ? result.immediateFixes.map(renderItemCard).join('')
      : '<li class="et-list-item sev-ok"><div class="et-item-title">No urgent 0/s stalls detected</div><div class="et-item-desc">Crafters, factories, Belt support, and fuel balances look healthy.</div></li>';

    document.getElementById('etRoadmap').innerHTML = result.stages.map(stage => `
      <div class="et-stage is-stage-${stage.id}">
        <div class="et-stage-header">
          <div>
            <div class="et-stage-title">
              <span class="et-stage-num">Stage ${stage.id}</span>
              <span>${escapeHtml(stage.title.replace(/^Stage \d+:\s*/, ''))}</span>
            </div>
            <div class="et-stage-sub">${escapeHtml(stage.sub)}</div>
          </div>
          <span class="et-stage-count">${stage.items.length} action${stage.items.length === 1 ? '' : 's'}</span>
        </div>
        <ul class="et-list">
          ${stage.items.length
            ? stage.items.map(renderItemCard).join('')
            : '<li class="et-list-item sev-ok"><div class="et-item-title">Stage clear!</div><div class="et-item-desc">No pending actions in this stage for your current save.</div></li>'}
        </ul>
      </div>
    `).join('');

    document.getElementById('etBottlenecks').innerHTML = result.bottlenecks.map(renderItemCard).join('');

    const diffPanel = document.getElementById('etDiffPanel');
    const diffBody = document.getElementById('etDiffBody');
    if (diffPanel && diffBody) {
      if (result.snapshotDiff) {
        const d = result.snapshotDiff;
        diffPanel.style.display = 'block';
        diffBody.innerHTML = `
          <div class="et-item-meta">Elapsed: <strong>Δ${d.deltaDays.toLocaleString()} days</strong></div>
          <div class="et-diff-grid">
            <div class="et-diff-box">
              <strong>Stalled Resources (Real)</strong>
              ${d.stalled.length ? d.stalled.map(r => escapeHtml(r.id)).join(', ') : 'None'}
            </div>
            <div class="et-diff-box">
              <strong>Recovered Dips (Transient)</strong>
              ${d.recoveredDips.length ? d.recoveredDips.map(r => escapeHtml(r.id)).join(', ') : 'None'}
            </div>
            <div class="et-diff-box">
              <strong>Cap Increases</strong>
              ${d.capIncreases.length ? d.capIncreases.map(c => `${escapeHtml(c.id)} (+${fmt(c.delta)})`).join(', ') : 'None'}
            </div>
            <div class="et-diff-box">
              <strong>Built / Researched</strong>
              ${(d.built.length || d.techsGained.length) ? [...d.built.map(b => `${escapeHtml(b.name)} (+${b.delta})`), ...d.techsGained.map(t => `${escapeHtml(t.key)} (${t.from}→${t.to})`)].join(', ') : 'None'}
            </div>
          </div>
        `;
      } else {
        diffPanel.style.display = 'none';
      }
    }

    document.getElementById('etResourcesBody').innerHTML = result.resources.map(r => {
      const rateCls = r.diff < 0 ? 'et-res-negative' : (r.diff > 0 ? 'et-res-positive' : 'et-res-muted');
      const statusText = !r.display ? 'Locked' : (r.max > 0 && r.max < r.goal ? 'Cap < Goal' : (r.amount >= r.goal ? 'Ready' : 'Building'));
      const statusCls = !r.display ? 'et-res-muted' : (r.max > 0 && r.max < r.goal ? 'et-res-negative' : (r.amount >= r.goal ? 'et-res-positive' : 'et-res-warn'));
      return `
        <tr>
          <td><strong>${escapeHtml(r.label)}</strong></td>
          <td>${r.display ? fmt(r.amount) : '—'}</td>
          <td>${r.display ? (r.max === -1 ? '∞' : fmt(r.max)) : '—'}</td>
          <td class="${rateCls}">${r.display ? fmtRate(r.diff) : '—'}</td>
          <td>${fmt(r.goal)}</td>
          <td class="${statusCls}"><strong>${statusText}</strong></td>
          <td style="color: var(--text-muted); font-size: 0.78rem;">${escapeHtml(r.note)}</td>
        </tr>
      `;
    }).join('');

    document.getElementById('etVollchTips').innerHTML = result.vollchTips.map(t => `
      <li class="et-list-item sev-${t.severity}">
        <div class="et-item-top">
          <span class="et-item-title">${escapeHtml(t.title)}</span>
          <span class="et-code-pill">${escapeHtml(t.key)}</span>
        </div>
        <div class="et-item-desc">${escapeHtml(t.desc)}</div>
      </li>
    `).join('');

    const techEl = document.getElementById('etTechs');
    if (result.missingTechs.length === 0) {
      techEl.innerHTML = '<div class="et-muted-box et-res-positive">All core Bioseed researches are complete!</div>';
    } else {
      techEl.innerHTML = `
        <div class="table-responsive" style="margin-top: 8px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Research Name</th>
                <th>Where to Find It</th>
                <th>Prerequisite(s)</th>
                <th>Knowledge Cost</th>
                <th>Extra Cost</th>
              </tr>
            </thead>
            <tbody>
              ${result.missingTechs.map(t => `
                <tr>
                  <td><strong>${escapeHtml(t.label)}</strong> ${renderIdTag(t.id)}</td>
                  <td><span class="et-breadcrumb">Research → ${escapeHtml(t.label)}</span></td>
                  <td style="color: var(--text-muted); font-size: 0.78rem;">${escapeHtml(t.prereq || '—')}</td>
                  <td class="${result.resources[0].max < t.knowledge ? 'et-res-negative' : 'et-res-positive'}">${fmt(t.knowledge)}</td>
                  <td style="color: var(--text-muted); font-size: 0.78rem;">${escapeHtml(t.extra || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="et-item-meta" style="margin-top: 8px;">Total remaining Knowledge across core Bioseed researches: ${fmt(result.remainingTechKnowledge)}</div>
      `;
    }
  }

  function showStatus(msg, type) {
    const el = document.getElementById('etStatusMsg');
    if (!el) return;
    el.className = `status-msg ${type}`;
    el.style.display = 'block';
    el.textContent = msg;
  }

  function clearStatus() {
    const el = document.getElementById('etStatusMsg');
    if (!el) return;
    el.className = 'status-msg';
    el.style.display = 'none';
    el.textContent = '';
  }

  function runAnalyze() {
    clearStatus();
    const textarea = document.getElementById('etSaveInput');
    try {
      const save = decodeSaveString(textarea ? textarea.value : '');
      state.save = save;
      const analysis = analyzeSave(save, state.vollchSettings, state.prevSave);
      renderAnalysis(analysis);
      showStatus(`Decoded ${analysis.summary.species} (${analysis.summary.phase}, Day ${analysis.summary.days.toLocaleString()}) client-side.`, 'success');
    } catch (err) {
      document.getElementById('etResults')?.classList.remove('active');
      showStatus(err.message || 'Failed to parse save string.', 'error');
    }
  }

  function handleSaveFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const textarea = document.getElementById('etSaveInput');
      if (textarea) textarea.value = String(reader.result || '').trim();
      runAnalyze();
    };
    reader.onerror = () => showStatus('Could not read uploaded save file.', 'error');
    reader.readAsText(file);
  }

  function handleVollchFile(file) {
    if (!file) return;
    const label = document.getElementById('etVollchStatus');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || (!('autoBuild' in parsed) && !('productionCraftsmen' in parsed))) {
          throw new Error('Not a valid Vollch settings JSON.');
        }
        state.vollchSettings = parsed;
        if (label) label.textContent = `Loaded ${file.name} (${Object.keys(parsed).length} keys)`;
        if (state.save) renderAnalysis(analyzeSave(state.save, state.vollchSettings, state.prevSave));
      } catch (err) {
        state.vollchSettings = null;
        if (label) label.textContent = `Error: ${err.message}`;
      }
    };
    reader.readAsText(file);
  }

  function handlePrevSaveFile(file) {
    if (!file) return;
    const label = document.getElementById('etPrevStatus');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = decodeSaveString(String(reader.result || ''));
        state.prevSave = parsed;
        if (label) label.textContent = `Loaded baseline ${file.name} (Day ${Number(parsed.stats?.days || 0).toLocaleString()})`;
        if (state.save) renderAnalysis(analyzeSave(state.save, state.vollchSettings, state.prevSave));
      } catch (err) {
        state.prevSave = null;
        if (label) label.textContent = `Error: ${err.message}`;
      }
    };
    reader.readAsText(file);
  }

  function clearAll() {
    const textarea = document.getElementById('etSaveInput');
    if (textarea) textarea.value = '';
    const fileInput = document.getElementById('etSaveFile');
    if (fileInput) fileInput.value = '';
    state.save = null;
    document.getElementById('etResults')?.classList.remove('active');
    clearStatus();
  }

  function mountUI() {
    const root = document.getElementById('etRoot');
    if (!root || state.initialized) return;

    root.innerHTML = `
      <div class="card et-shell">
        <div class="card-header" style="margin-bottom: 0;">
          <div>
            <h2>Evolve Tools — Bioseed Bottleneck Analyzer</h2>
            <p class="desc" style="margin-bottom: 0;">Upload or paste an exported <em>Evolve</em> save string to inspect exact Bioseed costs, UI breadcrumbs, and a 4-stage execution roadmap. 100% client-side.</p>
          </div>
          <div class="et-header-actions">
            <button type="button" class="btn-secondary" onclick="EvolveToolsApp.clear()">Clear</button>
          </div>
        </div>

        <div class="et-input-grid">
          <div id="etDropzone" class="et-dropzone" role="button" tabindex="0" aria-label="Upload Evolve save .txt file">
            <svg class="et-dropzone-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            <strong>Drop .txt save file here</strong>
            <span>or click to browse from your computer</span>
            <input id="etSaveFile" type="file" accept=".txt,text/plain" style="display: none;">
          </div>

          <div class="et-textarea-wrap">
            <textarea id="etSaveInput" class="et-textarea" placeholder="Paste your Evolve LZ-String base64 export here (Settings → Export)..."></textarea>
          </div>
        </div>

        <div class="et-actions-row">
          <button type="button" class="action-btn" onclick="EvolveToolsApp.analyze()">Analyze Save for Bioseed</button>
          <span class="et-privacy-note">Decoded locally in your browser via <code>vendor/lz-string.min.js</code>. Never uploaded anywhere.</span>
        </div>

        <div class="et-vollch-upload">
          <div>
            <strong>Optional Vollch Settings Check:</strong>
            <span id="etVollchStatus"> Upload <code>vollch-settings.json</code> to audit live automation flags alongside your save.</span>
          </div>
          <label class="btn-secondary" style="cursor: pointer;">
            Load Vollch JSON
            <input id="etVollchFile" type="file" accept=".json,application/json" style="display: none;">
          </label>
        </div>

        <div class="et-vollch-upload">
          <div>
            <strong>Optional Two-Save Diff:</strong>
            <span id="etPrevStatus"> Upload an earlier <code>.txt</code> save to compare stalled vs. transient dips and cap gains.</span>
          </div>
          <label class="btn-secondary" style="cursor: pointer;">
            Load Earlier Save
            <input id="etPrevSaveFile" type="file" accept=".txt,text/plain" style="display: none;">
          </label>
        </div>

        <div id="etStatusMsg" class="status-msg"></div>

        <div id="etResults" class="et-results">
          <div id="etSummary" class="et-panel"></div>

          <div id="etDiffPanel" class="et-panel" style="display: none;">
            <div class="section-title">Snapshot Comparison (Earlier Save → Current Save)</div>
            <div id="etDiffBody"></div>
          </div>

          <div class="et-panel">
            <div class="section-title">Bioseed Milestone Progress</div>
            <div id="etProgress" class="et-progress-list"></div>
          </div>

          <div class="et-panel">
            <div class="section-title">Immediate Fixes (Do These Right Now)</div>
            <ul id="etFixes" class="et-list"></ul>
          </div>

          <div class="et-panel">
            <div class="section-title">Step-by-Step Bioseed Roadmap</div>
            <div id="etRoadmap" class="et-roadmap"></div>
          </div>

          <div class="et-panel">
            <div class="section-title">Bottleneck Breakdown (Sorted by Severity)</div>
            <ul id="etBottlenecks" class="et-list"></ul>
          </div>

          <div class="et-panel">
            <div class="section-title">Bioseed Resource Readiness (Evolve/src/ Exact Costs)</div>
            <div class="table-responsive" style="margin-top: 8px;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Amount</th>
                    <th>Cap</th>
                    <th>Rate</th>
                    <th>Bioseed Goal</th>
                    <th>Status</th>
                    <th>Where It's Used</th>
                  </tr>
                </thead>
                <tbody id="etResourcesBody"></tbody>
              </table>
            </div>
          </div>

          <div class="et-panel">
            <div class="section-title">Remaining Core Bioseed Researches</div>
            <div id="etTechs"></div>
          </div>

          <div class="et-panel">
            <div class="section-title">Vollch Automation Tip Panel (Evolve-Automation)</div>
            <ul id="etVollchTips" class="et-list"></ul>
          </div>
        </div>
      </div>
    `;

    const dropzone = document.getElementById('etDropzone');
    const saveFileInput = document.getElementById('etSaveFile');
    const vollchFileInput = document.getElementById('etVollchFile');
    const prevSaveInput = document.getElementById('etPrevSaveFile');

    dropzone.addEventListener('click', () => saveFileInput.click());
    dropzone.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        saveFileInput.click();
      }
    });
    ['dragenter', 'dragover'].forEach(ev => {
      dropzone.addEventListener(ev, e => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach(ev => {
      dropzone.addEventListener(ev, e => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
      });
    });
    dropzone.addEventListener('drop', e => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleSaveFile(file);
    });
    saveFileInput.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (file) handleSaveFile(file);
    });
    vollchFileInput.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (file) handleVollchFile(file);
    });
    prevSaveInput.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (file) handlePrevSaveFile(file);
    });

    state.initialized = true;
  }

  window.EvolveToolsApp = {
    onOpen: mountUI,
    analyze: runAnalyze,
    clear: clearAll,
    _decodeForTest: decodeSaveString,
    _analyzeForTest: analyzeSave,
    _resolveForTest: (id, save) => resolveAction(id, save, buildResolverCatalog(makePaths(getPlanetNames(save.race?.species))))
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();

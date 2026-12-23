/* ==========================================================================
   Evolve Tools — Client-Side Save Decoder & Bioseed Bottleneck Analyzer
   Vanilla JS (Zero Build Step, 100% Client-Side via local lz-string.min.js)
   Grounded in Evolve/src/ and Evolve-Automation/evolve_automation.user.js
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

  const CHALLENGE_LABELS = {
    no_plasmid: 'No Starting Plasmids',
    weak_mastery: 'Weak Mastery',
    no_trade: 'No Free Trade',
    no_craft: 'No Manual Crafting',
    no_crispr: 'Junk Gene',
    nerfed: 'Nerfed',
    badgenes: 'Bad Genes'
  };

  // Exact Bioseed tech prerequisites from Evolve/src/tech.js
  const BIOSEED_TECHS = [
    { id: 'astrophysics', label: 'Astrophysics', req: ['space_explore', 1], knowledge: 125000 },
    { id: 'rover', label: 'Moon Rover', req: ['space_explore', 2], knowledge: 135000 },
    { id: 'probes', label: 'Interplanetary Probes', req: ['space_explore', 3], knowledge: 168000 },
    { id: 'starcharts', label: 'Star Charts', req: ['space_explore', 4], knowledge: 185000 },
    { id: 'zero_g_mining', label: 'Zero-G Mining', req: ['asteroid', 2], knowledge: 210000 },
    { id: 'elerium_mining', label: 'Elerium Mining', req: ['asteroid', 5], knowledge: 235000, extra: '1 Elerium' },
    { id: 'elerium_tech', label: 'Elerium Theory', req: ['elerium', 1], knowledge: 275000, extra: '20 Elerium' },
    { id: 'elerium_reactor', label: 'Elerium Reactor', req: ['elerium', 2], knowledge: 325000, extra: '180 Elerium' },
    { id: 'laser_mining', label: 'Laser Mining', req: ['asteroid', 6], knowledge: 350000 },
    { id: 'robotics', label: 'Robotics', req: ['high_tech', 8], knowledge: 125000 },
    { id: 'lasers', label: 'Lasers', req: ['high_tech', 9], knowledge: 280000, extra: '100 Elerium' },
    { id: 'artifical_intelligence', label: 'Artificial Intelligence', req: ['high_tech', 10], knowledge: 325000 },
    { id: 'nano_tubes', label: 'Carbon Nanotubes', req: ['nano', 1], knowledge: 375000, extra: '100K Coal, 1K Neutronium' },
    { id: 'genesis', label: 'Genesis Project', req: ['genesis', 2], knowledge: 350000 },
    { id: 'star_dock', label: 'Star Dock', req: ['genesis', 3], knowledge: 380000 },
    { id: 'interstellar', label: 'Interstellar Travel', req: ['genesis', 4], knowledge: 400000 },
    { id: 'genesis_ship', label: 'Genesis Ship', req: ['genesis', 5], knowledge: 425000 }
  ];

  // Exact Star Dock (Evolve/src/space.js:1930-1968) & Genesis Ship (Evolve/src/actions.js:4289-4361) costs
  const STAR_DOCK_COST = {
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

  const TOTAL_BIOSEED_NANO = STAR_DOCK_COST.Nano_Tube + (SEEDER_PER_SEGMENT.Nano_Tube * SEEDER_SEGMENTS); // 1,450,000
  const TOTAL_BIOSEED_NEUTRONIUM = SEEDER_PER_SEGMENT.Neutronium * SEEDER_SEGMENTS; // 24,000
  const TOTAL_BIOSEED_ELERIUM = SEEDER_PER_SEGMENT.Elerium * SEEDER_SEGMENTS; // 1,000
  const TARGET_KNOWLEDGE_CAP = 425000;
  const TARGET_PROBES = 3;

  // Crafted material recipes (Evolve/src/resources.js:177-189)
  const BIOSEED_CRAFTABLES = [
    { id: 'Plywood', label: 'Plywood', inputs: [{ id: 'Lumber', a: 100 }] },
    { id: 'Brick', label: 'Brick', inputs: [{ id: 'Cement', a: 40 }] },
    { id: 'Wrought_Iron', label: 'Wrought Iron', inputs: [{ id: 'Iron', a: 80 }] },
    { id: 'Sheet_Metal', label: 'Sheet Metal', inputs: [{ id: 'Aluminium', a: 120 }] },
    { id: 'Mythril', label: 'Mythril', inputs: [{ id: 'Iridium', a: 100 }, { id: 'Alloy', a: 250 }] }
  ];

  const RESOURCE_META = [
    { id: 'Knowledge', label: 'Knowledge', goal: TARGET_KNOWLEDGE_CAP, note: 'Genesis Ship tech (425K cap)' },
    { id: 'Alloy', label: 'Alloy', goal: 75000, note: 'Probes (75K base) & Mythril input (250)' },
    { id: 'Iridium', label: 'Iridium', goal: 12000, note: 'Probes (12K base) & Mythril input (100)' },
    { id: 'Mythril', label: 'Mythril', goal: STAR_DOCK_COST.Mythril, note: 'Star Dock (10K) + Probes (3.5K base)' },
    { id: 'Nano_Tube', label: 'Nano Tubes', goal: TOTAL_BIOSEED_NANO, note: 'Star Dock (250K) + 100 Seeders (1.2M)' },
    { id: 'Neutronium', label: 'Neutronium', goal: TOTAL_BIOSEED_NEUTRONIUM, note: '100 Seeders (24K) + Nano Tube input' },
    { id: 'Elerium', label: 'Elerium', goal: TOTAL_BIOSEED_ELERIUM, note: '100 Seeders (1K) + Lasers/Reactor techs' },
    { id: 'Steel', label: 'Steel', goal: STAR_DOCK_COST.Steel + SEEDER_PER_SEGMENT.Steel * SEEDER_SEGMENTS, note: 'Star Dock (500K) + 100 Seeders (2.5M)' },
    { id: 'Helium_3', label: 'Helium-3', goal: 75000, note: 'Prep Ship fuel (75K; 150K in Gravity Well)' },
    { id: 'Oil', label: 'Oil', goal: 12000, note: 'Moon Base / Outpost upkeep & missions' },
    { id: 'Coal', label: 'Coal', goal: 100000, note: 'Nanotubes tech (100K) & Nano factory input' }
  ];

  let state = {
    initialized: false,
    save: null,
    vollchSettings: null
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function titleCase(str) {
    const s = String(str || 'unknown').replace(/_/g, ' ');
    return s.replace(/\b\w/g, c => c.toUpperCase());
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
      if (a[affix]) {
        uLvl += Math.min(5, Number(a[affix] || 0));
      }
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

    let jsonStr = null;
    if (cleaned.startsWith('{')) {
      jsonStr = cleaned;
    } else {
      jsonStr = window.LZString.decompressFromBase64(cleaned);
    }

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
  function analyzeSave(save, vollchSettings) {
    const race = save.race || {};
    const speciesId = race.species || 'unknown';
    const genus = SPECIES_GENUS[speciesId] || 'unknown';
    const universe = race.universe || 'standard';
    const activeChallenges = Object.keys(CHALLENGE_LABELS).filter(k => Boolean(race[k]));
    const noCraft = Boolean(race.no_craft);
    const noTrade = Boolean(race.no_trade);
    const noCrispr = Boolean(race.no_crispr);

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
    const oilDepot = structInfo(save, 'city', 'oil_depot');
    const massDriver = structInfo(save, 'city', 'mass_driver');
    const coalPower = structInfo(save, 'city', 'coal_power');
    const oilPower = structInfo(save, 'city', 'oil_power');
    const fissionPower = structInfo(save, 'city', 'fission_power');
    const temple = structInfo(save, 'city', 'temple');

    const satellite = structInfo(save, 'space', 'satellite');
    const propDepot = structInfo(save, 'space', 'propellant_depot');
    const moonBase = structInfo(save, 'space', 'moon_base');
    const iridiumMine = structInfo(save, 'space', 'iridium_mine');
    const heliumMine = structInfo(save, 'space', 'helium_mine');
    const observatory = structInfo(save, 'space', 'observatory');
    const spaceport = structInfo(save, 'space', 'spaceport');
    const redTower = structInfo(save, 'space', 'red_tower');
    const livingQuarters = structInfo(save, 'space', 'living_quarters');
    const garage = structInfo(save, 'space', 'garage');
    const fabrication = structInfo(save, 'space', 'fabrication');
    const redFactory = structInfo(save, 'space', 'red_factory');
    const exoticLab = structInfo(save, 'space', 'exotic_lab');
    const ziggurat = structInfo(save, 'space', 'ziggurat');
    const geothermal = structInfo(save, 'space', 'geothermal');
    const swarmControl = structInfo(save, 'space', 'swarm_control');
    const swarmSat = structInfo(save, 'space', 'swarm_satellite');
    const gasMining = structInfo(save, 'space', 'gas_mining');
    const gasStorage = structInfo(save, 'space', 'gas_storage');
    const starDock = structInfo(save, 'space', 'star_dock');
    const outpost = structInfo(save, 'space', 'outpost');
    const drone = structInfo(save, 'space', 'drone');
    const oilExtractor = structInfo(save, 'space', 'oil_extractor');
    const spaceStation = structInfo(save, 'space', 'space_station');
    const eleriumShip = structInfo(save, 'space', 'elerium_ship');
    const iridiumShip = structInfo(save, 'space', 'iridium_ship');
    const ironShip = structInfo(save, 'space', 'iron_ship');
    const eleriumContain = structInfo(save, 'space', 'elerium_contain');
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

    // Bottlenecks list
    const bottlenecks = [];
    const immediateFixes = [];
    const recommendations = [];
    const vollchTips = [];

    function addBottleneck(severity, title, desc, meta) {
      bottlenecks.push({ severity, title, desc, meta: meta || '' });
    }
    function addFix(severity, title, desc) {
      immediateFixes.push({ severity, title, desc });
    }
    function addRec(score, title, desc, meta) {
      recommendations.push({ score, title, desc, meta: meta || '' });
    }
    function addVollchTip(severity, key, title, desc) {
      vollchTips.push({ severity, key, title, desc });
    }

    // 1. Knowledge Cap vs 425K
    const knowGap = Math.max(0, TARGET_KNOWLEDGE_CAP - knowledge.max);
    if (genesisStage >= 5 || knowledge.max >= TARGET_KNOWLEDGE_CAP) {
      addBottleneck(
        'ok',
        'Knowledge Cap ≥ 425K Target',
        `Current cap ${fmt(knowledge.max)} covers Genesis Ship (425K).${missingTechs.length ? ` ${missingTechs.length} Bioseed tech(s) still remain (${fmt(remainingTechKnowledge)} total Knowledge).` : ' All core Bioseed techs researched.'}`,
        `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count} · Exo ${exoticLab.count}`
      );
    } else if (knowGap > 50000) {
      addBottleneck(
        'critical',
        `Knowledge Cap Short by ${fmt(knowGap)}`,
        `Genesis Ship tech (genesis_ship) requires 425K Knowledge; you have ${fmt(knowledge.max)} (${Math.round(knowledge.max / TARGET_KNOWLEDGE_CAP * 100)}%). Focus on Observatories (+5K each), Wardenclyffes (supercollider/satellite scaled), and Satellites (+750 each & +4% to Wardenclyffes).`,
        `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count} · Exo ${exoticLab.count}`
      );
    } else {
      addBottleneck(
        'warning',
        `Knowledge Cap Close (${fmt(knowGap)} remaining)`,
        `Almost at 425K for genesis_ship. One more Observatory (+5K) or a couple Satellites/Wardenclyffes will clear the cap.`,
        `Uni ${university.count} · Lib ${library.count} · WC ${wardenclyffe.count} · Sat ${satellite.count} · Obs ${observatory.count}`
      );
    }

    // 2. Star Dock & Genesis Ship / Seeder / Probes
    if (seeder.count >= SEEDER_SEGMENTS && starDock.count >= 1) {
      if (probes.count >= TARGET_PROBES && helium.amount >= prepCostHe) {
        addBottleneck(
          'ok',
          'Genesis Ship Ready to Launch!',
          `Star Dock built, 100/100 Seeder segments complete, ${probes.count} Probes built, and Helium-3 (${fmt(helium.amount)}) covers Prep Ship (${fmt(prepCostHe)}).`,
          `genesis stage ${genesisStage} · Probes ${probes.count}`
        );
      } else {
        addBottleneck(
          'warning',
          'Genesis Ship Built — Prep/Probes Remaining',
          `100/100 Seeders complete. Remaining: ${probes.count < TARGET_PROBES ? `${TARGET_PROBES - probes.count} Probe(s)` : 'Probes ready'}${helium.amount < prepCostHe ? `, ${fmt(prepCostHe - helium.amount)} more Helium-3 for Prep Ship` : ''}.`,
          `He-3 ${fmt(helium.amount)} / ${fmt(prepCostHe)} · Probes ${probes.count}/${TARGET_PROBES}`
        );
      }
    } else if (starDock.count >= 1) {
      const remSeg = SEEDER_SEGMENTS - seeder.count;
      const needNano = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Nano_Tube - nano.amount);
      const needNeut = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Neutronium - neutronium.amount);
      const needEler = Math.max(0, remSeg * SEEDER_PER_SEGMENT.Elerium - elerium.amount);
      const sev = (needNano > 250000 || needNeut > 5000 || needEler > 200) ? 'critical' : 'warning';
      addBottleneck(
        sev,
        `Genesis Ship Construction (${seeder.count}/100 Seeders)`,
        `Remaining for 100 Seeders: ${fmt(needNano)} Nano Tubes, ${fmt(needNeut)} Neutronium, ${fmt(needEler)} Elerium, ${fmt(Math.max(0, remSeg * SEEDER_PER_SEGMENT.Steel - steel.amount))} Steel.`,
        `Star Dock ✓ · Probes ${probes.count}/${TARGET_PROBES}`
      );
    } else {
      addBottleneck(
        genesisStage >= 3 ? 'critical' : 'warning',
        'Star Dock Not Built Yet',
        `Requires 1.5M $, 500K Steel, 10K He-3, 250K Nano Tubes, 10K Mythril (plus star_dock tech at 380K Knowledge). Current Mythril: ${fmt(mythril.amount)}, Nano Tubes: ${fmt(nano.amount)}.`,
        `genesis stage ${genesisStage} · Steel ${fmt(steel.amount)} · He-3 ${fmt(helium.amount)}`
      );
    }

    // 3. Elerium Cap & Dwarf Planet
    if (elerium.display && elerium.max < 100) {
      addBottleneck(
        'critical',
        `Elerium Cap Severely Limited (${fmt(elerium.max)})`,
        `Lasers needs 100 Elerium, Elerium Reactor needs 180 Elerium, and 100 Seeders need 1,000 total. ${dwarfUnlocked ? 'Build Elerium Containment on Dwarf Planet (+100 cap each, 6 MW).' : 'Launch Dwarf Planet Mission (45K He-3) after elerium_tech (20 Elerium) to unlock Elerium Containment (+100 cap each).'}`,
        `Dwarf: ${dwarfUnlocked ? 'Unlocked' : 'Locked'} · Containment: ${eleriumContain.count} · Ships: ${eleriumShip.on}/${eleriumShip.count}`
      );
    } else if (elerium.display && elerium.max < 250) {
      addBottleneck(
        'warning',
        `Elerium Cap Low (${fmt(elerium.max)})`,
        `Optional quantum_computing costs 250 Elerium and e_reactor costs 180 Elerium. Adding 1–2 Elerium Containments removes this ceiling.`,
        `Containment: ${eleriumContain.count} · Ships: ${eleriumShip.on}/${eleriumShip.count}`
      );
    }

    // 4. Foundry Crafters / No Manual Crafting Check
    if (noCraft) {
      if (totalCraftersMax > 0 && totalCraftersAssigned === 0) {
        addBottleneck(
          'critical',
          'No Manual Crafting: 0 Foundry Crafters Assigned',
          `You have ${totalCraftersMax} crafter slots, all idle! Manual crafting is disabled under No Manual Crafting, stalling Plywood, Brick, Wrought Iron, Sheet Metal, and Mythril at 0/s.`,
          `Foundry ${foundry.count} · Fabrication ${fabrication.count}`
        );
        addFix('critical', 'Assign Foundry Crafters', `Put your ${totalCraftersMax} idle crafters to work immediately (and enable autoCraftsmen in Vollch).`);
      } else if (singleDumpCraft) {
        const starvedInputs = singleDumpCraft.inputs.filter(inp => {
          const r = resInfo(save, inp.id);
          return r.diff < 0 || r.amount < inp.a * 2;
        });
        addBottleneck(
          starvedInputs.length > 0 ? 'critical' : 'warning',
          `No Manual Crafting: 100% of Crafters Dumped on ${singleDumpCraft.label}`,
          `${singleDumpCraft.assigned}/${totalCraftersMax} crafters are assigned to ${singleDumpCraft.label}, leaving the other 4 craftables at 0/s.${starvedInputs.length ? ` Raw input starved: ${starvedInputs.map(i => `${i.id} (${fmt(resInfo(save, i.id).amount)}, ${fmtRate(resInfo(save, i.id).diff)})`).join(', ')}.` : ''}`,
          `Mythril ${fmt(mythril.amount)} (${fmtRate(mythril.diff)}) · Alloy ${fmt(alloy.amount)} (${fmtRate(alloy.diff)})`
        );
        if (starvedInputs.length > 0) {
          addFix('critical', `Fix ${singleDumpCraft.label} Input Starvation`, `${starvedInputs.map(i => i.id).join(' & ')} is running dry while all ${singleDumpCraft.assigned} crafters craft ${singleDumpCraft.label}. Move some crafters off ${singleDumpCraft.label} or boost input production.`);
        } else {
          addFix('warning', 'Spread Foundry Crafters', `Split ${totalCraftersMax} crafters instead of 100% on ${singleDumpCraft.label} so Plywood/Brick/Wrought Iron/Sheet Metal stay stocked.`);
        }
      } else if (zeroAssignedCrafts.length > 0) {
        addBottleneck(
          'warning',
          `Unassigned Craftables (${zeroAssignedCrafts.map(c => c.label).join(', ')})`,
          `Under No Manual Crafting, these displayed craftables have 0 crafters assigned and produce 0/s.`,
          `Assigned ${totalCraftersAssigned}/${totalCraftersMax}`
        );
      } else if (totalCraftersMax > 0) {
        addBottleneck(
          'ok',
          'Foundry Crafters Balanced',
          `${totalCraftersAssigned}/${totalCraftersMax} crafters assigned across Bioseed craftables.`,
          `Mythril ${fmt(mythril.amount)} (${fmtRate(mythril.diff)})`
        );
      }
    }

    // 5. Factory Allocation (Alloy / Polymer / Nanotubes / Stanene)
    if (facTotal > 0) {
      if (facStanene > 0) {
        addBottleneck(
          'warning',
          `${facStanene} Factor${facStanene === 1 ? 'y' : 'ies'} Wasted on Stanene`,
          `Stanene is not needed for Bioseed and burns both Aluminium and Nano Tubes.`,
          `Factory split: Alloy ${facAlloy} · Poly ${facPolymer} · Nano ${facNano} · Stanene ${facStanene}`
        );
        addFix('warning', 'Disable Stanene Factories', `Reassign all ${facStanene} Stanene factories to Alloy or Nano Tubes.`);
      }

      if (nanoUnlocked && facNano === 0) {
        addBottleneck(
          'critical',
          '0 Factories Assigned to Nano Tubes',
          `Nano Tubes are unlocked and you need 1,450,000 total (250K Star Dock + 1.2M Seeders), but 0 factories are producing them.`,
          `Neutronium ${fmt(neutronium.amount)} (${fmtRate(neutronium.diff)}) · Coal ${fmt(coal.amount)} (${fmtRate(coal.diff)})`
        );
        addFix('critical', 'Turn On Nano Tube Factories', `Shift idle/Polymer factories to Nano Tubes (requires Coal + Neutronium).`);
      } else if (nanoUnlocked && facNano > 0 && (neutronium.diff < 0 || coal.amount < 100 || neutronium.amount < 10)) {
        addBottleneck(
          'warning',
          'Nano Tube Inputs Tight',
          `Coal (${fmt(coal.amount)}, ${fmtRate(coal.diff)}) or Neutronium (${fmt(neutronium.amount)}, ${fmtRate(neutronium.diff)}) may throttle ${facNano} Nano Tube factories.`,
          `Nano Tubes: ${fmt(nano.amount)} (${fmtRate(nano.diff)})`
        );
      }

      if (alloy.amount < 500 && alloy.diff <= 0 && facPolymer > facAlloy) {
        addBottleneck(
          'critical',
          `Alloy Starved While ${facPolymer}/${facOn} Factories Make Polymer`,
          `Alloy is at ${fmt(alloy.amount)} (${fmtRate(alloy.diff)}) while Polymer has ${facPolymer} factories assigned. Mythril crafting, Moon/Red buildings, and Probes all depend on Alloy.`,
          `Factory split: Alloy ${facAlloy} · Poly ${facPolymer} · Nano ${facNano}`
        );
        addFix('critical', 'Shift Factories from Polymer → Alloy', `Move 2–4 factories from Polymer (${fmt(polymer.amount)}) to Alloy (${fmt(alloy.amount)}).`);
      }

      if (facStanene === 0 && (!nanoUnlocked || facNano > 0) && !(alloy.amount < 500 && alloy.diff <= 0)) {
        addBottleneck(
          'ok',
          'Factory Allocation Healthy',
          `Active factories (${facOn}/${facTotal}): Alloy ${facAlloy}, Polymer ${facPolymer}, Nano ${facNano}.`,
          `Alloy ${fmtRate(alloy.diff)} · Nano ${fmtRate(nano.diff)}`
        );
      }
    }

    // 6. Iridium & Neutronium Supply
    if (iridiumMine.count <= 1 && iridiumShip.count === 0) {
      addBottleneck(
        'critical',
        'Iridium Production Bottlenecked',
        `Only ${iridiumMine.count} Moon Iridium Mine (0.035/s base) and 0 Belt Iridium Ships (0.055–0.08/s base). Mythril (100 Iridium each) and Probes (12K base) depend heavily on Belt Iridium Ships.`,
        `Iridium: ${fmt(iridium.amount)} / ${fmt(iridium.max)} (${fmtRate(iridium.diff)}) · Trade: ${iridium.trade}`
      );
    } else if (iridiumShip.count < 3 && techLevel(save, 'asteroid') >= 2) {
      addBottleneck(
        'warning',
        `Low Belt Iridium Ships (${iridiumShip.count})`,
        `Adding Belt Iridium Ships multiplies Iridium income faster than Moon mines and helps trigger Elerium discovery if not yet found.`,
        `Iridium: ${fmt(iridium.amount)} (${fmtRate(iridium.diff)})`
      );
    }

    if (outpost.count > 0 && neutronium.diff < 0.25) {
      addBottleneck(
        'warning',
        `Slow Neutronium Income (${fmtRate(neutronium.diff)})`,
        `You need 24,000 Neutronium for 100 Seeders plus Nano Tube factory upkeep. Build more Gas Moon Outposts (+0.025/s base) and Drones (+6% each, +12% w/ Iron Will 3).`,
        `Outposts: ${outpost.on}/${outpost.count} · Drones: ${drone.count}`
      );
    }

    // 7. Power & Space Support Health
    if (powerMW < 0) {
      addBottleneck(
        'critical',
        `Power Deficit (${fmt(powerMW)} MW)`,
        `Negative power browns out Space buildings — threatening Elerium Containment cap, Outpost Neutronium, Moon/Red support, and Factories.`,
        `CoalPwr ${coalPower.on}/${coalPower.count} · OilPwr ${oilPower.on}/${oilPower.count} · Fission ${fissionPower.on}/${fissionPower.count} · Geo ${geothermal.on}/${geothermal.count} · E-Reactor ${eReactor.on}/${eReactor.count}`
      );
      addFix('critical', 'Restore Positive Power Margin', 'Add Geothermal (+8 MW), Fission (+14–18 MW), Swarm Satellites, or Elerium Reactor (+25 MW).');
    } else if (powerMW < 10) {
      addBottleneck(
        'warning',
        `Low Power Buffer (+${fmt(powerMW)} MW)`,
        `One new Elerium Containment (6 MW) or Spaceport (5 MW) will drop power near zero. Build spare generation before expanding.`,
        `Geo ${geothermal.on}/${geothermal.count} · Swarm ${swarmSat.count}/${swarmControl.s_max} · E-Reactor ${eReactor.on}/${eReactor.count}`
      );
    } else {
      addBottleneck(
        'ok',
        `Power Surplus (+${fmt(powerMW)} MW)`,
        `Healthy energy headroom for Space expansion.`,
        `Geo ${geothermal.on}/${geothermal.count} · Swarm ${swarmSat.count}/${swarmControl.s_max} · E-Reactor ${eReactor.on}/${eReactor.count}`
      );
    }

    // Support checks
    if (techLevel(save, 'space') >= 4 && spaceport.count === 0) {
      addBottleneck(
        'critical',
        'Red Planet Spaceport Not Built',
        `You unlocked Red Planet, yet Spaceport count is 0 — blocking Living Quarters (Colonists), Ziggurat scaling, Red Garage storage, and Fabrication crafters.`,
        `Red support: 0/0 · Colonists: ${Number(colonistJob.workers || 0)}/${Number(colonistJob.max || 0)}`
      );
      addFix('critical', 'Build First Red Planet Spaceport', 'Unlocks Colonists, Living Quarters, Red Garage, and Fabrication (+1 crafter & +2% crafting/colonist).');
    }

    if (spaceStation.count > 0 && spaceMinerJob.workers < spaceMinerJob.max) {
      addBottleneck(
        'warning',
        `Unstaffed Space Miners (${spaceMinerJob.workers}/${spaceMinerJob.max})`,
        `${spaceMinerJob.max - spaceMinerJob.workers} Space Miner slot(s) are empty, leaving Belt Iron/Iridium/Elerium ships unstaffed.`,
        `Stations: ${spaceStation.on}/${spaceStation.count} · Belt support: ${spaceStation.support}/${spaceStation.s_max}`
      );
      addFix('warning', 'Staff Space Miners', `Assign ${spaceMinerJob.max - spaceMinerJob.workers} more Space Miners to power Belt ships.`);
    }

    // Check unpowered ships/buildings
    if (ironShip.count > 0 && ironShip.on === 0 && !elerium.display) {
      addFix('critical', 'Turn On Belt Iron Ships', `All ${ironShip.count} Iron Ships are OFF — Elerium discovery requires active Iron/Iridium Ships (Evolve/src/main.js:10885).`);
    }

    // Sort bottlenecks: Critical → Warning → OK
    const sevOrder = { critical: 0, warning: 1, ok: 2 };
    bottlenecks.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

    // --- Top 5 High-Impact Buildings to Build Next ---
    if (techLevel(save, 'space') >= 4 && spaceport.count === 0) {
      addRec(100, 'Red Planet Spaceport', 'Unlocks Red Planet support (3 slots) so you can build Living Quarters, Fabrication, Red Garage, and activate Ziggurat bonuses.', 'space-spaceport · 5 MW + 1.25 He-3/s');
    }
    if (powerMW < 10) {
      if (techLevel(save, 'elerium') >= 2 && elerium.max >= 180) {
        addRec(95, 'Elerium Reactor', 'Huge +25 MW power jump (0.05 El/s) to support Elerium Containment, Outposts, and Factories.', 'space-e_reactor · 1,250 N, 2,500 Mythril');
      } else {
        addRec(92, 'Geothermal Plant / Swarm Satellite', `Power margin is only ${fmt(powerMW)} MW. Add +8 MW Geothermal (Hell) or Swarm Satellites to prevent brownouts.`, 'space-geothermal · 0.5 He-3/s');
      }
    }
    if (spaceport.count > 0 && livingQuarters.count < 6) {
      addRec(88, 'Living Quarters (Red Planet)', `Adds Colonists (${Number(colonistJob.workers || 0)} active), which directly multiply Ziggurat output for Iridium, Neutronium, and Elerium.`, 'space-living_quarters · 1 Red support');
    }
    if (spaceport.count > 0 && ziggurat.count < 3 && techLevel(save, 'theology') >= 4) {
      addRec(86, 'Ziggurat (Red Planet)', 'Global multiplier to ALL space mining (Iridium, Neutronium, Elerium) scaled by Temples × Colonists.', 'space-ziggurat · 250 Mythril base');
    }
    if (spaceport.count > 0 && fabrication.count < 4) {
      addRec(85, 'Fabrication (Red Planet)', 'Under No Manual Crafting, each Fabrication adds +1 craftsman AND +2% crafting bonus per Colonist.', 'space-fabrication · 1 Red support');
    }
    if (techLevel(save, 'asteroid') >= 2 && iridiumShip.count < 5) {
      addRec(84, 'Iridium Mining Ship (Belt)', `Only ${iridiumShip.count} built (0.055–0.08/s base vs 0.035/s Moon mine). Essential for Mythril & Probes.`, 'space-iridium_ship · 1 Belt support');
    }
    if (elerium.display && elerium.max < 250) {
      if (dwarfUnlocked) {
        addRec(90, 'Elerium Containment (Dwarf)', `Current cap is only ${fmt(elerium.max)}. Each Containment adds +100 Elerium cap (required for Lasers 100, Reactor 180, Seeders 1,000).`, 'space-elerium_contain · 6 MW, 50K Ir, 250 N');
      } else {
        addRec(91, 'Dwarf Planet Mission', `Unlocks Elerium Containment (+100 cap each). Current cap (${fmt(elerium.max)}) cannot hold Lasers (100) or Seeders (1,000).`, 'space-dwarf_mission · 45K He-3');
      }
    }
    if (knowledge.max < TARGET_KNOWLEDGE_CAP) {
      addRec(89, 'Moon Observatory', `Adds +5,000 Knowledge cap each (current ${fmt(knowledge.max)} vs 425K needed for Genesis Ship tech) and +5% to Universities.`, 'space-observatory · 1 Moon support');
      addRec(75, 'Satellite', `Adds +750 Knowledge cap AND +4% to ALL ${wardenclyffe.count} Wardenclyffes (compounded by Supercollider).`, 'space-satellite · 8K Alloy base');
    }
    if (techLevel(save, 'gas_moon') >= 1 && outpost.count < 8) {
      addRec(80, 'Gas Moon Outpost', `Currently ${outpost.count} built (${fmtRate(neutronium.diff)} Neutronium). Needed for 100 Seeders (24K N) & Nano Tube factories.`, 'space-outpost · 3 MW + 2 Oil/s');
    }
    if (techLevel(save, 'drone') >= 1 && drone.count < 6) {
      addRec(76, 'Mining Drone (Gas Moon)', 'Each Drone multiplies all Outpost Neutronium output by +6% (+12% with Iron Will 3).', 'space-drone · 500 N, 25 El, 45K Nano');
    }
    if (techLevel(save, 'mars') >= 1 && garage.count < 8) {
      addRec(72, 'Red Garage', 'Adds +25,000 Nano Tube, +2,500 Alloy, +125 Neutronium storage base, plus +20 Containers each.', 'space-garage');
    }
    if (genesisStage >= 3 && starDock.count === 0) {
      addRec(96, 'Star Dock (Gas Giant)', 'Mandatory gateway to Probes and Genesis Ship Seeders. Needs 250K Nano Tubes & 10K Mythril.', 'space-star_dock');
    }
    if (starDock.count >= 1 && seeder.count < SEEDER_SEGMENTS) {
      addRec(97, `Genesis Ship Seeder (${seeder.count}/100)`, 'Direct Bioseed progress segment (240 N, 10 El, 12K Nano, 25K Steel, 100K $ each).', 'starDock-seeder');
    }
    if (starDock.count >= 1 && probes.count < TARGET_PROBES) {
      addRec(82, `Space Probe (${probes.count}/${TARGET_PROBES})`, 'Improves target planet choices after Bioseed launch (350K $, 75K Alloy, 85K Poly, 12K Ir, 3.5K Mythril base).', 'starDock-probes');
    }
    if (techLevel(save, 'mass') >= 1 && massDriver.count < 10) {
      addRec(65, 'Mass Driver', 'Cuts Space fuel costs & Helium-3/Oil upkeep by 5% multiplicatively per driver.', 'city-mass_driver · 4–5 MW');
    }

    recommendations.sort((a, b) => b.score - a.score);
    const top5 = recommendations.slice(0, 5);

    // --- Vollch Automation Tip Panel (grounded in Evolve-Automation/evolve_automation.user.js) ---
    if (vollchSettings) {
      if (noCraft && !vollchSettings.autoCraftsmen) {
        addVollchTip('critical', 'autoCraftsmen: false', 'Enable autoCraftsmen in Jobs tab', 'autoCraft() exits immediately under no_craft (line 8805), and autoJobs() skips all crafters unless autoCraftsmen is true (line 9277).');
      }
      if (vollchSettings.productionCraftsmen !== 'nocraft' && vollchSettings.productionCraftsmen !== 'always') {
        addVollchTip('warning', `productionCraftsmen: "${vollchSettings.productionCraftsmen}"`, 'Set Assign Craftsmen to "No Manual Crafting"', 'Ensures Foundry workers are assigned whenever no_craft is active (line 9282).');
      }
      if (vollchSettings['batspace-iridium_ship'] === false) {
        addVollchTip('critical', 'batspace-iridium_ship: false', 'Re-enable Belt Iridium Ships', 'Disabled Iridium Ships starve Alloy/Mythril/Probes and slow Elerium discovery (main.js:10885).');
      }
      if (vollchSettings.production_Stanene === true) {
        addVollchTip('warning', 'production_Stanene: true', 'Disable Stanene in Production → Factory', 'Stanene is unused for Bioseed and steals factory slots plus Aluminium & Nano Tubes.');
      }
      if (vollchSettings.researchRequestSpace === false) {
        addVollchTip('warning', 'researchRequestSpace: false', 'Enable Prioritize Space+ Researches', 'Marks Space tech prerequisites as isDemanded() in factories, crafters, and trade routes (line 13292).');
      }
      if (vollchSettings.productionFactoryWeighting === 'none') {
        addVollchTip('warning', 'productionFactoryWeighting: "none"', 'Switch Factory Weightings to "demanded"', 'Prevents Polymer from hogging slots when Alloy or Nano Tubes are actively blocking buildings.');
      }
      if (Number(vollchSettings.foundry_p_Mythril || 0) === 0 && noCraft) {
        addVollchTip('warning', 'foundry_p_Mythril: 0', 'Set Mythril Min Materials to 0.2', 'Stops Mythril crafters from draining Iridium & Alloy down to 0.');
      }
      if (Number(vollchSettings.tradeRouteMinimumMoneyPercentage || 0) > 20) {
        addVollchTip('warning', `tradeRouteMinimumMoneyPercentage: ${vollchSettings.tradeRouteMinimumMoneyPercentage}`, 'Lower Trade Route Min Cash % to 10', 'No Free Trade only disables manual buy/sell — Trade Routes stay active (line 11121) and can import Iridium/Alloy.');
      }
      if (Number(vollchSettings['bld_m_starDock-probes'] ?? -1) === -1) {
        addVollchTip('warning', 'bld_m_starDock-probes: -1', 'Cap Probes at 3 (prestigeBioseedProbes)', 'Prevents spending extra Alloy/Iridium/Mythril on probes after hitting your Bioseed launch target.');
      }
      if (Number(vollchSettings['bld_p_space-elerium_contain'] || 0) > 150) {
        addVollchTip('warning', `bld_p_space-elerium_contain: ${vollchSettings['bld_p_space-elerium_contain']}`, 'Promote Space power priority (bld_p_*)', 'Lower bld_p_ numbers get powered FIRST in autoPower() (line 6093). Keep Elerium Containment, Outpost, Space Station, and Gas Mining above fillers.');
      }
    } else {
      // Save-only heuristic Vollch tips
      if (noCraft && (totalCraftersAssigned === 0 || singleDumpCraft)) {
        addVollchTip(
          'critical',
          'autoCraftsmen / autoJobs()',
          'Check autoCraftsmen & Vollch Crafter Bug',
          'Enable autoCraftsmen + productionCraftsmen: "nocraft" + foundry_p_Mythril: 0.2. Note: stock Vollch autoJobs() also has a hard-coded single-resource dump (line 9362) and checks output rateOfChange instead of input reqResource.rateOfChange (line 9315).'
        );
      }
      if (facStanene > 0 || (nanoUnlocked && facNano === 0) || (alloy.amount < 500 && facPolymer > facAlloy)) {
        addVollchTip(
          'warning',
          'production_w_Nano_Tube / production_Stanene',
          'Rebalance Factory Weights & Disable Stanene',
          'Disable production_Stanene, set productionFactoryWeighting: "demanded", production_p_Nano_Tube: 5 / Alloy: 4 / Polymer: 3, and note stock autoFactory() hard-stops Nano Tubes when Neutronium < 250 (line 10319-10325).'
        );
      }
      if (noTrade) {
        addVollchTip(
          'ok',
          'tradeRouteMinimumMoneyPercentage',
          'Keep Trade Routes Active Under No Free Trade',
          'no_trade only disables instant Buy/Sell — Vollch still adjusts Trade Routes (line 11121). Set res_trade_p_Iridium: 10, Alloy: 9, and lower tradeRouteMinimumMoneyPercentage to 10.'
        );
      }
      addVollchTip(
        'ok',
        'bld_w_space-star_dock / bld_w_starDock-seeder',
        'Boost Bioseed Build Weights (bld_w_*)',
        'bld_p_* only controls power-on order (line 6093); build order uses bld_w_*. Raise space-star_dock / starDock-seeder to 300, outpost / elerium_contain / ziggurat to 250, and living_quarters / drone / garage to 200. Also set buildingWeightingMissingSupport carefully (default 0 blocks support-starved builds).'
      );
    }

    // Progress bars
    const progressBars = [
      {
        label: 'Knowledge Cap → 425K (Genesis Ship Tech)',
        current: knowledge.max,
        target: TARGET_KNOWLEDGE_CAP,
        meta: `${fmt(knowledge.max)} / 425K (${Math.min(100, Math.round(knowledge.max / TARGET_KNOWLEDGE_CAP * 100))}%)`
      },
      {
        label: 'Nano Tubes → 250K (Star Dock)',
        current: starDock.count >= 1 ? 250000 : nano.amount,
        target: 250000,
        meta: starDock.count >= 1 ? 'Star Dock already built (250K spent)' : `${fmt(nano.amount)} / 250K`
      },
      {
        label: 'Total Bioseed Nano Tubes → 1.45M',
        current: (starDock.count >= 1 ? 250000 : 0) + (seeder.count * 12000) + nano.amount,
        target: TOTAL_BIOSEED_NANO,
        meta: `${fmt((starDock.count >= 1 ? 250000 : 0) + (seeder.count * 12000) + nano.amount)} / 1.45M`
      },
      {
        label: 'Space Dock Built',
        current: starDock.count >= 1 ? 1 : 0,
        target: 1,
        meta: starDock.count >= 1 ? 'Built (1/1)' : `Not built (genesis stage ${genesisStage})`
      },
      {
        label: `Space Probes → ${TARGET_PROBES}`,
        current: probes.count,
        target: TARGET_PROBES,
        meta: `${probes.count} / ${TARGET_PROBES}`
      },
      {
        label: 'Genesis Ship Seeders → 100',
        current: seeder.count,
        target: SEEDER_SEGMENTS,
        meta: `${seeder.count} / 100 segments`
      }
    ];

    return {
      summary: {
        species: titleCase(speciesId),
        genus: titleCase(genus),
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
      bottlenecks,
      immediateFixes,
      top5,
      vollchTips,
      resources: RESOURCE_META.map(meta => ({ ...meta, ...resInfo(save, meta.id) })),
      missingTechs,
      remainingTechKnowledge,
      activeCrafts,
      factory: { total: facTotal, on: facOn, Alloy: facAlloy, Polymer: facPolymer, Nano: facNano, Stanene: facStanene },
      powerMW
    };
  }

  // --- Rendering ---
  function renderAnalysis(result) {
    const resWrap = document.getElementById('etResults');
    if (!resWrap) return;
    resWrap.classList.add('active');

    // Summary Header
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
    `;

    // Progress Bars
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

    // Immediate Fixes
    document.getElementById('etFixes').innerHTML = result.immediateFixes.length
      ? result.immediateFixes.map(fix => `
          <li class="et-list-item sev-${fix.severity}">
            <div class="et-item-top">
              <span class="et-item-title">${escapeHtml(fix.title)}</span>
              <span class="et-sev-badge ${fix.severity}">${escapeHtml(fix.severity)}</span>
            </div>
            <div class="et-item-desc">${escapeHtml(fix.desc)}</div>
          </li>
        `).join('')
      : '<li class="et-list-item sev-ok"><div class="et-item-title">No urgent 0/s stalls detected</div><div class="et-item-desc">Crafters, factories, and core Space mining look active.</div></li>';

    // Top 5 High-Impact Buildings
    document.getElementById('etTop5').innerHTML = result.top5.length
      ? result.top5.map((rec, i) => `
          <li class="et-list-item">
            <div class="et-item-top">
              <span class="et-item-title"><span class="et-rank-badge">${i + 1}</span>${escapeHtml(rec.title)}</span>
            </div>
            <div class="et-item-desc">${escapeHtml(rec.desc)}</div>
            ${rec.meta ? `<div class="et-item-meta">${escapeHtml(rec.meta)}</div>` : ''}
          </li>
        `).join('')
      : '<li class="et-list-item sev-ok"><div class="et-item-title">All major Bioseed structures complete!</div><div class="et-item-desc">Check the Star Dock to prep and launch the Genesis Ship.</div></li>';

    // Bottlenecks Table/List
    document.getElementById('etBottlenecks').innerHTML = result.bottlenecks.map(b => `
      <li class="et-list-item sev-${b.severity}">
        <div class="et-item-top">
          <span class="et-item-title">${escapeHtml(b.title)}</span>
          <span class="et-sev-badge ${b.severity}">${escapeHtml(b.severity)}</span>
        </div>
        <div class="et-item-desc">${escapeHtml(b.desc)}</div>
        ${b.meta ? `<div class="et-item-meta">${escapeHtml(b.meta)}</div>` : ''}
      </li>
    `).join('');

    // Resource Readiness Table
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

    // Vollch Tip Panel
    document.getElementById('etVollchTips').innerHTML = result.vollchTips.map(t => `
      <li class="et-list-item sev-${t.severity}">
        <div class="et-item-top">
          <span class="et-item-title">${escapeHtml(t.title)}</span>
          <span class="et-code-pill">${escapeHtml(t.key)}</span>
        </div>
        <div class="et-item-desc">${escapeHtml(t.desc)}</div>
      </li>
    `).join('');

    // Remaining Techs Summary
    const techEl = document.getElementById('etTechs');
    if (result.missingTechs.length === 0) {
      techEl.innerHTML = '<div class="et-muted-box et-res-positive">All core Bioseed techs are researched!</div>';
    } else {
      techEl.innerHTML = `
        <div class="table-responsive" style="margin-top: 8px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tech</th>
                <th>Knowledge Cost</th>
                <th>Extra Cost</th>
              </tr>
            </thead>
            <tbody>
              ${result.missingTechs.map(t => `
                <tr>
                  <td><strong>${escapeHtml(t.label)}</strong> <span class="et-code-pill">${escapeHtml(t.id)}</span></td>
                  <td class="${result.resources[0].max < t.knowledge ? 'et-res-negative' : 'et-res-positive'}">${fmt(t.knowledge)}</td>
                  <td style="color: var(--text-muted);">${escapeHtml(t.extra || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="et-item-meta" style="margin-top: 8px;">Total remaining Knowledge across mandatory/core Bioseed techs: ${fmt(result.remainingTechKnowledge)}</div>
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
      const analysis = analyzeSave(save, state.vollchSettings);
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
        if (state.save) {
          renderAnalysis(analyzeSave(state.save, state.vollchSettings));
        }
      } catch (err) {
        state.vollchSettings = null;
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
            <p class="desc" style="margin-bottom: 0;">Upload or paste an exported <em>Evolve</em> save string to inspect exact Bioseed costs, crafter/factory bottlenecks, and Vollch tweaks. 100% client-side.</p>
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

        <div id="etStatusMsg" class="status-msg"></div>

        <div id="etResults" class="et-results">
          <div id="etSummary" class="et-panel"></div>

          <div class="et-panel">
            <div class="section-title">Bioseed Milestone Progress</div>
            <div id="etProgress" class="et-progress-list"></div>
          </div>

          <div class="et-two-col">
            <div class="et-panel">
              <div class="section-title">Immediate Fixes</div>
              <ul id="etFixes" class="et-list"></ul>
            </div>
            <div class="et-panel">
              <div class="section-title">Top 5 High-Impact Buildings Next</div>
              <ul id="etTop5" class="et-list"></ul>
            </div>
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
            <div class="section-title">Remaining Core Bioseed Techs</div>
            <div id="etTechs"></div>
          </div>

          <div class="et-panel">
            <div class="section-title">Vollch Automation Tip Panel (Evolve-Automation)</div>
            <ul id="etVollchTips" class="et-list"></ul>
          </div>
        </div>
      </div>
    `;

    // Wire events
    const dropzone = document.getElementById('etDropzone');
    const saveFileInput = document.getElementById('etSaveFile');
    const vollchFileInput = document.getElementById('etVollchFile');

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

    state.initialized = true;
  }

  window.EvolveToolsApp = {
    onOpen: mountUI,
    analyze: runAnalyze,
    clear: clearAll,
    _decodeForTest: decodeSaveString,
    _analyzeForTest: analyzeSave
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();

import type { CaseData, PublicCaseData } from '../../shared/types';

export const REQUIRED_PRODUCTION_CASE_IDS = [
  'case-001',
  'case-002',
  'case-003',
  'case-004',
  'case-005',
  'case-006',
  'case-007',
  'case-008',
  'case-009',
  'case-010',
] as const;

export const CASE_LIBRARY: Record<string, CaseData> = {
  'case-001': {
    id: 'case-001',
    caseNumber: 'CASE #001',
    title: 'The Last Train',
    difficulty: 'Easy',
    location: 'Northbridge Station — Platform 3',
    incidentTime: '11:47 PM',
    incidentDate: 'November 17, 2026',
    introduction:
      'At 11:30 PM, railway attendant Daniel was scheduled to lock Platform 3 following the final passenger departure. When night supervisor Hayes arrived at 11:45 PM for the shift handover, Daniel was missing. The station security gates were locked from the inside, but Daniel’s personal mobile phone was buzzing on the bench and the final passenger express had departed at 11:38 PM without him.',
    objective:
      'Determine what happened to Daniel and explain how he departed the station using the discovered evidence.',
    maxInspections: 3,
    objects: [
      {
        id: 'station_clock',
        name: 'Station Wall Clock',
        description: 'An antique brass clock mounted high above the timetable board.',
        icon: 'clock',
        sceneX: 18,
        sceneY: 28,
        accessibilityLabel: 'Inspect the antique station wall clock',
      },
      {
        id: 'train_ticket',
        name: 'Crumpled Railway Ticket',
        description: 'A discarded yellow transit slip tucked beneath a platform bench.',
        icon: 'ticket',
        sceneX: 38,
        sceneY: 74,
        accessibilityLabel: 'Inspect the crumpled railway ticket',
      },
      {
        id: 'footprints',
        name: 'Muddy Bootprints',
        description: 'Faint tracks leading between the maintenance hatch and the supervisor booth.',
        icon: 'footprints',
        sceneX: 58,
        sceneY: 82,
        accessibilityLabel: 'Inspect the muddy bootprints on the platform floor',
      },
      {
        id: 'cctv_monitor',
        name: 'Security CCTV Console',
        description: 'A flickering CRT screen showing archived recordings of the platform.',
        icon: 'cctv',
        sceneX: 78,
        sceneY: 34,
        accessibilityLabel: 'Inspect the security CCTV monitor console',
      },
      {
        id: 'logbook',
        name: 'Supervisor Roster Logbook',
        description: 'A hardcover logbook resting on the station dispatch desk.',
        icon: 'logbook',
        sceneX: 32,
        sceneY: 48,
        accessibilityLabel: 'Inspect the supervisor roster logbook on the desk',
      },
      {
        id: 'abandoned_suitcase',
        name: 'Concealed Leather Bag',
        description: 'A worn leather duffel bag wedged behind the baggage scales.',
        icon: 'suitcase',
        sceneX: 62,
        sceneY: 52,
        accessibilityLabel: 'Inspect the concealed leather bag behind the luggage counter',
      },
    ],
    evidenceMap: {
      station_clock: {
        objectId: 'station_clock',
        title: 'Tampered Clock Mechanism',
        evidenceText:
          'The hands are frozen at 11:14 PM. Looking behind the casing reveals the battery backup lead was deliberately disconnected, and grease pencil marks indicate it was manually wound backward.',
        detailedObservation:
          'Whoever stopped the clock wanted anyone glancing at the wall or security cameras to believe an incident occurred before 11:15 PM.',
        visualType: 'clock',
      },
      train_ticket: {
        objectId: 'train_ticket',
        title: 'Unscheduled Freight Pass',
        evidenceText:
          'A company freight manifest ticket stamped "11:15 PM Southbound Cargo #402 — Crew Car Access Only". Daniel’s employee ID number is penciled in the authorization box.',
        detailedObservation:
          'A freight train departed 23 minutes before the passenger express. Daniel had an authorized boarding slip for that cargo train.',
        visualType: 'ticket',
      },
      footprints: {
        objectId: 'footprints',
        title: 'Dual Footwear Tracks',
        evidenceText:
          'Two distinct sets of boot prints. One set is size 10 with worn heels (matching Daniel’s work boots). The second set is a fresh size 8 steel-toe print arriving from the maintenance service tunnel.',
        detailedObservation:
          'A second person with size 8 boots entered through the service tunnel and met Daniel on the platform before the passenger train arrived.',
        visualType: 'footprints',
      },
      cctv_monitor: {
        objectId: 'cctv_monitor',
        title: 'Discrepant Video Footage',
        evidenceText:
          'Camera 4 recorded a figure wearing Daniel’s distinctive high-visibility station jacket locking the platform gate at 11:32 PM. However, the jacket hangs noticeably loose, and the figure stands roughly 5’8” tall—Daniel is documented as 6’1”.',
        detailedObservation:
          'The person on camera wearing Daniel’s uniform after 11:30 PM was an impersonator.',
        visualType: 'cctv',
      },
      logbook: {
        objectId: 'logbook',
        title: 'Rejected Shift Exchange',
        evidenceText:
          'An entry from yesterday: "Attendant Daniel requested shift handover to trainee Miller for tonight due to personal urgency. Request DENIED by Head Office—Daniel required to lock up." Attached is an inventory note: "Spare master key #14 unaccounted for."',
        detailedObservation:
          'Daniel desperately wanted someone else on duty tonight. Trainee Miller was his intended replacement, and a spare key was missing.',
        visualType: 'logbook',
      },
      abandoned_suitcase: {
        objectId: 'abandoned_suitcase',
        title: 'Packed Duffel & Secret Note',
        evidenceText:
          'Inside the bag: Daniel’s civilian passport, £2,000 in cash, an overdue debt notice threatening immediate seizure, and a handwritten note: "Miller, take my high-vis jacket at 11:10 PM. Lock Platform 3 at 11:30 so the cameras see you. I’ll be aboard Cargo #402. Key 14 is in the locker."',
        detailedObservation:
          'Daniel orchestrated his own escape to flee loan sharks, using trainee Miller as a costumed body double to fake his presence until he was safely gone.',
        visualType: 'suitcase',
      },
    },
    rubric: {
      correctConclusion:
        'Daniel was not kidnapped or missing; he intentionally staged his disappearance to flee personal debts by arranging for trainee Miller (or an impersonator) to wear his uniform and lock up Platform 3 as a decoy while Daniel secretly boarded the 11:15 PM freight train.',
      requiredFacts: [
        'Daniel left intentionally / was not a victim of foul play',
        'An accomplice or impersonator (Miller) wore Daniel’s jacket/uniform as a decoy',
        'Daniel boarded the 11:15 PM freight train to escape',
      ],
      supportingEvidence: [
        'The CCTV shows a shorter person wearing Daniel’s jacket',
        'The footprints show two people (Daniel size 10, Miller size 8) meeting from the tunnel',
        'The freight ticket confirms Daniel arranged travel on Cargo 402 at 11:15 PM',
        'The clock was tampered with to falsify the timeline',
        'The suitcase contained cash, debt notices, and instructions for the decoy',
      ],
      acceptableAlternatives: [
        'Daniel hired someone to cover his shift secretly and fled on the freight train',
        'Daniel had a stand-in wear his clothes while he escaped debt on the cargo train',
        'Daniel used an impersonator to fake being at the station while he caught an earlier train',
      ],
      commonMisconceptions: [
        'Daniel was murdered or abducted by an intruder',
        'Daniel missed his train and got lost in the tunnel',
        'The supervisor stole the money and framed Daniel',
      ],
      unsupportedAssumptions: [
        'Assuming a violent struggle occurred without physical evidence',
        'Assuming the train crashed',
      ],
    },
    officialSolution:
      'Daniel was not abducted. Facing mounting financial debt, he planned his escape from Northbridge. Knowing management rejected his shift transfer, he gave spare key #14 to trainee Miller. At 11:10 PM, Miller entered via the maintenance tunnel and took Daniel’s high-vis jacket. While Miller acted as a visual decoy for the CCTV cameras at 11:30 PM, Daniel had already boarded the 11:15 PM southbound freight train in the crew car.',
    officialExplanation:
      'The key to solving this mystery lies in the physical discrepancies: the CCTV showed a person much shorter than Daniel locking the gate, corroborated by the two distinct sets of footprints (size 10 and size 8). The crumpled freight ticket reveals Daniel’s true departure at 11:15 PM, explaining why the clock was stopped at 11:14 PM. The abandoned bag confirms Daniel’s motive (debt) and proves premeditation with Miller.',
    scheduledDate: '2026-11-17',
    revealDate: '2026-11-17T19:00:00.000Z',
    status: 'published',
  },

  'case-002': {
    id: 'case-002',
    caseNumber: 'CASE #002',
    title: 'The Midnight Gallery',
    difficulty: 'Medium',
    location: 'Blackwood Estate — High Security Vault',
    incidentTime: '02:15 AM',
    incidentDate: 'November 18, 2026',
    introduction:
      'At 02:15 AM, the security siren at the Blackwood Private Gallery shrieked. Guards arrived in less than 90 seconds to find the centerpiece display empty: Lord Blackwood’s "Eye of Verona" sapphire was gone. Yet the laser tripwires were unbroken, the glass vitrine was unscratched, and the biometric vault door remained locked from the outside.',
    objective:
      'Explain how the sapphire necklace was stolen without triggering the laser grid or shattering the glass case.',
    maxInspections: 3,
    objects: [
      {
        id: 'glass_case',
        name: 'Sapphire Display Vitrine',
        description: 'An airtight glass vitrine resting atop an ornamental mahogany pedestal.',
        icon: 'glass',
        sceneX: 50,
        sceneY: 55,
        accessibilityLabel: 'Inspect the sapphire display vitrine',
      },
      {
        id: 'thermostat',
        name: 'Digital Climate Controller',
        description: 'A wall-mounted HVAC panel monitoring ambient temperature and humidity.',
        icon: 'thermometer',
        sceneX: 82,
        sceneY: 30,
        accessibilityLabel: 'Inspect the digital climate controller panel',
      },
      {
        id: 'laser_grid_log',
        name: 'Laser Security Terminal',
        description: 'A diagnostic terminal tracking active infrared beam integrity.',
        icon: 'grid',
        sceneX: 20,
        sceneY: 42,
        accessibilityLabel: 'Inspect the laser security diagnostic terminal',
      },
      {
        id: 'curator_glove',
        name: 'Discarded Archive Glove',
        description: 'A white cotton handler’s glove dropped near the return air vent.',
        icon: 'feather',
        sceneX: 35,
        sceneY: 80,
        accessibilityLabel: 'Inspect the discarded archive glove near the vent',
      },
      {
        id: 'skylight_rope',
        name: 'Ventilation Shaft Access',
        description: 'An overhead ceiling duct directly vertical to the pedestal.',
        icon: 'briefcase',
        sceneX: 50,
        sceneY: 18,
        accessibilityLabel: 'Inspect the overhead ventilation shaft access',
      },
      {
        id: 'vault_manifest',
        name: 'Gallery Appraisal Register',
        description: 'A leather-bound registry listing gallery access and item values.',
        icon: 'logbook',
        sceneX: 72,
        sceneY: 70,
        accessibilityLabel: 'Inspect the gallery appraisal register',
      },
    ],
    evidenceMap: {
      glass_case: {
        objectId: 'glass_case',
        title: 'Unbolted Pedestal Base',
        evidenceText:
          'The glass vitrine is completely intact, but inspecting the underside of the mahogany pedestal reveals four countersunk brass bolts were unscrewed from below, allowing the central velvet riser to be drawn downward into the hollow pedestal.',
        detailedObservation:
          'The thief did not break into the glass from the top or sides; they extracted the jewel from beneath the pedestal.',
        visualType: 'safe',
      },
      thermostat: {
        objectId: 'thermostat',
        title: 'Remotely Triggered Deep Chill',
        evidenceText:
          'The vault temperature is set to 11°C (normal is 21°C). Logs show an override command was sent at 01:30 AM from IP address assigned to the Curator’s private home study.',
        detailedObservation:
          'The severe temperature drop was intended to contract metal fasteners and neutralize thermal infrared sensors.',
        visualType: 'painting',
      },
      laser_grid_log: {
        objectId: 'laser_grid_log',
        title: 'System Calibration Window',
        evidenceText:
          'The log shows zero beam breaches, but highlights an automatic 4-second internal calibration reboot at precisely 02:14:50 AM, during which laser beams are momentarily disarmed.',
        detailedObservation:
          'Whoever pulled off the heist knew the exact four-second window when the laser security system was blind.',
        visualType: 'cctv',
      },
      curator_glove: {
        objectId: 'curator_glove',
        title: 'Graphite Residue & Vent Hook',
        evidenceText:
          'The glove is dusted with fine graphite powder (used to lubricate mechanical linkages silently) and blue chalk used by maintenance contractors. Inside the wristband are the stitched initials "E.V."',
        detailedObservation:
          'Edward Vance, the assistant curator, recently handled mechanical tools around the air ducts.',
        visualType: 'feather',
      },
      skylight_rope: {
        objectId: 'skylight_rope',
        title: 'Magnetic Cable Line',
        evidenceText:
          'Inside the ceiling vent duct: a high-tensile braided wire with an electromagnetic retriever head and miniature optical camera, running through the ductwork toward the curator’s office.',
        detailedObservation:
          'The heist was conducted remotely through the ventilation shaft without anyone stepping into the vault.',
        visualType: 'briefcase',
      },
      vault_manifest: {
        objectId: 'vault_manifest',
        title: 'Scheduled Insurance Audit',
        evidenceText:
          'Notes indicate an international insurance audit was set for 9:00 AM this morning. In the margin, Assistant Curator Edward Vance wrote: "Authenticity certs missing for Verona stone. Re-inspection will fail."',
        detailedObservation:
          'Vance had an urgent motive: the morning audit would have exposed that the sapphire was already a replica or improperly certified.',
        visualType: 'logbook',
      },
    },
    rubric: {
      correctConclusion:
        'Assistant Curator Edward Vance stole the sapphire remotely from the ventilation system above by utilizing a magnetic cable during the 4-second laser calibration reboot, lowering the pedestal riser from below without triggering alarms or breaking the glass, motivated by avoiding the impending morning insurance audit.',
      requiredFacts: [
        'Assistant Curator Vance was the perpetrator / inside job',
        'The theft was committed through the ventilation shaft / remotely using magnetic gear',
        'Exploited the 4-second laser reboot / unbolted the pedestal from below without breaking glass',
      ],
      supportingEvidence: [
        'The glass was untouched because the pedestal was unbolted from underneath',
        'The laser log proves a 4-second calibration blind spot at 02:14 AM',
        'The ceiling vent contained a magnetic wire retrieval system',
        'Glove with initials E.V. and graphite residue connects Vance to the duct',
        'Vance had motive due to the pending insurance audit exposing fraud',
      ],
      acceptableAlternatives: [
        'Curator Vance used the air vents and a magnetic line during the laser reboot to steal the sapphire from underneath the case',
        'An inside job by Vance who fished the jewel out through the ceiling duct during the security reset to hide fake jewels from auditors',
      ],
      commonMisconceptions: [
        'A cat burglar entered through the main door',
        'The glass case was melted with a laser',
        'The security guard took it and framed Vance',
      ],
      unsupportedAssumptions: [
        'Assuming guards were bribed',
        'Assuming the laser was physically cut',
      ],
    },
    officialSolution:
      'The theft was an ingenious inside job by Assistant Curator Edward Vance. Facing an insurance audit at 9:00 AM that would uncover missing provenance papers, Vance rigged the vault. He set the thermostat to 11°C to dull thermal sensors, unbolted the pedestal base during evening maintenance, and dropped an electromagnetic retriever through the ceiling ventilation duct. At 02:14:50 AM, during the scheduled 4-second laser reboot, he triggered the magnetic cable, pulled the gem down through the unbolted pedestal, and reeled it up the shaft without setting foot in the room.',
    officialExplanation:
      'The puzzle hinges on the impossible physical state: unbroken glass and an intact laser grid. Discovering that the pedestal was unfastened from underneath and connecting the overhead vent cable with the 4-second reboot proves the jewel was taken vertically. Vance’s glove and insurance notes seal the motive and identity.',
    scheduledDate: '2026-11-18',
    revealDate: '2026-11-18T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-003': {
    id: 'case-003',
    caseNumber: 'CASE #003',
    title: 'The Crimson Alibi',
    difficulty: 'Hard',
    location: 'Harriman Manor — The Study',
    incidentTime: '10:30 PM',
    incidentDate: 'November 19, 2026',
    introduction:
      'Industrialist Arthur Harriman was found dead in his locked second-floor study at 10:45 PM. The coroner estimated death by cyanide poisoning at 10:30 PM. All three guests had ironclad alibis for 10:30 PM: nephew Julian was playing the grand piano downstairs, partner Marcus was strolling in the rain garden with the butler, and niece Eleanor was on the telephone with the London Exchange until 10:35 PM.',
    objective:
      'Identify who murdered Arthur Harriman and explain how they orchestrated their false alibi.',
    maxInspections: 3,
    objects: [
      {
        id: 'teacup',
        name: 'Earl Grey Teacup',
        description: 'A fine porcelain cup beside Arthur’s ledger on the mahogany desk.',
        icon: 'cup',
        sceneX: 30,
        sceneY: 55,
        accessibilityLabel: 'Inspect the Earl Grey teacup on the desk',
      },
      {
        id: 'pocket_watch',
        name: 'Shattered Pocket Watch',
        description: 'Arthur’s gold pocket watch lying on the Persian rug.',
        icon: 'watch',
        sceneX: 52,
        sceneY: 78,
        accessibilityLabel: 'Inspect the shattered gold pocket watch',
      },
      {
        id: 'fireplace_ashes',
        name: 'Hearth Ash Fragments',
        description: 'Charred paper scraps smoldering in the marble fireplace.',
        icon: 'safe',
        sceneX: 75,
        sceneY: 45,
        accessibilityLabel: 'Inspect the charred paper scraps in the fireplace',
      },
      {
        id: 'medicine_bottle',
        name: 'Sideboard Inhaler',
        description: 'A medical asthma inhaler sitting beside Arthur’s reading glasses.',
        icon: 'poison',
        sceneX: 85,
        sceneY: 62,
        accessibilityLabel: 'Inspect the medical asthma inhaler on the sideboard',
      },
      {
        id: 'will_draft',
        name: 'Solicitor’s Testament',
        description: 'An open legal envelope delivered by courier earlier that evening.',
        icon: 'logbook',
        sceneX: 22,
        sceneY: 38,
        accessibilityLabel: 'Inspect the solicitor’s testament letter',
      },
      {
        id: 'telephone_switchboard',
        name: 'Manor Switchboard Junction',
        description: 'The internal telephone junction box in the hallway alcove.',
        icon: 'cctv',
        sceneX: 45,
        sceneY: 25,
        accessibilityLabel: 'Inspect the telephone switchboard junction box',
      },
    ],
    evidenceMap: {
      teacup: {
        objectId: 'teacup',
        title: 'Unpoisoned Tea Liquid',
        evidenceText:
          'Forensic test of the liquid inside the teacup shows pure Earl Grey with honey—zero poison detected. However, Arthur always took his asthma inhaler immediately after hot drinks to ease steam-induced coughing.',
        detailedObservation:
          'The poison was not ingested via the teacup, despite being the obvious suspect item.',
        visualType: 'poison',
      },
      pocket_watch: {
        objectId: 'pocket_watch',
        title: 'Artificially Stopped Watch',
        evidenceText:
          'The crystal glass is smashed and hands read 10:30 PM. Examining the internal gears reveals a drop of quick-drying cyanoacrylate resin placed on the escapement wheel at approximately 10:00 PM, stopping it prematurely.',
        detailedObservation:
          'The watch did not stop from a fall at 10:30 PM; it was pre-timed to halt at 10:30 PM to fabricate an alibi time window.',
        visualType: 'watch',
      },
      fireplace_ashes: {
        objectId: 'fireplace_ashes',
        title: 'Burnt Piano Sheet Music',
        evidenceText:
          'Fragments of burnt paper include musical notation for Chopin’s Nocturne with notes scribbled in nephew Julian’s hand: "Player-piano roll modified to 22 minutes duration. Sync with study clock."',
        detailedObservation:
          'Julian was not actually sitting at the piano playing live; a motorized mechanical player-piano roll was performing.',
        visualType: 'painting',
      },
      medicine_bottle: {
        objectId: 'medicine_bottle',
        title: 'Lethal Inhaler Nozzle',
        evidenceText:
          'Swab analysis of the inhaler mouthpiece reveals a thick coating of potassium cyanide dissolved in glycerine. One single inhalation delivered a fatal pulmonary dose in seconds.',
        detailedObservation:
          'The murder weapon was the inhaler, which Arthur reached for after his tea.',
        visualType: 'poison',
      },
      will_draft: {
        objectId: 'will_draft',
        title: 'Disinheritance Notice',
        evidenceText:
          'A codicil drafted at 8:00 PM: "Arthur Harriman revokes all trust disbursements to Julian Harriman immediately due to embezzlement. Sole estate passes to Eleanor."',
        detailedObservation:
          'Julian had an existential motive to kill his uncle before the codicil was signed and notarized tomorrow.',
        visualType: 'logbook',
      },
      telephone_switchboard: {
        objectId: 'telephone_switchboard',
        title: 'Clean Phone Records',
        evidenceText:
          'The switchboard shows Eleanor’s call to London was genuine, continuous, and verified by the city operator from 10:12 PM to 10:35 PM with no tampering.',
        detailedObservation:
          'Eleanor’s alibi is genuine. She could not have committed the murder.',
        visualType: 'cctv',
      },
    },
    rubric: {
      correctConclusion:
        'Nephew Julian Harriman murdered Arthur by poisoning his asthma inhaler nozzle with cyanide, then faked his alibi by sabotaging Arthur’s pocket watch to stop at 10:30 PM and using a modified player-piano roll to simulate playing music downstairs, motivated by imminent disinheritance.',
      requiredFacts: [
        'Nephew Julian was the killer',
        'The murder weapon was the poisoned inhaler mouthpiece (not the tea)',
        'Julian used an automated player-piano to fake his musical alibi while rigging the watch to 10:30 PM',
      ],
      supportingEvidence: [
        'The tea was clean, but the inhaler was coated in cyanide and glycerine',
        'The watch was artificially glued to stop at 10:30 PM',
        'Burnt sheet music proves Julian used a timed mechanical piano roll',
        'The will draft shows Julian was being disinherited for embezzlement',
        'Switchboard logs confirm Eleanor’s phone alibi was real',
      ],
      acceptableAlternatives: [
        'Julian killed Arthur with poison on the inhaler and used an automated piano to give himself an alibi at 10:30',
        'Julian poisoned his uncle’s inhaler to prevent being cut from the will and faked being at the piano with a self-playing roll',
      ],
      commonMisconceptions: [
        'Eleanor poisoned the tea over the telephone',
        'Marcus poisoned Arthur in the garden',
        'Arthur committed suicide over the embezzlement',
      ],
      unsupportedAssumptions: [
        'Assuming the tea was poisoned',
        'Assuming Eleanor collaborated with Julian',
      ],
    },
    officialSolution:
      'Nephew Julian Harriman is the killer. Facing ruin after Arthur discovered his embezzlement and drafted a revised will, Julian acted before morning. Knowing Arthur always used his inhaler after hot tea, Julian coated the inhaler nozzle with cyanide and glycerine at 9:30 PM. To construct an airtight alibi, he put slow glue on Arthur’s watch so it stopped at 10:30 PM, and activated a 22-minute mechanical player-piano roll in the parlor. While guests heard "Julian" playing downstairs, Arthur died upstairs in seconds when he inhaled.',
    officialExplanation:
      'The teacup was a red herring: tests showed the tea was unpoisoned, directing attention to the inhaler. The broken pocket watch was mechanically stopped with glue at 10:00 PM to fabricate the 10:30 PM timeline. The burnt sheet music exposed Julian’s player-piano deception, and the will confirmed his motive.',
    scheduledDate: '2026-11-19',
    revealDate: '2026-11-19T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-004': {
    id: 'case-004',
    caseNumber: 'CASE #004',
    title: 'The Silent Canvas',
    difficulty: 'Medium',
    location: 'The Grove Psychiatric Sanctuary — Studio 4',
    incidentTime: '09:15 PM',
    incidentDate: 'November 20, 2026',
    introduction:
      'Celebrated painter Alicia Berenson was found standing silently beside her husband Gabriel, bound to a chair and fatally shot five times. Since that night, Alicia has refused to utter a single syllable, communicating only through an enigmatic, unfinished self-portrait titled "Alcestis". Her psychotherapist, Dr. Theo Faber, insists she suffered an acute unprovoked psychotic break, but discrepancies in the clinic and home crime scene suggest an unseen intruder manipulated the tragedy.',
    objective:
      'Uncover why Alicia refuses to speak and identify the true orchestrator behind Gabriel Berenson’s death.',
    maxInspections: 3,
    objects: [
      {
        id: 'alcestis_canvas',
        name: 'Unfinished "Alcestis" Canvas',
        description: 'A large easel displaying Alicia’s self-portrait painted in striking crimson and bone-white oil.',
        icon: 'painting',
        sceneX: 48,
        sceneY: 45,
        accessibilityLabel: 'Inspect the unfinished Alcestis canvas on the easel',
      },
      {
        id: 'dictaphone_session',
        name: 'Therapy Session Dictaphone',
        description: 'A magnetic tape recorder used by Dr. Faber for Alicia’s forensic psychiatric evaluations.',
        icon: 'cctv',
        sceneX: 22,
        sceneY: 62,
        accessibilityLabel: 'Inspect the therapy session dictaphone',
      },
      {
        id: 'alicia_journal',
        name: 'Recovered Linen Journal',
        description: 'Alicia’s personal diary, recovered from the floorboards beneath her studio radiator.',
        icon: 'logbook',
        sceneX: 74,
        sceneY: 76,
        accessibilityLabel: 'Inspect Alicia’s recovered linen diary',
      },
      {
        id: 'unmarked_syringe',
        name: 'Discarded Clinic Syringe',
        description: 'A glass medical syringe found in the clinical disposal bin behind the therapist desk.',
        icon: 'poison',
        sceneX: 35,
        sceneY: 30,
        accessibilityLabel: 'Inspect the discarded clinic syringe in the waste bin',
      },
      {
        id: 'trenchcoat_ticket',
        name: 'Soaked Trenchcoat Pocket',
        description: 'A heavy wet overcoat hanging on the studio hall peg belonging to Dr. Faber.',
        icon: 'briefcase',
        sceneX: 82,
        sceneY: 38,
        accessibilityLabel: 'Inspect Dr. Faber’s soaked trenchcoat on the coat rack',
      },
      {
        id: 'revolver_receipt',
        name: 'Cedar Lockbox & Gun Receipt',
        description: 'A small lockbox discovered in the staff consultation room drawer.',
        icon: 'safe',
        sceneX: 16,
        sceneY: 80,
        accessibilityLabel: 'Inspect the cedar lockbox and gun receipt in the desk drawer',
      },
    ],
    evidenceMap: {
      alcestis_canvas: {
        objectId: 'alcestis_canvas',
        title: 'Concealed Underdrawing of Stalker',
        evidenceText:
          'Infrared reflectance analysis reveals an earlier sketch beneath the paint: a hooded man standing in Gabriel and Alicia’s living room hallway holding a revolver, wearing a distinctive check scarf matching Dr. Faber’s.',
        detailedObservation:
          'Alicia’s silence is not madness or guilt; she is terrified because her psychotherapist, Dr. Faber, was the hooded man who invaded her home.',
        visualType: 'painting',
      },
      dictaphone_session: {
        objectId: 'dictaphone_session',
        title: 'Recorded Alarm Discrepancy',
        evidenceText:
          'Audio playback features Dr. Faber repeatedly prompting Alicia to admit guilt. In the background at minute 14, an electronic wristwatch beeps with a unique chime sequence identical to the 911 home security audio recorded the night Gabriel died.',
        detailedObservation:
          'The same watch present at the murder scene belongs to Dr. Faber.',
        visualType: 'cctv',
      },
      alicia_journal: {
        objectId: 'alicia_journal',
        title: 'Stalker Notes & Scent Profile',
        evidenceText:
          'A handwritten entry from two days before the murder: "A stranger has been watching the house from the park bench. He wore black rimmed glasses and reeked of eucalyptus cough drops and Virginia tobacco."',
        detailedObservation:
          'Dr. Faber routinely consumes eucalyptus throat drops and smokes Virginia blend pipe tobacco.',
        visualType: 'logbook',
      },
      unmarked_syringe: {
        objectId: 'unmarked_syringe',
        title: 'Lethal Morphine Overdose Compound',
        evidenceText:
          'Residue in the needle barrel tests positive for concentrated liquid morphine and potassium chloride, drawn from Dr. Faber’s private clinical emergency kit without hospital sign-out.',
        detailedObservation:
          'Faber was preparing to silence Alicia permanently before she could break her silence and expose him.',
        visualType: 'poison',
      },
      trenchcoat_ticket: {
        objectId: 'trenchcoat_ticket',
        title: 'All-Day Parking Receipt Near Berenson Home',
        evidenceText:
          'A paid municipal parking stub from the evening of Gabriel’s murder, stamped 7:45 PM to 10:15 PM at the square 150 meters from the Berenson residence, registered to Dr. Theo Faber’s vehicle.',
        detailedObservation:
          'Faber had no legitimate clinical reason to be parked outside Gabriel’s home on the night of the shooting.',
        visualType: 'briefcase',
      },
      revolver_receipt: {
        objectId: 'revolver_receipt',
        title: 'Cash Firearm Purchase & Motive Letter',
        evidenceText:
          'A receipt for the .38 snub-nose revolver paid in cash, alongside love letters between Gabriel Berenson and Theo Faber’s wife, Kathy. A note in Faber’s handwriting reads: "He took my wife. Let us see if he values his own life over hers."',
        detailedObservation:
          'Faber stalked and bound Gabriel out of revenge for the affair with his wife Kathy, forcing Alicia into the psychological dilemma that culminated in Gabriel’s shooting.',
        visualType: 'safe',
      },
    },
    rubric: {
      correctConclusion:
        'Psychotherapist Dr. Theo Faber stalked and broke into Gabriel and Alicia’s home to avenge Gabriel’s affair with Faber’s wife Kathy; Faber tied up Gabriel and orchestrated the shooting, leaving Alicia traumatized into silence, and later sought to treat and fatally silence her at the clinic.',
      requiredFacts: [
        'Dr. Theo Faber was the stalker/orchestrator of the incident',
        'Faber acted out of revenge after discovering Gabriel was having an affair with Faber’s wife',
        'Alicia remained silent out of psychological terror because her therapist was the intruder',
      ],
      supportingEvidence: [
        'Infrared scans of the canvas show the hooded intruder wearing Faber’s distinctive scarf',
        'The therapy tape captured Faber’s watch chime matching the home alarm audio',
        'Alicia’s diary describes the stalker smelling of Faber’s eucalyptus drops and tobacco',
        'The trenchcoat contained a parking ticket outside Gabriel’s house on the night of the murder',
        'The lockbox contained love letters proving Gabriel’s affair with Faber’s wife',
      ],
      acceptableAlternatives: [
        'Dr. Faber broke into the house to confront Gabriel over an affair with his wife and caused the shooting, then tried to silence Alicia in the clinic',
        'Therapist Theo Faber framed Alicia and stalked the couple for revenge over his wife’s infidelity',
      ],
      commonMisconceptions: [
        'Alicia had an unprovoked psychotic breakdown and shot Gabriel without outside involvement',
        'Gabriel was killed by an armed burglar during a robbery',
        'The clinic nurses conspired to poison Alicia',
      ],
      unsupportedAssumptions: [
        'Assuming Alicia planned the murder with Dr. Faber',
        'Assuming Gabriel committed suicide',
      ],
    },
    officialSolution:
      'The true culprit behind the tragedy is psychotherapist Dr. Theo Faber. After discovering that his wife Kathy was carrying on a secret affair with Gabriel Berenson, Faber obsessively stalked Gabriel’s home. On the night of the murder, Faber broke in, bound Gabriel to a chair, and offered him a sadistic choice between his life and Alicia’s. Gabriel selfishly chose his own life, shattering Alicia’s psyche. Faber left the weapon, and the traumatized Alicia shot Gabriel in stunned heartbreak. Faber subsequently transferred Alicia to his care at The Grove under the guise of therapy, intending to monitor her and ultimately administer a lethal morphine overdose when her painting began revealing his identity.',
    officialExplanation:
      'Alicia’s silence was a defensive shield against Faber, whom she recognized as the hooded intruder. The infrared scan on the "Alcestis" painting exposes Faber’s scarf, while the watch chime on the dictaphone ties Faber directly to the 911 recording. The parking ticket and the love letters discovered in the cedar box establish both opportunity and the affair motive that drove Faber to orchestrate the entire crime.',
    scheduledDate: '2026-11-20',
    revealDate: '2026-11-20T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-005': {
    id: 'case-005',
    caseNumber: 'CASE #005',
    title: 'The Rationalist\'s Fall',
    difficulty: 'Hard',
    location: 'Sennaya Pawnbrokers — Attic Apartment',
    incidentTime: '07:30 PM',
    incidentDate: 'November 21, 2026',
    introduction:
      'Elderly pawnbroker Alyona Ivanovna and her timid half-sister Lizaveta were discovered bludgeoned to death in Alyona’s fourth-floor tenement flat. The iron pledge-chest was unlocked and gold pledges were missing. Police detained Nikolai, an impoverished decorator found hiding in the gateway clutching an ornamental box of pawned earrings. Yet former law student Rodion Raskolnikov—author of a radical thesis claiming "extraordinary men" have a moral right to transgress laws—collapsed in hysterical fever when questioning began.',
    objective:
      'Determine who committed the double homicide at Sennaya Pawnbrokers and explain how the killer concealed their weapon and fled the scene.',
    maxInspections: 3,
    objects: [
      {
        id: 'cleansed_axe',
        name: 'Cast-Iron Woodman\'s Axe',
        description: 'A heavy timber axe standing among stacked birch firewood in the kitchen entry.',
        icon: 'briefcase',
        sceneX: 25,
        sceneY: 72,
        accessibilityLabel: 'Inspect the cast-iron woodman’s axe by the firewood stack',
      },
      {
        id: 'false_pledge',
        name: 'Tied Paper Parcel with Wood Core',
        description: 'A tightly bound parcel wrapped in brown butcher paper resting on Alyona’s counter.',
        icon: 'safe',
        sceneX: 52,
        sceneY: 50,
        accessibilityLabel: 'Inspect the tightly tied parcel on the counter',
      },
      {
        id: 'ragged_overcoat',
        name: 'Tailored Student Overcoat',
        description: 'A moth-eaten wool frock coat draped over a cane chair in the adjacent vestibule.',
        icon: 'suitcase',
        sceneX: 78,
        sceneY: 42,
        accessibilityLabel: 'Inspect the tailored student overcoat on the cane chair',
      },
      {
        id: 'moral_essay',
        name: 'Philosophical Treatise "On Crime"',
        description: 'An open literary review with ink annotations sitting on the side desk.',
        icon: 'logbook',
        sceneX: 38,
        sceneY: 34,
        accessibilityLabel: 'Inspect the philosophical treatise on the side desk',
      },
      {
        id: 'cobblestone_vault',
        name: 'Loose Courtyard Flagstone',
        description: 'A displaced stone paver near the rear gateway trash heap in the courtyard below.',
        icon: 'footprints',
        sceneX: 62,
        sceneY: 84,
        accessibilityLabel: 'Inspect the loose courtyard flagstone near the rear gate',
      },
      {
        id: 'earring_box',
        name: 'Velvet Earring Case',
        description: 'A small jeweler’s case discovered in the possession of the house painter Nikolai.',
        icon: 'ticket',
        sceneX: 15,
        sceneY: 48,
        accessibilityLabel: 'Inspect the velvet earring case in the decorator’s sack',
      },
    ],
    evidenceMap: {
      cleansed_axe: {
        objectId: 'cleansed_axe',
        title: 'Fitted Linen Sling Loop on Handle',
        evidenceText:
          'The axe blade was scrubbed with sand, but luminol detects blood inside the iron eyelet matching Alyona. Stitched firmly onto the ashwood handle is a tailored linen tape loop designed to suspend the axe under the armpit beneath an overcoat.',
        detailedObservation:
          'The weapon was pre-rigged with a bespoke concealed harness, demonstrating premeditated design rather than a spontaneous attack by a workman.',
        visualType: 'briefcase',
      },
      false_pledge: {
        objectId: 'false_pledge',
        title: 'Wood-and-Steel Decoy Parcel',
        evidenceText:
          'Inside the wrapping paper is not a gold cigarette case, but a smooth block of pine wood banded with scrap iron to simulate weight. It is tied with an intricate sailor’s knot taught to former maritime school students.',
        detailedObservation:
          'The killer used a decoy parcel to occupy Alyona’s hands and attention while she struggled with the knots, allowing an unprovoked strike from behind.',
        visualType: 'safe',
      },
      ragged_overcoat: {
        objectId: 'ragged_overcoat',
        title: 'Torn Armpit Loop & Cuff Bloodstains',
        evidenceText:
          'Belongs to Rodion Raskolnikov. The interior left lining has a torn linen harness loop matching the thread on the axe handle. Microscopic bone and blood splatters adhere to the frayed edge of the left sleeve lining.',
        detailedObservation:
          'Rodion wore this coat while carrying the concealed axe and executing the strikes.',
        visualType: 'suitcase',
      },
      moral_essay: {
        objectId: 'moral_essay',
        title: 'Annotated Napoleon Doctrine',
        evidenceText:
          'An article penned by R. Raskolnikov: "All men are divided into the ordinary and the extraordinary. The extraordinary have the right to step over corpses if their idea demands it." In the margin: "Alyona is a louse. Will I dare?"',
        detailedObservation:
          'Rodion provided his own ideological motive: testing whether he had the willpower of an "extraordinary man" by eliminating a predatory moneylender.',
        visualType: 'logbook',
      },
      cobblestone_vault: {
        objectId: 'cobblestone_vault',
        title: 'Unopened Stolen Pledges & Purses',
        evidenceText:
          'Under the flagstone lies Alyona’s chamois leather money bag, unspent bank notes, and pawned gold watches. None of the cash was counted or spent, and the stone has a muddy handprint with Rodion’s ring callous.',
        detailedObservation:
          'The robbery was not driven by criminal greed; after the horrific shock of killing Lizaveta, the killer buried the loot in panic without even checking the amount.',
        visualType: 'footprints',
      },
      earring_box: {
        objectId: 'earring_box',
        title: 'Dropped Trinket from Stairwell Landing',
        evidenceText:
          'Forensics show the gold earrings were dropped on the second-floor stair landing behind a renovation flat when the killer fled past workers. Decorator Nikolai simply found them on the floorboards and pocketed them in temptation.',
        detailedObservation:
          'Nikolai is an innocent bystander who scavenged dropped jewelry; he had no part in the murders.',
        visualType: 'ticket',
      },
    },
    rubric: {
      correctConclusion:
        'Former law student Rodion Raskolnikov murdered Alyona and Lizaveta Ivanovna with a concealed axe rigged inside his coat to test his theory of the extraordinary man; overwhelmed by guilt and horror, he hid the untouched stolen pledges under a courtyard flagstone, while the decorator Nikolai merely scavenged dropped earrings.',
      requiredFacts: [
        'Rodion Raskolnikov was the killer',
        'The murder was committed with an axe concealed in a sewn coat sling using a decoy parcel as a distraction',
        'Nikolai is innocent and only found dropped earrings while Rodion buried the untouched loot under a courtyard stone',
      ],
      supportingEvidence: [
        'The axe handle had a sewn linen sling loop matching the torn interior of Rodion’s coat',
        'Rodion’s coat cuff contained blood and bone fragments matching the victim',
        'The decoy parcel was weighted with wood and iron to distract Alyona',
        'The essay "On Crime" revealed Rodion’s ideological motive to test his moral superiority',
        'The untouched money pouch was found hidden beneath the courtyard flagstone',
      ],
      acceptableAlternatives: [
        'Raskolnikov killed the pawnbroker and her sister using an axe carried in a coat loop and hid the loot under a stone, framing or letting Nikolai take the blame',
        'Rodion committed the murder to prove his philosophical theory and panicked, burying the money without spending it',
      ],
      commonMisconceptions: [
        'Nikolai the painter murdered Alyona for the gold earrings',
        'Alyona’s clients organized a gang robbery',
        'Lizaveta killed Alyona and then was killed in self-defense',
      ],
      unsupportedAssumptions: [
        'Assuming Rodion spent the stolen money to pay his rent',
        'Assuming Nikolai was Rodion’s accomplice',
      ],
    },
    officialSolution:
      'The killer is Rodion Raskolnikov. Motivated by his radical moral essay arguing that "extraordinary men" have the right to purge social parasites, Rodion engineered the murder of the pawnbroker Alyona. He crafted a weighted wooden decoy parcel to keep her preoccupied with complex knots, drew a woodman’s axe suspended from a custom linen loop sewn beneath his frock coat, and struck her down. When her innocent sister Lizaveta unexpectedly walked in, Rodion killed her in a frantic reflex. Overcome with instant psychological guilt and terror, he fled down the stairwell, accidentally dropping an earring box that the painter Nikolai later picked up. Rodion buried the intact, uncounted loot under a courtyard flagstone without spending a single kopeck.',
    officialExplanation:
      'The physical evidence dismantles the case against painter Nikolai. The dropped earring box was found on the second floor, not in the apartment. Rodion’s frock coat bears the torn linen sling that matches the loop on the murder axe, and the essay outlines the intellectual justification for the crime. Discovering the complete, uncounted treasure beneath the courtyard paving stone proves the crime was an ideological experiment that collapsed under crushing guilt.',
    scheduledDate: '2026-11-21',
    revealDate: '2026-11-21T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-006': {
    id: 'case-006',
    caseNumber: 'CASE #006',
    title: 'The Decadent Portrait',
    difficulty: 'Medium',
    location: 'Mayfair Atelier — The Locked Schoolroom',
    incidentTime: '01:10 AM',
    incidentDate: 'November 22, 2026',
    introduction:
      'Celebrated painter Basil Hallward was due to catch the midnight express to Paris, but never arrived at Victoria Station. Two days later, his personal traveling bags were found abandoned in the locked top-floor attic schoolroom of young socialite Dorian Gray’s Mayfair mansion. Inside the room, Basil was discovered dead beside a draped easel, having suffered fatal neck stab wounds from a bone-handled hunting blade. Dorian maintains Basil left the house peacefully hours before and claims an unknown intruder scaled the rain pipe.',
    objective:
      'Determine who killed Basil Hallward in the locked attic and uncover how the perpetrator attempted to cover up the crime.',
    maxInspections: 3,
    objects: [
      {
        id: 'draped_easel',
        name: 'Heavy Satin-Veiled Easel',
        description: 'A large portrait stand shrouded in purple and gold Florentine velvet.',
        icon: 'painting',
        sceneX: 50,
        sceneY: 48,
        accessibilityLabel: 'Inspect the veiled easel in the center of the attic',
      },
      {
        id: 'blackmail_note',
        name: 'Scorched Message in the Grate',
        description: 'A partially burned piece of stationery retrieved from the cold fireplace.',
        icon: 'logbook',
        sceneX: 75,
        sceneY: 38,
        accessibilityLabel: 'Inspect the scorched stationery in the fireplace grate',
      },
      {
        id: 'hallward_bag',
        name: 'Basil Hallward’s Travel Ulster',
        description: 'A tailored winter cloak and pigskin valise sitting on the luggage stool.',
        icon: 'suitcase',
        sceneX: 24,
        sceneY: 66,
        accessibilityLabel: 'Inspect Basil Hallward’s travel bag and coat',
      },
      {
        id: 'ormolu_clock',
        name: 'Gilded Ormolu Mantel Clock',
        description: 'An antique French mantel timepiece ticking above the hearth.',
        icon: 'clock',
        sceneX: 68,
        sceneY: 25,
        accessibilityLabel: 'Inspect the gilded ormolu mantel clock',
      },
      {
        id: 'brass_deadbolt_key',
        name: 'Sole Mortise Key on Velvet Chain',
        description: 'An intricate iron mortise key resting on the library writing desk.',
        icon: 'safe',
        sceneX: 36,
        sceneY: 82,
        accessibilityLabel: 'Inspect the sole mortise key on the desk',
      },
      {
        id: 'chemist_satchel',
        name: 'Chemist’s Leather Reagent Case',
        description: 'A black medical satchel containing glass carboys and rubber tubing beside the washstand.',
        icon: 'poison',
        sceneX: 86,
        sceneY: 70,
        accessibilityLabel: 'Inspect the chemist’s leather reagent case by the washstand',
      },
    ],
    evidenceMap: {
      draped_easel: {
        objectId: 'draped_easel',
        title: 'Blood-Splattered Grotesque Likeness',
        evidenceText:
          'Beneath the satin veil is a horrifying portrait of Dorian Gray, unnaturally withered and rotting with sinister malice. Fresh arterial blood splatters coat the canvas margin, and Basil’s initialed palette knife lies bent at the pedestal.',
        detailedObservation:
          'Basil saw the supernatural secret of Dorian’s corrupted portrait immediately before being attacked from behind.',
        visualType: 'painting',
      },
      blackmail_note: {
        objectId: 'blackmail_note',
        title: 'Blackmail Demand to Alan Campbell',
        evidenceText:
          'In Dorian’s hand: "Campbell, you will come immediately with your nitric acid apparatus. If you refuse, the letter concerning your private disgrace at Oxford goes to the Home Office tomorrow."',
        detailedObservation:
          'Dorian summoned disgraced chemist Alan Campbell under threat of exposure to destroy forensic traces using corrosive acids.',
        visualType: 'logbook',
      },
      hallward_bag: {
        objectId: 'hallward_bag',
        title: 'Concealed Luggage & Stamped Rail Pass',
        evidenceText:
          'Inside the valise is Basil’s ticket for the 11:45 PM Paris Express. The coat collar was severed from the rear by a six-inch blade, matching the bone-handled hunting dagger on Dorian’s study wall.',
        detailedObservation:
          'Basil never left the house to catch his train; he was murdered while his luggage was still stored inside Dorian’s hallway.',
        visualType: 'suitcase',
      },
      ormolu_clock: {
        objectId: 'ormolu_clock',
        title: 'Jarred Clockwork with Bloody Signet Print',
        evidenceText:
          'The pendulum mechanism was jolted to a stop at 11:22 PM during a physical struggle. A bloody thumbprint on the gold leaf bezel shows the distinctive crest of the Gray family signet ring worn on Dorian’s hand.',
        detailedObservation:
          'Dorian was grappling directly with the victim at 11:22 PM, refuting his claim that he was dining downstairs at that hour.',
        visualType: 'clock',
      },
      brass_deadbolt_key: {
        objectId: 'brass_deadbolt_key',
        title: 'Inside-Only Deadbolt Lock',
        evidenceText:
          'The heavy attic door was locked with an old four-lever Chubb deadbolt. Dust on the exterior lintel was undisturbed, and the window shutters were bolted and sealed with cobwebs. Only one key exists, kept in Dorian’s waistcoat.',
        detailedObservation:
          'No burglar could have entered through the window or scaled the pipe; only someone holding Dorian’s key could access the room.',
        visualType: 'safe',
      },
      chemist_satchel: {
        objectId: 'chemist_satchel',
        title: 'Carboys of Fuming Nitric Acid',
        evidenceText:
          'Contains high-grade fuming nitric acid and rubber aprons belonging to Dr. Alan Campbell. A scribbled diary note from Campbell reads: "He forced me to burn the body in the attic fireplace... God forgive me, I cannot live with this."',
        detailedObservation:
          'Dorian forced Campbell to chemically dissolve Basil’s body and destroy the murder weapon, confirming the cover-up.',
        visualType: 'poison',
      },
    },
    rubric: {
      correctConclusion:
        'Dorian Gray murdered Basil Hallward in the locked attic schoolroom with a hunting knife after Basil viewed the corrupted, rotting portrait; Dorian then blackmailed chemist Alan Campbell with a scandalous letter to chemically dispose of the remains and evidence.',
      requiredFacts: [
        'Dorian Gray killed Basil Hallward',
        'The murder occurred because Basil discovered the secret of the rotting portrait',
        'Dorian blackmailed chemist Alan Campbell to dissolve the corpse with nitric acid',
      ],
      supportingEvidence: [
        'The grotesque portrait beneath the drape was spattered with Basil’s fresh blood',
        'A bloody thumbprint on the stopped clock matches Dorian’s family signet ring',
        'Basil’s traveling luggage was hidden in the house with an unused Paris ticket',
        'The locked room was only accessible by the single key in Dorian’s possession',
        'The scorched letter and satchel prove Alan Campbell was blackmailed to destroy evidence',
      ],
      acceptableAlternatives: [
        'Dorian killed Basil in a rage when Basil saw his portrait and forced Alan Campbell to dissolve the body with acid',
        'Dorian stabbed Basil Hallward in the locked room to hide his portrait secret and used Campbell to clean up the crime scene',
      ],
      commonMisconceptions: [
        'An intruder climbed through the window and killed Basil for his luggage',
        'Basil committed suicide in despair after seeing the ruined painting',
        'Alan Campbell killed Basil out of jealousy',
      ],
      unsupportedAssumptions: [
        'Assuming Basil was poisoned before being stabbed',
        'Assuming Lord Henry helped commit the murder',
      ],
    },
    officialSolution:
      'Dorian Gray murdered Basil Hallward in cold blood. When Basil visited the Mayfair mansion before his train journey, he urged Dorian to repent his hedonistic sins. Dorian led Basil up to the locked old schoolroom—to which only Dorian held the single key—and unveiled the portrait, exposing its horrifying, rotted degeneration. When Basil reacted in stunned horror and implored him to pray, Dorian fell into a fit of uncontrollable rage, seized a hunting dagger, and stabbed Basil repeatedly in the neck at 11:22 PM. Dorian then concealed Basil’s luggage, manufactured an alibi, and blackmailed chemist Alan Campbell into using nitric acid to dissolve the body and forensic remains.',
    officialExplanation:
      'The locked-room mystery unravels through the physical constraints of the attic: the windows were bolted and cobwebbed, leaving the single key on Dorian’s velvet chain as the only entry. The stopped ormolu clock bears Dorian’s bloody signet print, disproving his alibi. The nitric acid satchel and scorched blackmail letter corroborate the coerced disposal of evidence by Alan Campbell.',
    scheduledDate: '2026-11-22',
    revealDate: '2026-11-22T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-007': {
    id: 'case-007',
    caseNumber: 'CASE #007',
    title: 'The Vanishing Anniversary',
    difficulty: 'Hard',
    location: 'Riverfront Residence — Kitchen & Boathouse',
    incidentTime: '10:30 AM',
    incidentDate: 'November 23, 2026',
    introduction:
      'On the morning of their fifth wedding anniversary, writer Nick Elliott returned home to find his front door wide open, an iron smashed against the hallway floor, and a shattered glass coffee table. His wife, prominent heiress and children\'s book author Amy Elliott, was missing. Forensic sweeps revealed extensive blood washed clean from the kitchen tile and a half-burned diary detailing fears of Nick’s escalating violence. Detectives suspect Nick staged a burglary to collect Amy’s $1.2 million life insurance.',
    objective:
      'Determine whether Amy Elliott was abducted or if the crime scene was manufactured, and identify the true mastermind.',
    maxInspections: 3,
    objects: [
      {
        id: 'luminol_kitchen_floor',
        name: 'Luminol-Treated Kitchen Tiles',
        description: 'A spotless ceramic kitchen floor glowing under forensic ultraviolet illumination.',
        icon: 'footprints',
        sceneX: 30,
        sceneY: 65,
        accessibilityLabel: 'Inspect the luminol-treated kitchen tiles',
      },
      {
        id: 'scorched_anniversary_diary',
        name: 'Charred Leather Journal',
        description: 'A heat-damaged diary discovered among birch logs in the living room fireplace.',
        icon: 'logbook',
        sceneX: 70,
        sceneY: 40,
        accessibilityLabel: 'Inspect the charred leather journal in the fireplace',
      },
      {
        id: 'scavenger_hunt_card',
        name: 'Anniversary Scavenger Hunt Envelope',
        description: 'A blue envelope resting in the garden tool shed labeled "Clue #4 For My Darling Husband".',
        icon: 'ticket',
        sceneX: 18,
        sceneY: 35,
        accessibilityLabel: 'Inspect the anniversary scavenger hunt envelope in the shed',
      },
      {
        id: 'boathouse_canoe',
        name: 'Concealed Tarp in the Boathouse Slip',
        description: 'A river canoe covered with a weathered canvas tarp at the private dock.',
        icon: 'briefcase',
        sceneX: 84,
        sceneY: 78,
        accessibilityLabel: 'Inspect the concealed tarp and gear in the boathouse slip',
      },
      {
        id: 'smart_doorbell_router',
        name: 'Smart Home Security Controller',
        description: 'A digital automation hub mounted on the hallway console tracking entry logs.',
        icon: 'cctv',
        sceneX: 50,
        sceneY: 28,
        accessibilityLabel: 'Inspect the smart home security controller on the console',
      },
      {
        id: 'sedative_mug',
        name: 'Unwashed Ceramic Coffee Mug',
        description: 'A heavy ceramic mug sitting by the sink with a dried ring of dark liquid.',
        icon: 'cup',
        sceneX: 42,
        sceneY: 82,
        accessibilityLabel: 'Inspect the unwashed ceramic coffee mug by the sink',
      },
    ],
    evidenceMap: {
      luminol_kitchen_floor: {
        objectId: 'luminol_kitchen_floor',
        title: 'Anticoagulant-Treated Staged Blood Pool',
        evidenceText:
          'Forensics detected over a pint of Amy’s blood, but chemical analysis shows high concentrations of sodium citrate (a laboratory anticoagulant). Punctures on the linoleum match medical phlebotomy needles.',
        detailedObservation:
          'The blood was not spilled from a violent trauma; it was drawn with medical needles over prior weeks and deliberately poured across the tiles.',
        visualType: 'footprints',
      },
      scorched_anniversary_diary: {
        objectId: 'scorched_anniversary_diary',
        title: 'Retrospectively Fabricated Journal',
        evidenceText:
          'Entries spanning two years depict Nick threatening her life. However, gas chromatography proves every entry—from 2024 to last week—was written using the same single pen with identical ink drying oxidation, fabricated in one recent sitting.',
        detailedObservation:
          'The diary was forged recently as planted evidence to frame Nick for murder.',
        visualType: 'logbook',
      },
      scavenger_hunt_card: {
        objectId: 'scavenger_hunt_card',
        title: 'Framing Scavenger Hunt Riddle',
        evidenceText:
          'A rhyming clue leading to Nick’s study desk: hidden inside is an unauthorized $1.2M life insurance policy signed with Nick’s forged signature and maxed-out credit card receipts for high-end luxury items.',
        detailedObservation:
          'The scavenger hunt was designed to guide investigators directly to financial evidence that would incriminate Nick.',
        visualType: 'ticket',
      },
      boathouse_canoe: {
        objectId: 'boathouse_canoe',
        title: 'Fugitive Disguise Kit & Secret Cash',
        evidenceText:
          'Hidden under the canoe tarp: a brown brunette wig, colored contact lenses, a fake Missouri driver\'s license under the name "Nancy Collins", and $20,000 in banded cash withdrawn from Amy\'s private trust.',
        detailedObservation:
          'Amy was not abducted; she carefully prepared an alias, cash, and disguise to disappear on her own terms.',
        visualType: 'briefcase',
      },
      smart_doorbell_router: {
        objectId: 'smart_doorbell_router',
        title: 'Scheduled Video Blackout & Departure',
        evidenceText:
          'The exterior camera was programmed to cycle into a 15-minute diagnostic loop at 08:30 AM via Amy’s password. A reflection in the glass storm door at 08:34 AM shows a woman in a raincoat and cap walking briskly away carrying a duffel bag.',
        detailedObservation:
          'Amy voluntarily walked out of the house unharmed while the cameras were disabled, before Nick returned.',
        visualType: 'cctv',
      },
      sedative_mug: {
        objectId: 'sedative_mug',
        title: 'Laced Sleeping Draught for Husband',
        evidenceText:
          'The coffee inside contains a heavy dose of zolpidem (Ambien). Amy’s lipstick print is on the rim, but Nick never drank it because he stopped at a sports bar on his way home.',
        detailedObservation:
          'Amy intended to drug Nick so he would sleep through the staged break-in and appear guilty of incapacitation.',
        visualType: 'poison',
      },
    },
    rubric: {
      correctConclusion:
        'Amy Elliott was never kidnapped; she meticulously staged her own abduction and framed her husband Nick for her murder using self-drawn blood, a forged retrospective diary, and planted financial debts to punish him for marital infidelity and neglect.',
      requiredFacts: [
        'Amy Elliott staged her own disappearance and was not kidnapped',
        'The crime scene was manufactured using self-drawn blood treated with anticoagulants and a fabricated diary',
        'Amy framed her husband Nick as revenge for infidelity/neglect',
      ],
      supportingEvidence: [
        'The kitchen blood contained anticoagulant and phlebotomy needle marks',
        'The diary was proven to be written in a single recent sitting with identical ink',
        'The scavenger hunt was designed to lead police to forged life insurance papers',
        'The boathouse contained a wig, alias ID, and cash for Amy’s escape',
        'Doorbell router logs captured Amy leaving voluntarily with a duffel bag during a programmed camera blackout',
      ],
      acceptableAlternatives: [
        'Amy faked her own murder to frame Nick using her own stored blood and a fake diary before fleeing in disguise',
        'The kidnapping was a hoax orchestrated by Amy Dunne/Elliott to send Nick to prison for her murder',
      ],
      commonMisconceptions: [
        'Nick murdered Amy and dissolved her body in the river',
        'A home invader broke in and abducted Amy for ransom',
        'Nick’s lover broke into the house and murdered Amy',
      ],
      unsupportedAssumptions: [
        'Assuming Nick hired a hitman',
        'Assuming Amy was actually injured during a break-in',
      ],
    },
    officialSolution:
      'Amy Elliott was not the victim of a violent home invasion. Having discovered Nick’s infidelity and resentful of his neglect, Amy spent months planning the ultimate revenge: framing him for her capital murder. Over three weeks, she used phlebotomy needles to draw her own blood, preserving it with sodium citrate. On the morning of their anniversary, she staged a struggle in the living room, poured her stored blood across the kitchen floor, and superficially mopped it with Nick’s golf towel. She planted a forged diary portraying Nick as abusive, altered the smart router to blackout the cameras, and guided detectives via a "scavenger hunt" to a forged life insurance policy. At 08:34 AM, Amy slipped away in disguise with cash and a forged ID.',
    officialExplanation:
      'The physical evidence exposes the staged nature of the crime. Natural arterial splatter is absent; the blood was chemically preserved with anticoagulant and poured. Ink analysis proves the diary was manufactured in one sitting. Finally, the disguise kit in the boathouse and the reflection of Amy walking away at 08:34 AM confirm that Amy is alive and executing a vindictive psychological frame-up.',
    scheduledDate: '2026-11-23',
    revealDate: '2026-11-23T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-008': {
    id: 'case-008',
    caseNumber: 'CASE #008',
    title: 'The Prometheus Protocol',
    difficulty: 'Hard',
    location: 'Bavarian Cryo-Genetics — Sub-Level 3',
    incidentTime: '03:45 AM',
    incidentDate: 'November 24, 2026',
    introduction:
      'Chief biophysical researcher Dr. Victor Waldman was discovered dead inside his high-containment sub-basement laboratory, crushed against a secondary ventilation bulkhead. The facility director claimed a cryogenic coolant rupture resulted in a fatal structural collapse. However, the reinforced acrylic cylinder of the central bio-incubation tank was blown outward from the inside, high-voltage galvanic dynamos were shorted, and Victor’s throat displays massive contusions that exceed human anatomical dimensions.',
    objective:
      'Identify what occurred in Sub-Level 3, determine the cause of Victor Waldman’s death, and trace the escape route of the entity involved.',
    maxInspections: 3,
    objects: [
      {
        id: 'shattered_incubation_vat',
        name: 'Reinforced Bio-Incubation Tank',
        description: 'A 10-foot cylindrical glass vat shattered into jagged shards on the central dais.',
        icon: 'safe',
        sceneX: 52,
        sceneY: 52,
        accessibilityLabel: 'Inspect the shattered bio-incubation tank on the central dais',
      },
      {
        id: 'galvanic_generator_board',
        name: 'High-Voltage Reanimation Relay',
        description: 'An industrial electrical console with massive circuit breakers thrown open.',
        icon: 'clock',
        sceneX: 20,
        sceneY: 36,
        accessibilityLabel: 'Inspect the high-voltage reanimation relay on the control panel',
      },
      {
        id: 'torn_research_journal',
        name: 'Burned Laboratory Logbook',
        description: 'A blackened leather notebook resting beside the chemical waste incinerator.',
        icon: 'logbook',
        sceneX: 72,
        sceneY: 68,
        accessibilityLabel: 'Inspect the burned laboratory logbook near the incinerator',
      },
      {
        id: 'abnormal_tracks',
        name: 'Heavy Footprints in Coolant Slag',
        description: 'Deep impressions pressed into leaking chemical coolant and metal shavings.',
        icon: 'footprints',
        sceneX: 38,
        sceneY: 82,
        accessibilityLabel: 'Inspect the deep footprints in the coolant slag',
      },
      {
        id: 'tranquilizer_carbine',
        name: 'Pneumatic Neurotoxin Rifle',
        description: 'A high-pressure pneumatic rifle dropped on the floor with its safety disengaged.',
        icon: 'briefcase',
        sceneX: 84,
        sceneY: 42,
        accessibilityLabel: 'Inspect the pneumatic neurotoxin rifle on the floor',
      },
      {
        id: 'severed_gold_locket',
        name: 'Torn Miniature Portrait Locket',
        description: 'A delicate gold chain and oval miniature portrait caught on the ventilation grill.',
        icon: 'watch',
        sceneX: 60,
        sceneY: 22,
        accessibilityLabel: 'Inspect the torn gold miniature portrait on the ventilation grill',
      },
    ],
    evidenceMap: {
      shattered_incubation_vat: {
        objectId: 'shattered_incubation_vat',
        title: 'Biomechanical Specimen Containment Failure',
        evidenceText:
          'The 3-inch thick laminated polymer was bent and fractured outward from within. Amniotic nutrient fluid and synthetic muscle fibers coat the dais, with broken carbon-fiber restraint cuffs snapped under tens of thousands of Newtons of force.',
        detailedObservation:
          'An artificial humanoid specimen broke free from the containment cylinder using overwhelming superhuman physical power.',
        visualType: 'safe',
      },
      galvanic_generator_board: {
        objectId: 'galvanic_generator_board',
        title: '3:30 AM Electrical Surge Discharge',
        evidenceText:
          'Telemetry shows a 45,000-volt bio-stimulus surge was manually initiated at 03:30 AM. Bloodstained handprints on the override levers match Victor’s hands, indicating he successfully reanimated the tissue before the incident.',
        detailedObservation:
          'Victor brought the creation to life minutes before his death.',
        visualType: 'clock',
      },
      torn_research_journal: {
        objectId: 'torn_research_journal',
        title: 'Victor\'s Horror & Rejection Notes',
        evidenceText:
          'Legible entries: "The breath returned... its dull yellow eyes parted. A catastrophe of beauty turned to horror. I shrank back in disgust from the wretched fiend I had created. It reached out its hand, uttering guttural sounds of longing, but I seized the rifle to destroy it."',
        detailedObservation:
          'Victor panicked upon seeing his creation awakened, rejected it, and attempted to kill it, provoking a lethal confrontation.',
        visualType: 'logbook',
      },
      abnormal_tracks: {
        objectId: 'abnormal_tracks',
        title: 'Inhuman 18-Inch Bare Footprints',
        evidenceText:
          'The impressions measure 18 inches long with broad, splayed toes and profound depth in the steel plating, leading from the vat to the torn ventilation shaft. The stride length exceeds eight feet.',
        detailedObservation:
          'The escaping creature possesses an immense, non-human stature and fled through the ventilation shaft toward the river.',
        visualType: 'footprints',
      },
      tranquilizer_carbine: {
        objectId: 'tranquilizer_carbine',
        title: 'Discharged Neurotoxin Dart',
        evidenceText:
          'The carbine fired one 50mg carfentanil dart. The dart is embedded in a ceiling pipe, indicating Victor missed his target during a sudden struggle when the creature lunged at him.',
        detailedObservation:
          'Victor provoked the attack by shooting at the creature, which retaliated in instinctive self-defense.',
        visualType: 'briefcase',
      },
      severed_gold_locket: {
        objectId: 'severed_gold_locket',
        title: 'Victor\'s Torn Family Heirlooms',
        evidenceText:
          'Victor’s cherished locket containing the portrait of his bride Elizabeth was ripped from his neck. Trace biometric gel and a gigantic thumbprint on the gold casing confirm the creature took it before escaping through the exhaust grate.',
        detailedObservation:
          'The creature fled into the winter storm, retaining Victor’s locket as a token of connection and identity.',
        visualType: 'watch',
      },
    },
    rubric: {
      correctConclusion:
        'Dr. Victor Waldman successfully reanimated a synthetic superhuman creature ("Subject Adam"); repulsed and terrified by his creation, Victor attempted to kill it with a neurotoxin rifle, but the creature broke free, crushed Victor’s throat in self-defense, and fled into the exterior canal through the exhaust duct carrying Victor’s locket.',
      requiredFacts: [
        'Victor Waldman reanimated a synthetic humanoid creature that broke out of the vat',
        'Victor tried to kill the creature with a tranquilizer rifle, provoking a fatal counter-attack',
        'The creature killed Victor by strangulation/crushing and fled through the ventilation grate into the canal',
      ],
      supportingEvidence: [
        'The incubation tank was shattered from the inside with broken carbon restraint cuffs',
        'The generator board shows a 45,000-volt surge executed by Victor at 03:30 AM',
        'Victor’s journal documents his horror and decision to terminate the creature',
        'The tranquilizer rifle fired a single dart into the ceiling during the struggle',
        '18-inch tracks lead to the torn ventilation grate where Victor’s locket was taken',
      ],
      acceptableAlternatives: [
        'Dr. Victor brought a monster/synthetic creature to life and was killed by it when he tried to shoot it',
        'The reanimated subject broke out of containment after Victor attacked it, strangling Victor and escaping into the vents',
      ],
      commonMisconceptions: [
        'An electrical transformer exploded and caused a toxic coolant blowout that killed Victor',
        'A rival corporate espionage agent broke in and assassinated Victor',
        'The lab director poisoned Victor over patent royalties',
      ],
      unsupportedAssumptions: [
        'Assuming the creature had human accomplices outside',
        'Assuming Victor committed suicide',
      ],
    },
    officialSolution:
      'Dr. Victor Waldman was killed by his own creation. Pursuing the forbidden secret of reanimation, Victor constructed a massive synthetic subject and delivered a 45,000-volt charge at 03:30 AM. When the creature opened its eyes and reached for him with childlike devotion, Victor was overwhelmed by visceral horror and disgust. Victor grabbed a pneumatic neurotoxin carbine to terminate the creature. The creature shattered the polymer tank in alarm, dodged the tranquilizer shot, seized Victor by the throat, and crushed his trachea. Traumatized and confused, the creature tore Victor’s family locket from his neck, bent the exhaust grate open, and vanished into the freezing canal river outside.',
    officialExplanation:
      'The outward explosion of the incubation tank and broken heavy cuffs refute the director’s claim of an electrical explosion. The fired dart in the ceiling and the journal entry verify that Victor attacked his awakened creation first. The gigantic 18-inch footprints and torn ventilation duct establish the creature’s overwhelming physical power and route of escape.',
    scheduledDate: '2026-11-24',
    revealDate: '2026-11-24T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-009': {
    id: 'case-009',
    caseNumber: 'CASE #009',
    title: 'The Sunlit Shore',
    difficulty: 'Easy',
    location: 'Algiers Coastal Cove — The Spring Ridge',
    incidentTime: '04:20 PM',
    incidentDate: 'November 25, 2026',
    introduction:
      'On a blindingly hot afternoon along the stony coast of Algiers, shipping clerk Arthur Meursault discharged five rounds from a revolver into a local man near a freshwater spring. Meursault made no attempt to flee, displayed eerie emotional detachment, and calmly surrendered to arriving gendarmes. The prosecution contends Meursault carried out a premeditated execution on behalf of his disreputable associate Raymond Sintès. Meursault insists he bore no malice and was overwhelmed by sunstroke and a dazzling blade reflection.',
    objective:
      'Determine the sequence of events leading to the shooting and assess whether the homicide was premeditated or triggered by sensory disorientation and fatal circumstance.',
    maxInspections: 3,
    objects: [
      {
        id: 'six_shot_revolver',
        name: 'Nickel-Plated .38 Service Revolver',
        description: 'A polished six-shot revolver resting on a linen beach towel beside Meursault.',
        icon: 'safe',
        sceneX: 28,
        sceneY: 74,
        accessibilityLabel: 'Inspect the nickel-plated service revolver on the beach towel',
      },
      {
        id: 'pearl_switchblade',
        name: 'Reflective Steel Pocket Knife',
        description: 'An open pearl-handled clasp knife lying in the white sand beside the spring rocks.',
        icon: 'feather',
        sceneX: 62,
        sceneY: 60,
        accessibilityLabel: 'Inspect the reflective steel pocket knife in the sand',
      },
      {
        id: 'mercury_thermometer',
        name: 'Kiosk Ambient Weather Gauge',
        description: 'A public coastal station barometer and brass thermometer mounted on the pavilion post.',
        icon: 'clock',
        sceneX: 80,
        sceneY: 30,
        accessibilityLabel: 'Inspect the weather gauge on the pavilion post',
      },
      {
        id: 'raymond_letter',
        name: 'Drafted Vengeance Epistle',
        description: 'A folded handwritten draft found tucked inside Meursault’s linen jacket pocket.',
        icon: 'logbook',
        sceneX: 20,
        sceneY: 38,
        accessibilityLabel: 'Inspect the drafted letter in Meursault’s jacket pocket',
      },
      {
        id: 'mortuary_telegram',
        name: 'Maretz Asylum Death Notice',
        description: 'A formal notification telegram stamped five days prior from the home for the aged.',
        icon: 'ticket',
        sceneX: 45,
        sceneY: 82,
        accessibilityLabel: 'Inspect the mortuary telegram from the home for the aged',
      },
      {
        id: 'isolated_footsteps',
        name: 'Solitary Dune Tracks',
        description: 'A single set of scuffed espadrille footprints traversing from the beach house to the spring.',
        icon: 'footprints',
        sceneX: 52,
        sceneY: 42,
        accessibilityLabel: 'Inspect the solitary foot tracks across the sand dunes',
      },
    ],
    evidenceMap: {
      six_shot_revolver: {
        objectId: 'six_shot_revolver',
        title: 'One Shot Followed by Four Delayed Discharges',
        evidenceText:
          'Ballistics indicate chamber 1 was fired, followed by a distinct 4-second pause, after which chambers 2 through 5 were discharged into the fallen man. The revolver originally belonged to Raymond Sintès, who handed it to Meursault at 2:00 PM.',
        detailedObservation:
          'Meursault had previously confiscated the weapon to stop Raymond from shooting; the fatal encounter occurred when Meursault was holding the gun for safekeeping.',
        visualType: 'safe',
      },
      pearl_switchblade: {
        objectId: 'pearl_switchblade',
        title: '4:00 PM Glare Angle Toward the Spring',
        evidenceText:
          'The switchblade’s 4-inch mirror-polished blade caught the low, scorching afternoon sun at a 42-degree angle, directing an intense blinding reflection straight into anyone approaching along the rocky spring path.',
        detailedObservation:
          'The drawn knife created a blinding flash directly into Meursault’s eyes, triggering a panicked reflexive discharge.',
        visualType: 'feather',
      },
      mercury_thermometer: {
        objectId: 'mercury_thermometer',
        title: 'Extreme 43°C Heatwave & Solar Radiation',
        evidenceText:
          'The temperature records 43°C (109°F) with blinding white heat off the limestone bluffs. Medical inspection notes Meursault suffered severe solar erythema, throbbing temples, and sensory disorientation.',
        detailedObservation:
          'The oppressive heat impaired cognitive judgment and induced severe physical distress.',
        visualType: 'clock',
      },
      raymond_letter: {
        objectId: 'raymond_letter',
        title: 'Raymond\'s Vendetta Draft',
        evidenceText:
          'A harsh letter drafted by Meursault for Raymond to punish his mistress. However, notes on the reverse indicate Meursault told Raymond: "Give me the revolver. If he attacks with a knife, I will shoot, but do not look for trouble."',
        detailedObservation:
          'Meursault held the gun specifically to de-escalate Raymond’s violent temper, not with a personal motive to murder.',
        visualType: 'logbook',
      },
      mortuary_telegram: {
        objectId: 'mortuary_telegram',
        title: 'Total Affective Flatness',
        evidenceText:
          'Notice of his mother’s death. Witnesses testified Meursault did not weep at the funeral, smoked cigarettes, and swam with a woman the next morning—fueling the prosecutor’s charge of being a heartless monster.',
        detailedObservation:
          'Meursault’s psychological dissociation and lack of conventional emotional display prejudice the court against him despite the absence of malicious intent.',
        visualType: 'ticket',
      },
      isolated_footsteps: {
        objectId: 'isolated_footsteps',
        title: 'Wandering Path Toward Water Shade',
        evidenceText:
          'Tracks show Meursault walked out alone toward the spring strictly to seek cool water and shade beneath the cliff, surprised to find the victim resting in the rocks.',
        detailedObservation:
          'There was no pursuit or ambush; Meursault arrived at the spring merely escaping the unbearable sun.',
        visualType: 'footprints',
      },
    },
    rubric: {
      correctConclusion:
        'Arthur Meursault had no premeditated intention to murder; having taken the gun earlier to prevent his neighbor Raymond from shooting, he walked alone to the spring to escape the blinding 43°C heat, where the victim drew a knife whose reflection blinded Meursault, triggering an initial reflexive gunshot followed by four alienated shots in existential despair.',
      requiredFacts: [
        'Meursault had no premeditated plan to kill and held the gun to stop Raymond from shooting',
        'He walked alone to the spring simply to escape the blinding heat and find shade',
        'The glare from the victim’s knife disoriented Meursault in the extreme sun, prompting the fatal shot',
      ],
      supportingEvidence: [
        'The revolver was surrendered by Raymond to Meursault for safekeeping',
        'The mirror-polished blade produced a blinding reflection into the path at 4:00 PM',
        'The thermometer documented 43°C heat that induced solar delirium',
        'Single dune tracks prove Meursault was walking alone toward the water without an ambush plan',
        'The initial shot was separated by four seconds from the final four discharges',
      ],
      acceptableAlternatives: [
        'Meursault shot the victim without premeditation when blinded by sun reflecting off the knife at the spring, having taken the gun to disarm Raymond',
        'The killing was a tragic result of sunstroke, blinding knife reflection, and absurd coincidence rather than a planned execution',
      ],
      commonMisconceptions: [
        'Meursault was a paid assassin executing a gang hit for Raymond',
        'The victim attacked Meursault from behind and Meursault fought in hand-to-hand combat',
        'Raymond fired the gun and framed Meursault',
      ],
      unsupportedAssumptions: [
        'Assuming Meursault had a secret romance with the victim’s sister',
        'Assuming Meursault fled the scene',
      ],
    },
    officialSolution:
      'The killing of the Arab was not a premeditated execution. Hours earlier, Raymond had brandished the revolver during an initial scuffle, but Meursault persuaded him to hand over the weapon to prevent bloodshed. Seeking relief from the intolerable 43°C heat, Meursault walked alone along the shore toward the cool freshwater spring. When he rounded the rocks, he unexpectedly encountered the victim resting in the shade. The victim drew a pocket knife; the sun struck the polished blade, casting a blinding ray of light into Meursault’s sweat-stung eyes. Dazed by heatstroke and solar delirium, Meursault reflexively pulled the trigger. After a four-second pause in stunned realization, he fired four more shots into the inert body, shattering his peaceful reality.',
    officialExplanation:
      'The evidence contradicts the prosecution’s theory of cold-blooded conspiracy. Solitary footprints confirm Meursault wandered alone toward the spring to escape the heat. Raymond’s revolver was in Meursault’s pocket to prevent violence. The knife’s angle caused acute solar glare at 42°C, inducing a reflexive panic response. Meursault’s emotional detachment at his mother’s funeral explains his stoic demeanor, but the physical forensic facts prove lack of premeditation.',
    scheduledDate: '2026-11-25',
    revealDate: '2026-11-25T19:00:00.000Z',
    status: 'scheduled',
  },

  'case-010': {
    id: 'case-010',
    caseNumber: 'CASE #010',
    title: 'The Ghost of Manderley',
    difficulty: 'Medium',
    location: 'Manderley Estate — The Boathouse & West Wing',
    incidentTime: '11:50 PM',
    incidentDate: 'November 26, 2026',
    introduction:
      'During a dense coastal storm, divers salvaged a sunken cabin sailboat from the seabed of Manderley Cove, previously believed to have drifted and foundered accidentally a year ago. Locked inside the flooded cabin was the preserved body of Maxim de Winter’s first wife, the iconic Rebecca. Forensic examination revealed drilled scuttle holes in the hull and a bullet wound in her spine. Hours after the divers made their report, flames engulfed the West Wing of Manderley, and sinister housekeeper Mrs. Danvers vanished into the fog.',
    objective:
      'Unravel the truth behind Rebecca de Winter’s death, explain how the boat was scuttled, and determine who started the fire that consumed Manderley.',
    maxInspections: 3,
    objects: [
      {
        id: 'scuttled_keel',
        name: 'Auger-Bored Sailboat Keel',
        description: 'The recovered hull of the sailboat "Je Reviens" resting on the boathouse cradle.',
        icon: 'safe',
        sceneX: 30,
        sceneY: 70,
        accessibilityLabel: 'Inspect the recovered sailboat hull on the boathouse cradle',
      },
      {
        id: 'london_doctor_file',
        name: 'Sealed Harley Street Medical Record',
        description: 'A confidential physician’s envelope recovered from Rebecca’s locked morning room desk.',
        icon: 'logbook',
        sceneX: 72,
        sceneY: 45,
        accessibilityLabel: 'Inspect the sealed Harley Street medical record',
      },
      {
        id: 'spent_cartridge',
        name: 'Corroded .32 Pistol Casing',
        description: 'A tarnished brass shell casing discovered wedged between the boathouse floorboards.',
        icon: 'ticket',
        sceneX: 52,
        sceneY: 82,
        accessibilityLabel: 'Inspect the corroded brass shell casing in the boathouse',
      },
      {
        id: 'danvers_keyring',
        name: 'Housekeeper’s Châtelaine Keyring',
        description: 'A ring of master keys left hanging on the door handle of Rebecca’s preserved bedroom.',
        icon: 'watch',
        sceneX: 84,
        sceneY: 34,
        accessibilityLabel: 'Inspect the housekeeper’s key ring on the bedroom door',
      },
      {
        id: 'kerosene_canister',
        name: 'Empty Paraffin Fuel Can',
        description: 'A five-gallon tin of heating oil abandoned at the base of the gallery staircase.',
        icon: 'poison',
        sceneX: 18,
        sceneY: 48,
        accessibilityLabel: 'Inspect the empty paraffin fuel can on the staircase',
      },
      {
        id: 'tidal_navigation_chart',
        name: 'Annotated Tidal Current Map',
        description: 'A marine coastal chart pinned to the boathouse workbench with pencil notations.',
        icon: 'clock',
        sceneX: 45,
        sceneY: 26,
        accessibilityLabel: 'Inspect the annotated marine tidal chart on the workbench',
      },
    ],
    evidenceMap: {
      scuttled_keel: {
        objectId: 'scuttled_keel',
        title: 'Deliberately Drilled Auger Holes',
        evidenceText:
          'Three 2-inch circular holes were drilled cleanly from inside the hull through the bottom timbers using a hand shipwright’s auger. Wooden bungs were driven in and then knocked out after reaching the deep channel.',
        detailedObservation:
          'The boat did not founder in an accidental squall; it was intentionally scuttled to sink quickly in the deep trough.',
        visualType: 'safe',
      },
      london_doctor_file: {
        objectId: 'london_doctor_file',
        title: 'Terminal Malignancy Diagnosis',
        evidenceText:
          'Consultation notes from Dr. Baker dated the morning of Rebecca’s death: diagnosed with inoperable terminal uterine carcinoma with weeks to live in agonizing pain, rendering her completely sterile.',
        detailedObservation:
          'Rebecca lied about being pregnant to provoke Maxim into killing her, orchestrating her own death to avoid an agonizing, undignified demise.',
        visualType: 'logbook',
      },
      spent_cartridge: {
        objectId: 'spent_cartridge',
        title: 'Maxim\'s Sporting Rifle Cartridge',
        evidenceText:
          'Matches Maxim de Winter’s engraved Beretta sporting pistol. The shot was fired inside the boathouse cabin at close range directly into Rebecca’s thoracic spine before she was placed in the boat.',
        detailedObservation:
          'Maxim shot Rebecca in the boathouse during an explosive confrontation, then placed her body in the boat.',
        visualType: 'ticket',
      },
      danvers_keyring: {
        objectId: 'danvers_keyring',
        title: 'Mrs. Danvers\'s Fanatical Vow',
        evidenceText:
          'Beside the keys is a final letter from Mrs. Danvers: "Maxim murdered my beautiful Rebecca. If she cannot have Manderley, then neither shall he nor his pale little bride. I will burn her sanctuary to the ground."',
        detailedObservation:
          'Mrs. Danvers learned of the boat’s recovery, realized Maxim had killed Rebecca, and committed arson to destroy the estate.',
        visualType: 'watch',
      },
      kerosene_canister: {
        objectId: 'kerosene_canister',
        title: 'Accelerant Trails Through the West Wing',
        evidenceText:
          'Paraffin residue coats the velvet drapes, upholstery, and carpets of Rebecca’s preserved suite, ignited with match strike strips from the housekeeper’s pantry.',
        detailedObservation:
          'The estate fire was deliberate arson executed by Mrs. Danvers before her disappearance.',
        visualType: 'poison',
      },
      tidal_navigation_chart: {
        objectId: 'tidal_navigation_chart',
        title: 'Maxim\'s Calculated Sinking Coordinates',
        evidenceText:
          'Pencil calculations in Maxim’s handwriting mark the exact coordinates of the deep marine rift and 11:30 PM ebb tide, ensuring the scuttled boat would be swept out to sea and never found.',
        detailedObservation:
          'Maxim meticulously planned the sinking to make Rebecca’s death appear as a tragic maritime accident.',
        visualType: 'clock',
      },
    },
    rubric: {
      correctConclusion:
        'Maxim de Winter shot Rebecca in the boathouse after she taunted him with false claims of being pregnant with another man\'s child, deliberately provoking him because she had received a secret terminal cancer diagnosis; Maxim then scuttled her boat with auger holes to fake an accidental drowning, and housekeeper Mrs. Danvers set fire to Manderley in vengeful grief when the sunken boat was discovered.',
      requiredFacts: [
        'Maxim de Winter shot Rebecca in the boathouse and scuttled her sailboat with drilled holes',
        'Rebecca provoked Maxim to kill her because she had secret terminal inoperable cancer',
        'Mrs. Danvers burned Manderley down after discovering the truth about Rebecca’s death',
      ],
      supportingEvidence: [
        'The sailboat keel had three drilled auger holes made from the inside',
        'The medical file revealed Rebecca was terminally ill with inoperable cancer',
        'The spent cartridge in the boathouse matches Maxim’s sporting gun',
        'The marine chart showed Maxim calculated the tides to sink the boat in the deep trench',
        'The empty kerosene can and Mrs. Danvers’s letter confirm she committed arson',
      ],
      acceptableAlternatives: [
        'Maxim killed Rebecca and scuttled the boat after she provoked him to hide her terminal illness, and Danvers burned down the manor in revenge',
        'Rebecca tricked Maxim into shooting her because she was dying of cancer, and Mrs. Danvers torched Manderley when the boat was raised',
      ],
      commonMisconceptions: [
        'Rebecca drowned accidentally when her boat capsized in the storm',
        'Mrs. Danvers murdered Rebecca out of jealousy',
        'Maxim’s second wife started the fire in Manderley',
      ],
      unsupportedAssumptions: [
        'Assuming Rebecca was actually pregnant',
        'Assuming Maxim was arrested before the fire',
      ],
    },
    officialSolution:
      'Rebecca de Winter orchestrated her own murder. Learning from a London specialist that morning that she had terminal, inoperable cancer, Rebecca refused to endure a slow, agonizing decline. That evening in the boathouse, she maliciously provoked Maxim, claiming she was pregnant with her lover’s heir who would inherit Manderley. Enraged by her taunts, Maxim shot her in the heart with his sporting pistol. To protect his family name, Maxim placed Rebecca’s body in the cabin of her sailboat, drilled three auger holes through the keel, sailed to the deep trench, knocked out the bungs, and escaped on a dinghy. A year later, when the sunken wreckage was raised and Rebecca’s gunshot wound was exposed, the devoted housekeeper Mrs. Danvers soaked the West Wing in kerosene, set Manderley ablaze, and vanished into the night.',
    officialExplanation:
      'The physical evidence exposes the dual secrets of Manderley. The drilled holes in the hull and Maxim’s tidal chart prove the sinking was premeditated to conceal the gunshot from Maxim’s pistol. The London medical dossier provides the missing motive: Rebecca manipulated Maxim into executing her to evade cancer. The accelerant trails and Danvers’s note prove the fire was an act of fanatical arson upon the discovery of Rebecca’s body.',
    scheduledDate: '2026-11-26',
    revealDate: '2026-11-26T19:00:00.000Z',
    status: 'scheduled',
  },
};

export const getPublicCaseData = (caseData: CaseData, isRevealedOverride?: boolean): PublicCaseData => {
  const isRevealed =
    isRevealedOverride !== undefined
      ? isRevealedOverride
      : new Date().getTime() >= new Date(caseData.revealDate).getTime();

  return {
    id: caseData.id,
    caseNumber: caseData.caseNumber,
    title: caseData.title,
    difficulty: caseData.difficulty,
    location: caseData.location,
    incidentTime: caseData.incidentTime,
    incidentDate: caseData.incidentDate,
    introduction: caseData.introduction,
    objective: caseData.objective,
    maxInspections: caseData.maxInspections,
    objects: caseData.objects,
    isRevealed,
    revealDate: caseData.revealDate,
    ...(isRevealed
      ? {
          officialSolution: caseData.officialSolution,
          officialExplanation: caseData.officialExplanation,
        }
      : {}),
  };
};

export const getTodayPakistanDate = (date: Date = new Date()): string => {
  // Pakistan Standard Time is UTC+5 (Asia/Karachi)
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value])
  );
  return `${values.year}-${values.month}-${values.day}`;
};

export const DEFAULT_CASE: CaseData = CASE_LIBRARY['case-001']!;

export type ProductionCaseLibraryValidation = {
  valid: boolean;
  missingCaseIds: string[];
  unexpectedCaseIds: string[];
  invalidCaseIds: string[];
};

export const validateProductionCaseLibrary = (): ProductionCaseLibraryValidation => {
  const libraryCaseIds = Object.keys(CASE_LIBRARY);
  const requiredCaseIds = new Set<string>(REQUIRED_PRODUCTION_CASE_IDS);
  const missingCaseIds = REQUIRED_PRODUCTION_CASE_IDS.filter(
    (caseId) => !Object.prototype.hasOwnProperty.call(CASE_LIBRARY, caseId)
  );
  const unexpectedCaseIds = libraryCaseIds.filter((caseId) => !requiredCaseIds.has(caseId));
  const invalidCaseIds = REQUIRED_PRODUCTION_CASE_IDS.filter((caseId) => {
    const caseData = CASE_LIBRARY[caseId];
    return (
      !caseData ||
      caseData.id !== caseId ||
      !['approved', 'scheduled', 'published'].includes(caseData.status)
    );
  });

  return {
    valid:
      missingCaseIds.length === 0 &&
      unexpectedCaseIds.length === 0 &&
      invalidCaseIds.length === 0,
    missingCaseIds,
    unexpectedCaseIds,
    invalidCaseIds,
  };
};

export const ORDERED_CASE_IDS: string[] = Object.keys(CASE_LIBRARY).sort((a, b) => {
  const caseA = CASE_LIBRARY[a];
  const caseB = CASE_LIBRARY[b];
  const dateCmp = (caseA?.scheduledDate ?? '').localeCompare(caseB?.scheduledDate ?? '');
  if (dateCmp !== 0) return dateCmp;
  return a.localeCompare(b);
});

export const getCaseById = (caseId: string): CaseData | undefined => CASE_LIBRARY[caseId];

const toUtcDay = (dateStr: string): number | undefined => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return undefined;
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcTime = Date.UTC(year!, month! - 1, day!);
  const parsed = new Date(utcTime);
  // Date.UTC normalizes invalid calendar values, so reject them explicitly.
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month! - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return undefined;
  }
  return Math.floor(utcTime / (24 * 60 * 60 * 1000));
};

export const getScheduledCaseIdForDate = (dateStr: string): string | undefined => {
  for (const caseId of ORDERED_CASE_IDS) {
    const c = CASE_LIBRARY[caseId];
    if (
      c &&
      c.scheduledDate === dateStr &&
      (c.status === 'published' || c.status === 'scheduled')
    ) {
      return caseId;
    }
  }

  // The initial calendar dates establish the launch order. Once that finite
  // list is exhausted, keep publishing the validated library in the same
  // deterministic order rather than leaving every later daily run without a
  // case. Existing posts remain safe because publishing is keyed by date and
  // each post retains its permanent case mapping.
  const eligibleCaseIds = ORDERED_CASE_IDS.filter((caseId) => {
    const c = CASE_LIBRARY[caseId];
    return c?.status === 'published' || c?.status === 'scheduled';
  });
  const lastCaseId = eligibleCaseIds[eligibleCaseIds.length - 1];
  const lastCase = lastCaseId ? CASE_LIBRARY[lastCaseId] : undefined;
  const requestedDay = toUtcDay(dateStr);
  const lastScheduledDay = lastCase ? toUtcDay(lastCase.scheduledDate) : undefined;

  if (
    eligibleCaseIds.length === 0 ||
    !lastScheduledDay ||
    requestedDay === undefined ||
    requestedDay <= lastScheduledDay
  ) {
    return undefined;
  }

  const daysAfterInitialSchedule = requestedDay - lastScheduledDay - 1;
  return eligibleCaseIds[daysAfterInitialSchedule % eligibleCaseIds.length];
};

export const getCaseForDate = (dateStr: string): CaseData | undefined => {
  const scheduledId = getScheduledCaseIdForDate(dateStr);
  if (scheduledId) {
    return CASE_LIBRARY[scheduledId];
  }
  return undefined;
};

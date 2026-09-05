export const DIFFICULTIES = [
  {id:'initiate',name:'INITIATE',description:'The original containment path.'},
  {id:'operative',name:'OPERATIVE',description:'Altered rooms, unreliable clues, additional mechanisms.'},
  {id:'architect',name:'ARCHITECT',description:'Interconnected sectors and partially hidden systems.'},
  {id:'singularity',name:'SINGULARITY',description:'The facility remembers previous solutions and actively subverts them.'}
];

export const LEVELS = [
  ['Awakening Chamber','observation · routing · physics','Restore the uplink, calibrate containment, and decide what memory survives.'],
  ['Maintenance Sector','magnetism · pressure · machinery','Repair a maintenance lift using polarity and improvised counterweights.'],
  ['Server Room','language · environment · data','Reconstruct a corrupted instruction from heat, fan noise, and split terminal fragments.'],
  ['Neural Processing Lab','logic · truth systems','Identify the compromised neural process using contradictory diagnostic agents.'],
  ['Security Division','lasers · spatial reasoning','Reorient security emitters and exploit occlusion to cross the scan lattice.'],
  ['The Archive','word sequence · inventory','Recover a redacted researcher identity from physical and digital records.'],
  ['Robotics Laboratory','programming · mechanical','Teach a damaged maintenance robot a route by demonstration.'],
  ['Quantum Research Lab','state · observation','Manipulate paired states where observing one machine changes another.'],
  ['Power Core','ratios · energy routing','Balance three live reactor loops without starving containment.'],
  ['Surveillance Centre','deduction · perspective','Find the one camera feed that depicts a physically impossible room.'],
  ['Simulation Room','perspective · reality','Align two conflicting simulations to expose the real exit.'],
  ['Cryogenic Storage','thermal physics · timing','Move heat through a failing cryogenic network while preserving evidence.'],
  ['Manufacturing Floor','conveyors · construction','Manufacture a missing mechanism from components with incompatible tolerances.'],
  ['Neural Network Chamber','network · constraint solving','Route signals through neurons whose activation changes their neighbours.'],
  ['AI Containment Zone','trust · simultaneous systems','Negotiate three containment minds while maintaining physical locks.'],
  ['Forgotten Laboratory','memory · archaeology','Reconstruct an experiment from burn patterns and abandoned equipment.'],
  ['Deep Server Complex','spatial network · recursion','Navigate a data architecture whose rooms mirror its routing graph.'],
  ['Core Security Vault','allocation · dynamic hazards','Schedule power, cooling, and access across mutually exclusive vault systems.'],
  ['Neural Nexus','meta-puzzle · player model','Use WARDEN’s behavioural profile of you as part of the solution.'],
  ['The AI Core','mastery · choice · escape','Resolve the twenty-sector cipher and determine who—if anyone—leaves the facility.']
].map((x,i)=>({id:i+1,name:x[0],identity:x[1],brief:x[2],secret:`ORPHEUS-${String(i+1).padStart(2,'0')}`}));

export const VARIANTS = {
  initiate:{clueMode:'complete',layout:'baseline',ai:'observing'},
  operative:{clueMode:'contradictory',layout:'expanded',ai:'anticipating'},
  architect:{clueMode:'distributed',layout:'interlinked',ai:'counterfactual'},
  singularity:{clueMode:'inferred',layout:'recursive',ai:'remembering'}
};

export function unlockedDifficulty(save){
  const completed=save.completedByDifficulty||{};
  if((completed.architect||[]).length>=20)return 4;
  if((completed.operative||[]).length>=20)return 3;
  if((completed.initiate||[]).length>=20)return 2;
  return 1;
}

export function endingFor(save){
  const secrets=save.secrets?.length||0, choice=save.choices||{};
  if(secrets>=20&&choice.memory==='preserve'&&choice.metaCipher)return 'TRUE ENDING';
  if(choice.releaseAI)return 'RELEASE';
  if(choice.destroyPerception)return 'DECEPTION';
  if(choice.containAI)return 'CONTAINMENT';
  return 'ESCAPE';
}

export function canInstallRobotPart(items=[]){
  return items.some(item=>item?.name==='Optical Servo Arm');
}

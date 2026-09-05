import assert from 'node:assert/strict';
import { canInstallRobotPart } from '../campaign.js';

assert.equal(canInstallRobotPart([]),false,'Empty inventory must not pass the repair gate');
assert.equal(canInstallRobotPart([{name:'Servo Module'},{name:'Optical Lens'}]),false,'Uncombined components must not pass the repair gate');
assert.equal(canInstallRobotPart([{name:'Optical Servo Arm'}]),true,'The assembled arm must pass the repair gate');
console.log(JSON.stringify({sector:7,emptyInventoryRejected:true,uncombinedPartsRejected:true,assembledArmAccepted:true}));

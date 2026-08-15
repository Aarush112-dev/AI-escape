import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { LevelManager } from './LevelManager.js';

// ══════════════════════════════════════════════
//  SAVE / LOAD
// ══════════════════════════════════════════════
const SAVE_KEY = 'neural_escape_v2';

function defaultSave() {
    return {
        currentLevel: 1,
        completedLevels: [],
        inventory: [],
        // Level 1
        l1_powerRestored: false, l1_terminalUnlocked: false, l1_levelComplete: false,
        // Level 2
        l2_breakersSet: [false, false, false], l2_ventOpen: false, l2_levelComplete: false,
        // Level 3
        l3_masterUnlocked: false, l3_levelComplete: false,
        // Level 4
        l4_correctOrb: -1, l4_levelComplete: false,
        // Level 5
        l5_northOpen: false, l5_eastOpen: false, l5_southOpen: false, l5_westOpen: false,
        l5_cabinetOpen: false, l5_levelComplete: false,
        // Level 6
        l6_gearsAligned: false, l6_levelComplete: false,
        // Level 7
        l7_r1_powered: false, l7_r2_powered: false, l7_r3_powered: false,
        l7_boxOpen: false, l7_dataRouted: false, l7_levelComplete: false,
        // Level 8
        l8_reactorStable: false, l8_levelComplete: false,
        // AI tracker
        totalHints: 0, totalFailedAttempts: 0, secretsFound: 0,
    };
}


let gameData = defaultSave();

function loadGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) Object.assign(gameData, JSON.parse(raw));
    } catch(e) { console.warn('Save load failed', e); }
}
function saveGame() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(gameData));
}
function newGame() {
    gameData = defaultSave();
    localStorage.removeItem(SAVE_KEY);
}

function resetLevelState(levelNum) {
    const defaultData = defaultSave();
    const prefix = `l${levelNum}_`;
    for (const key in defaultData) {
        if (key.startsWith(prefix)) {
            gameData[key] = defaultData[key];
        }
    }
}

// ══════════════════════════════════════════════
//  ENGINE GLOBALS
// ══════════════════════════════════════════════
let camera, scene, renderer, composer;
let controls;
let world;
let lastTime = performance.now();
let audioCtx = null;

const raycaster = new THREE.Raycaster();
raycaster.far = 4;

// Shared arrays — LevelManager clears & repopulates these on level load
const interactableObjects = [];   // { mesh, label, onInteract, inspectData? }
const physicsObjects = [];        // { mesh, body }

// Player
let playerBody;
const direction = new THREE.Vector3();
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, canJump = false;

// Interaction state
let currentInteractable = null;
let isEnteringCode = false;
let isInspecting = false;
let currentInputCode = '';
let currentCodeLength = 4;
let currentCodeAnswer = '';
let onCodeSuccess = null;

// Level Manager
const levelManager = new LevelManager();

// ══════════════════════════════════════════════
//  UI ELEMENTS
// ══════════════════════════════════════════════
const mainMenu         = document.getElementById('main-menu');
const btnStart         = document.getElementById('btn-start');
const btnLevelSelect   = document.getElementById('btn-level-select');
const levelSelectScreen= document.getElementById('level-select-screen');
const levelGrid        = document.getElementById('level-grid');
const btnLevelSelectBack = document.getElementById('btn-level-select-back');
const crosshair        = document.getElementById('crosshair');
const interactionPrompt= document.getElementById('interaction-prompt');
const subtitleBox      = document.getElementById('subtitle-box');
const inputOverlay     = document.getElementById('input-overlay');
const terminalTitle    = document.getElementById('terminal-title');
const codeDisplay      = document.getElementById('code-display');
const overlayInstruction = document.getElementById('overlay-instruction');
const inventoryBar     = document.getElementById('inventory-bar');
const completionScreen = document.getElementById('completion-screen');
const btnNextLevel     = document.getElementById('btn-next-level');
const inspectionOverlay= document.getElementById('inspection-overlay');
const inspectionTitle  = document.getElementById('inspection-title');
const inspectionText   = document.getElementById('inspection-text');
const levelNumberEl    = document.getElementById('level-number');
const levelNameEl      = document.getElementById('level-name');
const objectiveTextEl  = document.getElementById('objective-text');

// ══════════════════════════════════════════════
//  AUDIO (Synthesized Web Audio)
// ══════════════════════════════════════════════
function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}
function playBeep(freq = 440, type = 'sine', duration = 0.15, vol = 0.08) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}
function playSuccess() {
    [600, 800, 1000].forEach((f, i) => setTimeout(() => playBeep(f, 'sine', 0.2, 0.1), i * 80));
}
function playError() {
    playBeep(160, 'sawtooth', 0.3, 0.12);
}
function playHeavyDoor() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 1.5);
    gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 1.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.5);
}

// ══════════════════════════════════════════════
//  UI HELPERS
// ══════════════════════════════════════════════
let subtitleTimeout = null;
function showSubtitle(text, duration = 5000) {
    subtitleBox.innerText = text;
    subtitleBox.classList.add('visible');
    if (subtitleTimeout) clearTimeout(subtitleTimeout);
    subtitleTimeout = setTimeout(() => subtitleBox.classList.remove('visible'), duration);
}

function updateInventoryUI() {
    inventoryBar.innerHTML = '';
    const iconMap = { 'access_card': '💳', 'battery': '🔋', 'data_drive': '💾', 'wrench': '🔧', 'keycard_l2': '🗝️' };
    if (gameData.inventory.length === 0) {
        const slot = document.createElement('div');
        slot.className = 'inventory-slot';
        inventoryBar.appendChild(slot);
        return;
    }
    for (const item of gameData.inventory) {
        const slot = document.createElement('div');
        slot.className = 'inventory-slot has-item';
        slot.title = item;
        slot.innerHTML = `<span class="item-icon">${iconMap[item] || '📦'}</span>`;
        inventoryBar.appendChild(slot);
    }
}

function hasItem(id) { return gameData.inventory.includes(id); }
function addItem(id) {
    if (!hasItem(id)) {
        gameData.inventory.push(id);
        saveGame();
        updateInventoryUI();
    }
}
function removeItem(id) {
    const idx = gameData.inventory.indexOf(id);
    if (idx > -1) {
        gameData.inventory.splice(idx, 1);
        saveGame();
        updateInventoryUI();
    }
}

function setLevelHUD(num, name, objective) {
    levelNumberEl.innerText = num;
    levelNameEl.innerText = name;
    objectiveTextEl.innerText = objective;
}

// ══════════════════════════════════════════════
//  TERMINAL / CODE INPUT
// ══════════════════════════════════════════════
function openTerminal(title, codeLen, answer, onSuccess) {
    isEnteringCode = true;
    currentInputCode = '';
    currentCodeLength = codeLen;
    currentCodeAnswer = answer;
    onCodeSuccess = onSuccess;
    terminalTitle.innerText = title || 'ENTER ACCESS CODE';
    terminalTitle.style.color = 'var(--color-neon-purple)';
    overlayInstruction.innerText = 'Click anywhere to cancel';
    updateCodeDisplay();
    controls.unlock();
    inputOverlay.style.display = 'flex';
    requestAnimationFrame(() => inputOverlay.classList.add('active'));
}

function closeTerminal(relock = true) {
    isEnteringCode = false;
    inputOverlay.classList.remove('active');
    setTimeout(() => { inputOverlay.style.display = 'none'; }, 350);
    if (relock) controls.lock();
}

function updateCodeDisplay() {
    codeDisplay.innerText = currentInputCode.padEnd(currentCodeLength, '_');
}

function checkCode() {
    if (currentInputCode === currentCodeAnswer) {
        playSuccess();
        terminalTitle.innerText = 'ACCESS GRANTED';
        terminalTitle.style.color = '#0f0';
        overlayInstruction.innerText = 'Click anywhere to resume';
        if (onCodeSuccess) onCodeSuccess();
    } else {
        gameData.totalFailedAttempts++;
        playError();
        terminalTitle.innerText = 'ACCESS DENIED';
        terminalTitle.style.color = '#f00';
        setTimeout(() => {
            if (!isEnteringCode) return;
            currentInputCode = '';
            updateCodeDisplay();
            terminalTitle.innerText = currentCodeLength === 4 ? 'ENTER ACCESS CODE' : 'ENTER SEQUENCE';
            terminalTitle.style.color = 'var(--color-neon-purple)';
        }, 900);
    }
}

// ══════════════════════════════════════════════
//  INSPECTION SYSTEM
// ══════════════════════════════════════════════
function openInspection(title, text) {
    isInspecting = true;
    inspectionTitle.innerText = title;
    inspectionText.innerText = text;
    controls.unlock();
    inspectionOverlay.style.display = 'flex';
    requestAnimationFrame(() => inspectionOverlay.classList.add('active'));
}

function closeInspection(relock = true) {
    isInspecting = false;
    inspectionOverlay.classList.remove('active');
    setTimeout(() => { inspectionOverlay.style.display = 'none'; }, 350);
    if (relock) controls.lock();
}

// ══════════════════════════════════════════════
//  LEVEL LOADING
// ══════════════════════════════════════════════
function loadLevel(levelIndex) {
    // Clear any open UI
    closeTerminal(false);
    closeInspection(false);
    completionScreen.classList.remove('active');
    completionScreen.style.display = 'none';
    crosshair.style.display = 'block';

    const engine = {
        scene, world, camera,
        interactableObjects, physicsObjects,
        gameData, saveGame,
        defaultMaterial, playerBody,
        controls, completionScreen, crosshair,
        playBeep, playSuccess, playError, playHeavyDoor,
        showSubtitle,
        addItem, removeItem, hasItem,
        updateInventoryUI,
        openTerminal, closeTerminal,
        openInspection, closeInspection,
        spawnKeycard,
        triggerLevelComplete,
        setLevelHUD,
    };

    levelManager.loadLevel(engine, levelIndex);

    // Relock mouse if needed (was unlocked for menus)
    setTimeout(() => { if (!controls.isLocked) controls.lock(); }, 200);
}

function triggerLevelComplete(levelNum, levelDisplayName, stats) {
    gameData.completedLevels = [...new Set([...(gameData.completedLevels || []), levelNum])];
    saveGame();

    setTimeout(() => {
        controls.unlock();
        document.getElementById('completion-level-name').innerText = levelDisplayName;
        document.getElementById('completion-stats').innerText = stats;
        completionScreen.style.display = 'flex';
        requestAnimationFrame(() => completionScreen.classList.add('active'));
        crosshair.style.display = 'none';
    }, 2200);
}

// ══════════════════════════════════════════════
//  KEYCARD SPAWN (shared helper)
// ══════════════════════════════════════════════
let keycardMesh = null;
function spawnKeycard(x, y, z, itemId = 'access_card') {
    if (keycardMesh) return;
    const geo = new THREE.BoxGeometry(0.3, 0.05, 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xb829ea, emissive: 0xb829ea, emissiveIntensity: 0.6 });
    keycardMesh = new THREE.Mesh(geo, mat);
    keycardMesh.position.set(x, y, z);
    scene.add(keycardMesh);

    interactableObjects.push({
        mesh: keycardMesh,
        label: '[E] PICK UP',
        onInteract: () => {
            scene.remove(keycardMesh);
            const idx = interactableObjects.findIndex(o => o.mesh === keycardMesh);
            if (idx > -1) interactableObjects.splice(idx, 1);
            keycardMesh = null;
            addItem(itemId);
            playSuccess();
            showSubtitle(`Picked up [${itemId.toUpperCase().replace('_',' ')}].`);
        }
    });

    // Animate: hover bob
    const startY = y;
    function bob() {
        if (!keycardMesh) return;
        keycardMesh.position.y = startY + Math.sin(performance.now() * 0.002) * 0.07;
        keycardMesh.rotation.y += 0.01;
        requestAnimationFrame(bob);
    }
    bob();
}

// ══════════════════════════════════════════════
//  PHYSICS MATERIAL (global)
// ══════════════════════════════════════════════
let defaultMaterial;

// ══════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════
function updateMainMenuUI() {
    if (gameData.currentLevel > 1 || (gameData.completedLevels && gameData.completedLevels.length > 0)) {
        btnStart.innerText = 'CONTINUE';
        btnLevelSelect.style.display = 'inline-block';
    } else {
        btnStart.innerText = 'INITIALISE';
        btnLevelSelect.style.display = 'none';
    }
}

function init() {
    loadGame();
    updateInventoryUI();
    updateMainMenuUI();

    // Level Select grid population moved to click handler



    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07071a);  // Deep indigo, not black
    scene.fog = new THREE.FogExp2(0x07071a, 0.03); // Less dense fog — more visible

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 500);

    // Physics world
    world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    defaultMaterial = new CANNON.Material('default');
    const contact = new CANNON.ContactMaterial(defaultMaterial, defaultMaterial, { friction: 0.1, restitution: 0 });
    world.addContactMaterial(contact);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ReinhardToneMapping;
    renderer.toneMappingExposure = 1.8; // Brighter exposure = more vivid neons
    document.body.appendChild(renderer.domElement);

    // Post-processing
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85
    );
    bloomPass.threshold = 0;
    bloomPass.strength = 2.2;  // Much stronger bloom
    bloomPass.radius    = 0.7; // Wider glow spread
    composer = new EffectComposer(renderer);
    composer.addPass(renderPass);
    composer.addPass(bloomPass);

    // Pointer lock controls
    controls = new PointerLockControls(camera, document.body);
    scene.add(controls.getObject());

    controls.addEventListener('lock', () => {
        mainMenu.classList.remove('active');
        if (!isEnteringCode && !isInspecting) crosshair.style.display = 'block';
    });
    controls.addEventListener('unlock', () => {
        if (!isEnteringCode && !isInspecting && completionScreen.style.display === 'none') {
            updateMainMenuUI();
            mainMenu.classList.add('active');
            crosshair.style.display = 'none';
        }
    });

    // Player body
    const sphere = new CANNON.Sphere(0.5);
    playerBody = new CANNON.Body({ mass: 5, material: defaultMaterial });
    playerBody.addShape(sphere);
    playerBody.position.set(0, 5, 0);
    playerBody.linearDamping = 0.95;
    playerBody.fixedRotation = true;
    playerBody.updateMassProperties();
    playerBody.addEventListener('collide', (e) => {
        if (e.contact.ni.y > 0.5) canJump = true;
    });
    world.addBody(playerBody);

    // ── Key input ──
    document.addEventListener('keydown', (e) => {
        // Terminal input
        if (isEnteringCode) {
            if (e.key >= '0' && e.key <= '9') {
                playBeep(700, 'sine', 0.08);
                if (currentInputCode.length < currentCodeLength) currentInputCode += e.key;
                updateCodeDisplay();
                if (currentInputCode.length === currentCodeLength) checkCode();
            } else if (e.key === 'Backspace') {
                currentInputCode = currentInputCode.slice(0, -1);
                updateCodeDisplay();
            }
            return;
        }
        // Inspection close
        if (isInspecting) {
            if (e.code === 'KeyE') closeInspection(true);
            return;
        }
        // Movement
        switch (e.code) {
            case 'KeyW': case 'ArrowUp':    moveForward  = true; break;
            case 'KeyS': case 'ArrowDown':  moveBackward = true; break;
            case 'KeyA': case 'ArrowLeft':  moveLeft     = true; break;
            case 'KeyD': case 'ArrowRight': moveRight    = true; break;
            case 'Space':
                if (canJump) { playerBody.velocity.y = 5.5; canJump = false; }
                break;
            case 'KeyE':
                if (currentInteractable && controls.isLocked) {
                    currentInteractable.onInteract();
                }
                break;
        }
    });
    document.addEventListener('keyup', (e) => {
        if (isEnteringCode || isInspecting) return;
        switch (e.code) {
            case 'KeyW': case 'ArrowUp':    moveForward  = false; break;
            case 'KeyS': case 'ArrowDown':  moveBackward = false; break;
            case 'KeyA': case 'ArrowLeft':  moveLeft     = false; break;
            case 'KeyD': case 'ArrowRight': moveRight    = false; break;
        }
    });

    // Terminal overlay click-to-close
    inputOverlay.addEventListener('click', () => { if (isEnteringCode) closeTerminal(true); });

    // Inspection overlay click-to-close
    inspectionOverlay.addEventListener('click', () => { if (isInspecting) closeInspection(true); });

    // Next level button
    btnNextLevel.addEventListener('click', () => {
        completionScreen.classList.remove('active');
        completionScreen.style.display = 'none';
        const next = gameData.currentLevel + 1;
        gameData.currentLevel = next;
        keycardMesh = null;
        saveGame();
        loadLevel(next);
        controls.lock();
    });

    // Start / resume button
    btnStart.addEventListener('click', () => {
        ensureAudio();
        controls.lock();
        loadLevel(gameData.currentLevel || 1);
    });

    // Level select buttons
    btnLevelSelect.addEventListener('click', () => {
        // Populate Level Select Grid
        levelGrid.innerHTML = '';
        const maxUnlocked = gameData.currentLevel || 1;
        for (let i = 1; i <= 8; i++) {
            const btn = document.createElement('button');
            btn.className = 'btn-level';
            
            const isUnlocked = i === 1 || 
                               (gameData.completedLevels && gameData.completedLevels.includes(i - 1)) || 
                               i <= maxUnlocked;

            if (isUnlocked) {
                btn.innerText = `LEVEL ${i}`;
                btn.addEventListener('click', () => {
                    resetLevelState(i);
                    gameData.currentLevel = i;
                    saveGame();
                    levelSelectScreen.style.display = 'none';
                    mainMenu.classList.remove('active');
                    ensureAudio();
                    controls.lock();
                    loadLevel(i);
                });
            } else {
                btn.classList.add('locked');
                btn.innerHTML = `LEVEL ${i} <span style="font-size: 0.8rem; display:block;">LOCKED</span>`;
            }
            levelGrid.appendChild(btn);
        }

        mainMenu.classList.remove('active');
        levelSelectScreen.style.display = 'flex';
    });

    btnLevelSelectBack.addEventListener('click', () => {
        levelSelectScreen.style.display = 'none';
        mainMenu.classList.add('active');
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        composer.setSize(window.innerWidth, window.innerHeight);
    });
}

// ══════════════════════════════════════════════
//  GAME LOOP
// ══════════════════════════════════════════════
function animate() {
    requestAnimationFrame(animate);

    const now = performance.now();
    const delta = Math.min((now - lastTime) / 1000, 0.05); // clamp delta
    lastTime = now;

    world.step(1 / 60, delta, 3);

    // Sync physics objects to Three.js meshes
    for (const obj of physicsObjects) {
        obj.mesh.position.copy(obj.body.position);
        obj.mesh.quaternion.copy(obj.body.quaternion);
    }

    // Run level-specific per-frame updates
    if (levelManager.activeUpdateLoop) {
        levelManager.activeUpdateLoop(delta, now);
    }

    // Player movement
    if (controls.isLocked && !isEnteringCode && !isInspecting) {
        direction.set(
            Number(moveRight) - Number(moveLeft),
            0,
            Number(moveForward) - Number(moveBackward)
        );
        if (direction.lengthSq() > 0) direction.normalize();

        const camDir = controls.getDirection(new THREE.Vector3()).clone().setY(0).normalize();
        const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();

        const speed = 5.5;
        if (direction.z !== 0 || direction.x !== 0) {
            const vel = camDir.multiplyScalar(direction.z * speed).add(camRight.multiplyScalar(direction.x * speed));
            playerBody.velocity.x = vel.x;
            playerBody.velocity.z = vel.z;
        } else {
            playerBody.velocity.x = 0;
            playerBody.velocity.z = 0;
        }

        // Sync camera to physics body
        controls.getObject().position.set(
            playerBody.position.x,
            playerBody.position.y + 0.5,
            playerBody.position.z
        );

        // Interaction raycasting
        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const meshes = interactableObjects.map(o => o.mesh).filter(Boolean);
        const hits = raycaster.intersectObjects(meshes, true);

        if (hits.length > 0) {
            const hitMesh = hits[0].object;
            const found = interactableObjects.find(o =>
                o.mesh === hitMesh || o.mesh.children?.includes(hitMesh)
            );
            if (found) {
                currentInteractable = found;
                interactionPrompt.innerText = found.label || '[E] INTERACT';
                interactionPrompt.classList.add('visible');
            } else {
                currentInteractable = null;
                interactionPrompt.classList.remove('visible');
            }
        } else {
            currentInteractable = null;
            interactionPrompt.classList.remove('visible');
        }
    }

    composer.render();
}

// ══════════════════════════════════════════════
//  START
// ══════════════════════════════════════════════
init();
animate();

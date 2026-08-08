import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import * as CANNON from 'cannon-es';

// --- Save/Load Data ---
let gameData = {
    powerRestored: false,
    terminalUnlocked: false,
    hasAccessCard: false,
    levelComplete: false
};

function loadGame() {
    const saved = localStorage.getItem('neural_escape_save');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            Object.assign(gameData, data);
        } catch(e) {}
    }
}
function saveGame() {
    localStorage.setItem('neural_escape_save', JSON.stringify(gameData));
}

// --- Global Variables ---
let camera, scene, renderer, composer;
let controls;
let world;
let lastTime = performance.now();

// Interaction System
const raycaster = new THREE.Raycaster();
const interactableObjects = [];
let currentInteractable = null;

// Physics Objects
const physicsObjects = []; 

// Player
let playerBody;
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, canJump = false;

// UI Elements
const mainMenu = document.getElementById('main-menu');
const btnStart = document.getElementById('btn-start');
const crosshair = document.getElementById('crosshair');
const interactionPrompt = document.getElementById('interaction-prompt');
const subtitleBox = document.getElementById('subtitle-box');
const inputOverlay = document.getElementById('input-overlay');
const codeDisplay = document.getElementById('code-display');
const inventoryBar = document.getElementById('inventory-bar');
const completionScreen = document.getElementById('completion-screen');

// Puzzle Elements
let mainDoor, mainDoorBody;
let terminalScreenMat;
let safeObject = null;
let keycardObject = null;
let currentInputCode = "";
let isEnteringCode = false;

// Audio System (Synthesized)
let audioCtx;
function playBeep(freq, type, duration) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}
function playHeavySound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(50, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 1);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 1);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1);
}

// --- Initialization ---
init();
animate();

function init() {
    loadGame();
    updateInventoryUI();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);
    scene.fog = new THREE.FogExp2(0x050505, 0.05);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

    world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    const defaultMaterial = new CANNON.Material('default');
    const defaultContactMaterial = new CANNON.ContactMaterial(defaultMaterial, defaultMaterial, { friction: 0.1, restitution: 0.0 });
    world.addContactMaterial(defaultContactMaterial);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.toneMapping = THREE.ReinhardToneMapping;
    document.body.appendChild(renderer.domElement);

    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
    bloomPass.threshold = 0; bloomPass.strength = 1.2; bloomPass.radius = 0.5;
    composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);

    controls = new PointerLockControls(camera, document.body);

    btnStart.addEventListener('click', () => {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        controls.lock();
    });

    controls.addEventListener('lock', () => {
        mainMenu.classList.remove('active');
        if (!isEnteringCode && !gameData.levelComplete) crosshair.style.display = 'block';
    });

    controls.addEventListener('unlock', () => {
        if (!isEnteringCode && !gameData.levelComplete) {
            mainMenu.classList.add('active');
            crosshair.style.display = 'none';
        }
    });

    scene.add(controls.getObject());

    const onKeyDown = (event) => {
        if (isEnteringCode) return; // Prevent movement while typing
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': moveForward = true; break;
            case 'ArrowLeft': case 'KeyA': moveLeft = true; break;
            case 'ArrowDown': case 'KeyS': moveBackward = true; break;
            case 'ArrowRight': case 'KeyD': moveRight = true; break;
            case 'Space':
                if (canJump) { playerBody.velocity.y = 5; canJump = false; }
                break;
        }
        
        if ((event.code === 'KeyE' || event.key.toLowerCase() === 'e') && currentInteractable && controls.isLocked) {
            currentInteractable.onInteract();
        }
    };
    const onKeyUp = (event) => {
        if (isEnteringCode) return;
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': moveForward = false; break;
            case 'ArrowLeft': case 'KeyA': moveLeft = false; break;
            case 'ArrowDown': case 'KeyS': moveBackward = false; break;
            case 'ArrowRight': case 'KeyD': moveRight = false; break;
        }
    };

    // Terminal Code Input Logic
    document.addEventListener('keydown', (e) => {
        if (isEnteringCode) {
            if (e.key === 'Escape') {
                closeTerminal(false);
            } else if (e.key >= '0' && e.key <= '9' && !gameData.terminalUnlocked) {
                playBeep(800, 'sine', 0.1);
                if (currentInputCode.length < 4) currentInputCode += e.key;
                updateCodeDisplay();
                if (currentInputCode.length === 4) {
                    checkCode();
                }
            } else if (e.key === 'Backspace' && !gameData.terminalUnlocked) {
                currentInputCode = currentInputCode.slice(0, -1);
                updateCodeDisplay();
            }
        }
    });

    inputOverlay.addEventListener('click', () => {
        if (isEnteringCode) {
            closeTerminal(true);
        }
    });

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Player Physics Body
    const mass = 5;
    const radius = 0.5;
    const playerShape = new CANNON.Sphere(radius);
    playerBody = new CANNON.Body({ mass: mass, material: defaultMaterial });
    playerBody.addShape(playerShape);
    playerBody.position.set(0, 5, 0);
    playerBody.linearDamping = 0.9;
    playerBody.fixedRotation = true;
    playerBody.updateMassProperties();
    
    playerBody.addEventListener("collide", (e) => {
        if(e.contact.ni.y > 0.5) canJump = true;
    });
    world.addBody(playerBody);

    // Build Environment
    createEnvironment(defaultMaterial);
    
    // Puzzles
    createPhysicsBox(0, 2, -5, 1, defaultMaterial);
    createTerminal(5, 1, 0);
    createSafe(5, 0.5, 2);
    createDoorPanel(9.5, 3, -1.5);
    createHiddenCodeWall(); // Observation puzzle

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.1);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xb829ea, 2, 20); // Neon purple
    pointLight.position.set(0, 4, 0);
    scene.add(pointLight);
    const pointLight2 = new THREE.PointLight(0x00f3ff, 1.5, 15); // Neon blue
    pointLight2.position.set(5, 2, -5);
    scene.add(pointLight2);

    window.addEventListener('resize', onWindowResize);
}

// --- Environment & Puzzle Setup ---

function createEnvironment(physicsMaterial) {
    const floorGeometry = new THREE.PlaneGeometry(20, 20);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.8 });
    const floorMesh = new THREE.Mesh(floorGeometry, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);

    const floorShape = new CANNON.Plane();
    const floorBody = new CANNON.Body({ mass: 0, material: physicsMaterial });
    floorBody.addShape(floorShape);
    floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    world.addBody(floorBody);

    const gridHelper = new THREE.GridHelper(20, 20, 0xb829ea, 0x222222);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);
    
    createWall(0, 5, -10, 20, 10, 1, physicsMaterial); // North
    createWall(0, 5, 10, 20, 10, 1, physicsMaterial);  // South
    createWall(-10, 5, 0, 1, 10, 20, physicsMaterial); // West
    
    // East Wall with Doorway
    createWall(10, 5, -5, 1, 10, 10, physicsMaterial);
    createWall(10, 5, 5, 1, 10, 10, physicsMaterial);
    createWall(10, 8.5, 0, 1, 3, 10, physicsMaterial);

    // The Door
    const doorGeo = new THREE.BoxGeometry(0.5, 7, 4);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 });
    mainDoor = new THREE.Mesh(doorGeo, doorMat);
    mainDoor.position.set(10, 3.5, 0);
    scene.add(mainDoor);

    const doorShape = new CANNON.Box(new CANNON.Vec3(0.25, 3.5, 2));
    mainDoorBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
    mainDoorBody.addShape(doorShape);
    mainDoorBody.position.copy(mainDoor.position);
    world.addBody(mainDoorBody);

    if (gameData.levelComplete) {
        mainDoor.position.y = -3.5;
        mainDoorBody.position.copy(mainDoor.position);
    }

    // Pressure Plate (Puzzle 1: Restore Power)
    const plateGeo = new THREE.BoxGeometry(2, 0.2, 2);
    const plateMat = new THREE.MeshStandardMaterial({ color: gameData.powerRestored ? 0x00ff00 : 0xff0000, emissive: gameData.powerRestored ? 0x005500 : 0x550000 });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.1, -5);
    scene.add(plate);

    const triggerShape = new CANNON.Box(new CANNON.Vec3(1, 0.5, 1));
    const triggerBody = new CANNON.Body({ isTrigger: true });
    triggerBody.addShape(triggerShape);
    triggerBody.position.set(0, 0.5, -5);
    world.addBody(triggerBody);

    triggerBody.addEventListener("collide", (e) => {
        if (!gameData.powerRestored) {
            gameData.powerRestored = true;
            plateMat.color.setHex(0x00ff00);
            plateMat.emissive.setHex(0x005500);
            terminalScreenMat.color.setHex(0x00f3ff);
            playBeep(400, 'square', 0.5);
            showSubtitle("AI: Auxiliary power restored to terminal.");
            saveGame();
        }
    });
}

function createWall(x, y, z, width, height, depth, physicsMaterial) {
    const geo = new THREE.BoxGeometry(width, height, depth);
    const mat = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.5 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const shape = new CANNON.Box(new CANNON.Vec3(width/2, height/2, depth/2));
    const body = new CANNON.Body({ mass: 0, material: physicsMaterial });
    body.addShape(shape);
    body.position.copy(mesh.position);
    world.addBody(body);
}

function createPhysicsBox(x, y, z, size, physicsMaterial) {
    const geo = new THREE.BoxGeometry(size, size, size);
    const mat = new THREE.MeshStandardMaterial({ color: 0x00f3ff, emissive: 0x00f3ff, emissiveIntensity: 0.5 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const shape = new CANNON.Box(new CANNON.Vec3(size/2, size/2, size/2));
    const body = new CANNON.Body({ mass: 1, material: physicsMaterial });
    body.addShape(shape);
    body.position.copy(mesh.position);
    world.addBody(body);
    physicsObjects.push({ mesh, body });
}

function createHiddenCodeWall() {
    // Puzzle 2: Hidden code on the wall
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, 256, 128);
    ctx.font = '40px Orbitron'; ctx.fillStyle = '#0ff'; ctx.fillText("4289", 70, 70);
    
    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.5 });
    const geo = new THREE.PlaneGeometry(2, 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-9.9, 2, 5); // Hidden in a corner
    mesh.rotation.y = Math.PI / 2;
    scene.add(mesh);
}

function createTerminal(x, y, z) {
    const geo = new THREE.BoxGeometry(1, 2, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const screenGeo = new THREE.PlaneGeometry(0.8, 0.6);
    terminalScreenMat = new THREE.MeshBasicMaterial({ color: gameData.powerRestored ? 0x00f3ff : 0x330000 });
    const screen = new THREE.Mesh(screenGeo, terminalScreenMat);
    screen.position.set(x - 0.51, y + 0.5, z);
    screen.rotation.y = -Math.PI / 2;
    scene.add(screen);

    const shape = new CANNON.Box(new CANNON.Vec3(0.5, 1, 0.5));
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(shape);
    body.position.copy(mesh.position);
    world.addBody(body);

    interactableObjects.push({
        mesh: mesh,
        onInteract: () => {
            if (!gameData.powerRestored) {
                showSubtitle("Terminal: [ERROR] INSUFFICIENT POWER.");
                playBeep(200, 'sawtooth', 0.2);
            } else if (gameData.terminalUnlocked) {
                showSubtitle("Terminal: [SYSTEM UNLOCKED]. Safe open.");
            } else {
                openTerminal();
            }
        }
    });
}

function createSafe(x, y, z) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x111, metalness: 1 });
    safeObject = new THREE.Mesh(geo, mat);
    safeObject.position.set(x, y, z);
    scene.add(safeObject);

    if (gameData.terminalUnlocked && !gameData.hasAccessCard) {
        spawnKeycard(x, y + 0.6, z);
    }
}

function spawnKeycard(x, y, z) {
    if (keycardObject) return;
    const geo = new THREE.BoxGeometry(0.3, 0.05, 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xb829ea, emissive: 0xb829ea, emissiveIntensity: 0.5 });
    keycardObject = new THREE.Mesh(geo, mat);
    keycardObject.position.set(x, y, z);
    scene.add(keycardObject);

    interactableObjects.push({
        mesh: keycardObject,
        onInteract: () => {
            scene.remove(keycardObject);
            gameData.hasAccessCard = true;
            saveGame();
            updateInventoryUI();
            playBeep(600, 'sine', 0.1);
            playBeep(800, 'sine', 0.2);
            showSubtitle("Picked up [ACCESS CARD].");
            
            // Remove from interactables
            const index = interactableObjects.findIndex(obj => obj.mesh === keycardObject);
            if (index > -1) interactableObjects.splice(index, 1);
        }
    });
}

function createDoorPanel(x, y, z) {
    const geo = new THREE.BoxGeometry(0.1, 0.5, 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0x550000 });
    const panel = new THREE.Mesh(geo, mat);
    panel.position.set(x, y, z);
    scene.add(panel);

    interactableObjects.push({
        mesh: panel,
        onInteract: () => {
            if (gameData.levelComplete) return;
            if (gameData.hasAccessCard) {
                mat.color.setHex(0x00ff00);
                mat.emissive.setHex(0x005500);
                playBeep(1000, 'square', 0.3);
                showSubtitle("ACCESS GRANTED. Door opening.");
                gameData.levelComplete = true;
                saveGame();
                playHeavySound();
                setTimeout(() => {
                    controls.unlock();
                    completionScreen.style.display = 'flex';
                    completionScreen.classList.add('active');
                    crosshair.style.display = 'none';
                    document.getElementById('completion-stats').innerText = "Status: Escaped\nPuzzles Solved: 3/3\nSecrets: 1/1";
                }, 2000);
            } else {
                playBeep(150, 'sawtooth', 0.2);
                showSubtitle("DOOR LOCKED. Requires ACCESS CARD.");
            }
        }
    });
}

// --- Terminal Logic ---
function openTerminal() {
    isEnteringCode = true;
    currentInputCode = "";
    updateCodeDisplay();
    document.getElementById('overlay-instruction').innerText = "Click anywhere to cancel";
    controls.unlock();
    inputOverlay.style.display = 'flex';
    inputOverlay.classList.add('active');
}

function closeTerminal(fromClick = false) {
    isEnteringCode = false;
    inputOverlay.classList.remove('active');
    setTimeout(() => { inputOverlay.style.display = 'none'; }, 300);
    
    if (fromClick) {
        controls.lock();
    } else {
        mainMenu.classList.add('active');
        crosshair.style.display = 'none';
    }
}

function updateCodeDisplay() {
    codeDisplay.innerText = currentInputCode.padEnd(4, '_');
}

function checkCode() {
    if (currentInputCode === "4289") {
        playBeep(1000, 'sine', 0.5);
        inputOverlay.querySelector('h2').innerText = "ACCESS GRANTED";
        inputOverlay.querySelector('h2').style.color = "#0f0";
        document.getElementById('overlay-instruction').innerText = "Click anywhere to resume";
        gameData.terminalUnlocked = true;
        saveGame();
        showSubtitle("Terminal: Safe unlocked.");
        spawnKeycard(5, 1.1, 2);
    } else {
        playBeep(200, 'sawtooth', 0.5);
        inputOverlay.querySelector('h2').innerText = "ACCESS DENIED";
        inputOverlay.querySelector('h2').style.color = "#f00";
        setTimeout(() => {
            if (!isEnteringCode) return;
            currentInputCode = "";
            updateCodeDisplay();
            inputOverlay.querySelector('h2').innerText = "ENTER ACCESS CODE";
            inputOverlay.querySelector('h2').style.color = "var(--color-neon-purple)";
        }, 1000);
    }
}

// --- UI & Game Loop ---
function updateInventoryUI() {
    inventoryBar.innerHTML = '';
    const slot = document.createElement('div');
    slot.className = 'inventory-slot' + (gameData.hasAccessCard ? ' has-item' : '');
    if (gameData.hasAccessCard) {
        slot.innerHTML = '<span class="item-icon">💳</span>';
    }
    inventoryBar.appendChild(slot);
}

function showSubtitle(text) {
    subtitleBox.innerText = text;
    subtitleBox.classList.add('visible');
    setTimeout(() => { subtitleBox.classList.remove('visible'); }, 4000);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = (time - lastTime) / 1000;
    lastTime = time;

    world.step(1/60, delta, 3);

    // Door animation
    if (gameData.levelComplete && mainDoor.position.y > -3.5) {
        mainDoor.position.y -= delta * 2;
        mainDoorBody.position.copy(mainDoor.position);
    }

    for(let obj of physicsObjects) {
        obj.mesh.position.copy(obj.body.position);
        obj.mesh.quaternion.copy(obj.body.quaternion);
    }

    if (controls.isLocked === true && !isEnteringCode) {
        const speed = 5.0;
        
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        const cameraDirection = controls.getDirection(new THREE.Vector3(0, 0, -1)).clone();
        cameraDirection.y = 0; cameraDirection.normalize();
        
        const cameraRight = new THREE.Vector3().crossVectors(cameraDirection, new THREE.Vector3(0,1,0)).normalize();

        const moveDirection = new THREE.Vector3()
            .addScaledVector(cameraDirection, direction.z)
            .addScaledVector(cameraRight, direction.x)
            .normalize();

        if (moveForward || moveBackward || moveLeft || moveRight) {
            playerBody.velocity.x = moveDirection.x * speed;
            playerBody.velocity.z = moveDirection.z * speed;
        } else {
            playerBody.velocity.x = 0;
            playerBody.velocity.z = 0;
        }

        controls.getObject().position.copy(playerBody.position);
        controls.getObject().position.y += 0.5;

        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const interactableMeshes = interactableObjects.map(obj => obj.mesh);
        // Add true to check descendants if any
        const intersects = raycaster.intersectObjects(interactableMeshes, true);

        if (intersects.length > 0 && intersects[0].distance < 10) {
            const intersectedMesh = intersects[0].object;
            // Find which root mesh was intersected (in case it hit a child)
            currentInteractable = interactableObjects.find(obj => obj.mesh === intersectedMesh || (obj.mesh.children && obj.mesh.children.includes(intersectedMesh)));
            interactionPrompt.classList.add('visible');
        } else {
            currentInteractable = null;
            interactionPrompt.classList.remove('visible');
        }
    }

    composer.render();
}

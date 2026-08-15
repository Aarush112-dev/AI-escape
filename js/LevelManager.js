import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { buildLevel3, buildLevel4, buildLevel5 } from './levels_3_5.js';
import { buildLevel6, buildLevel7, buildLevel8 } from './levels_6_8.js';

export class LevelManager {
    constructor() {
        this.levelMeshes  = [];
        this.levelBodies  = [];
        this.activeUpdateLoop = null;
    }

    // ── Scene helpers ──────────────────────────────────────────────
    _addMesh(engine, mesh) {
        engine.scene.add(mesh);
        this.levelMeshes.push(mesh);
        return mesh;
    }
    _addBody(engine, body) {
        engine.world.addBody(body);
        this.levelBodies.push(body);
        return body;
    }
    _addPhysicsMesh(engine, mesh, body) {
        this._addMesh(engine, mesh);
        this._addBody(engine, body);
        return { mesh, body };
    }

    // Generic static box (Three.js + Cannon.js)
    _box(engine, x, y, z, w, h, d, color = 0x111111, emissive = null, mass = 0) {
        const geo  = new THREE.BoxGeometry(w, h, d);
        const opts = { color, metalness: 0.6, roughness: 0.4 };
        if (emissive !== null) { opts.emissive = emissive; opts.emissiveIntensity = 0.7; }
        const mat  = new THREE.MeshStandardMaterial(opts);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);

        const shape = new CANNON.Box(new CANNON.Vec3(w/2, h/2, d/2));
        const body  = new CANNON.Body({ mass, material: engine.defaultMaterial });
        body.addShape(shape);
        body.position.copy(mesh.position);
        if (mass > 0) body.linearDamping = 0.3;

        this._addPhysicsMesh(engine, mesh, body);
        if (mass > 0) engine.physicsObjects.push({ mesh, body });
        return { mesh, body, mat };
    }

    // Flat floor
    _floor(engine, y = 0, color = 0x111111, size = 20) {
        const geo  = new THREE.PlaneGeometry(size, size);
        const mat  = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.3 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = y;
        this._addMesh(engine, mesh);

        const shape = new CANNON.Plane();
        const body  = new CANNON.Body({ mass: 0, material: engine.defaultMaterial });
        body.addShape(shape);
        body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
        body.position.set(0, y, 0);
        this._addBody(engine, body);
        return { mesh, mat };
    }

    // Point light shortcut
    _light(engine, color, intensity, distance, x, y, z) {
        const light = new THREE.PointLight(color, intensity, distance);
        light.position.set(x, y, z);
        this._addMesh(engine, light);
        return light;
    }

    // Canvas texture label
    _canvasLabel(text, width = 256, height = 128, font = '36px Orbitron', fill = '#00ffff', bg = '#050505') {
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
        ctx.font = font; ctx.fillStyle = fill;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, width/2, height/2);
        return new THREE.CanvasTexture(canvas);
    }

    // ── Unload current level ───────────────────────────────────────
    unloadLevel(engine) {
        for (const m of this.levelMeshes) {
            engine.scene.remove(m);
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach(mt => mt?.dispose());
        }
        for (const b of this.levelBodies) engine.world.removeBody(b);
        this.levelMeshes  = [];
        this.levelBodies  = [];
        this.activeUpdateLoop = null;
        engine.interactableObjects.length = 0;
        engine.physicsObjects.length = 0;
    }

    // ── Router ────────────────────────────────────────────────────
    loadLevel(engine, index) {
        this.unloadLevel(engine);
        switch(index) {
            case 1: this.buildLevel1(engine); break;
            case 2: this.buildLevel2(engine); break;
            case 3: buildLevel3(engine, this); break;
            case 4: buildLevel4(engine, this); break;
            case 5: buildLevel5(engine, this); break;
            case 6: buildLevel6(engine, this); break;
            case 7: buildLevel7(engine, this); break;
            case 8: buildLevel8(engine, this); break;
            default:
                engine.showSubtitle(`Level ${index} — Coming soon!`);
                this.buildLevel1(engine);
        }
    }

    // ══════════════════════════════════════════════════════════════
    //  LEVEL 1 — THE AWAKENING CHAMBER
    // ══════════════════════════════════════════════════════════════
    buildLevel1(engine) {
        const gd = engine.gameData;

        engine.setLevelHUD(1, 'AWAKENING CHAMBER',
            'Restore power to the terminal, solve the code, and escape.');

        // Reset player
        engine.playerBody.position.set(0, 3, 5);
        engine.playerBody.velocity.set(0, 0, 0);

        // ── Floor & ceiling ──
        this._floor(engine, 0, 0x050518, 22);
        const { mesh: ceilMesh } = this._box(engine, 0, 10, 0, 22, 0.3, 22, 0x070720);

        // ── Grid overlay (visual) ──
        const grid = new THREE.GridHelper(22, 22, 0x00f5ff, 0x0a0a2a);
        grid.position.y = 0.01;
        this._addMesh(engine, grid);

        // ── Walls ──
        this._box(engine, 0,  5, -11, 22, 10, 1, 0x0a0a22); // North
        this._box(engine, 0,  5,  11, 22, 10, 1, 0x0a0a22); // South
        this._box(engine, -11,5,   0,  1, 10, 22, 0x0a0a22); // West
        // East wall with door gap (centre = 0, gap = 4 wide, 7 tall)
        this._box(engine, 11, 5, -5.5, 1, 10, 11, 0x0a0a22); // East N
        this._box(engine, 11, 5,  5.5, 1, 10, 11, 0x0a0a22); // East S
        this._box(engine, 11, 8.5, 0,  1,  3,  4, 0x0a0a22); // East top cap

        // ── Neon trim strips on walls ──
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xff2d78, emissive: 0xff2d78, emissiveIntensity: 2 });
        const makeTrim = (x, y, z, w, h, d) => {
            const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat);
            t.position.set(x, y, z);
            this._addMesh(engine, t);
        };
        makeTrim(0,  0.05, -10.5, 20, 0.08, 0.08);
        makeTrim(0,  0.05,  10.5, 20, 0.08, 0.08);
        makeTrim(-10.5, 0.05, 0, 0.08, 0.08, 20);

        // ── The Door ──
        const doorGeo  = new THREE.BoxGeometry(0.4, 7, 4);
        const doorMat  = new THREE.MeshStandardMaterial({ color: 0x111133, metalness: 0.9, roughness: 0.1 });
        const doorMesh = new THREE.Mesh(doorGeo, doorMat);
        doorMesh.position.set(11, 3.5, 0);
        this._addMesh(engine, doorMesh);

        const doorBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
        doorBody.addShape(new CANNON.Box(new CANNON.Vec3(0.2, 3.5, 2)));
        doorBody.position.copy(doorMesh.position);
        this._addBody(engine, doorBody);

        if (gd.l1_levelComplete) {
            doorMesh.position.y = -3.5;
            doorBody.position.copy(doorMesh.position);
        }

        // ── Pressure Plate ──
        const plateMat = new THREE.MeshStandardMaterial({
            color:   gd.l1_powerRestored ? 0x39ff14 : 0xff2d78,
            emissive:gd.l1_powerRestored ? 0x39ff14 : 0xff2d78,
            emissiveIntensity: 1.5
        });
        const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.15, 2), plateMat);
        plateMesh.position.set(0, 0.08, -6);
        this._addMesh(engine, plateMesh);

        const triggerBody = new CANNON.Body({ isTrigger: true });
        triggerBody.addShape(new CANNON.Box(new CANNON.Vec3(1, 0.6, 1)));
        triggerBody.position.set(0, 0.5, -6);
        this._addBody(engine, triggerBody);

        triggerBody.addEventListener('collide', () => {
            if (!gd.l1_powerRestored) {
                gd.l1_powerRestored = true;
                plateMat.color.setHex(0x00ff00);
                plateMat.emissive.setHex(0x003300);
                if (termScreenRef) {
                    termScreenRef.color.setHex(0x00f3ff);
                }
                engine.playBeep(500, 'square', 0.4);
                engine.saveGame();
                engine.showSubtitle('AI-VEGA: Power restored to terminal. Curious timing.');
            }
        });

        // ── Physics Box (energy cube) ──
        const boxGeo = new THREE.BoxGeometry(1, 1, 1);
        const boxMat = new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 1.2 });
        const boxMesh = new THREE.Mesh(boxGeo, boxMat);
        boxMesh.position.set(-2, 1.5, -3);
        this._addMesh(engine, boxMesh);

        const boxBody = new CANNON.Body({ mass: 3, material: engine.defaultMaterial });
        boxBody.addShape(new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)));
        boxBody.position.copy(boxMesh.position);
        boxBody.linearDamping = 0.3;
        this._addBody(engine, boxBody);
        engine.physicsObjects.push({ mesh: boxMesh, body: boxBody });

        // Make the energy cube inspectable
        engine.interactableObjects.push({
            mesh: boxMesh,
            label: '[E] INSPECT',
            onInteract: () => engine.openInspection(
                'ENERGY CONDUIT CUBE',
                'Mark VII portable energy conduit. Used to restore auxiliary power to isolated terminals.\n\nSerial: EC-4418-B\n\nNote: heavy enough to trigger pressure-sensitive systems.'
            )
        });

        // ── Terminal ──
        const termBody2 = new CANNON.Body({ mass: 0 });
        termBody2.addShape(new CANNON.Box(new CANNON.Vec3(0.5, 1, 0.5)));
        termBody2.position.set(6, 1, -2);
        this._addBody(engine, termBody2);

        const termMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1, 2, 1),
            new THREE.MeshStandardMaterial({ color: 0x11113a, metalness: 0.9, roughness: 0.15 })
        );
        termMesh.position.set(6, 1, -2);
        this._addMesh(engine, termMesh);

        // Terminal screen
        let termScreenRef = null;
        const screenMat = new THREE.MeshBasicMaterial({
            color: gd.l1_powerRestored ? 0x00f5ff : 0xff2d78
        });
        termScreenRef = screenMat;
        const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.55), screenMat);
        screenMesh.position.set(5.49, 1.6, -2);
        screenMesh.rotation.y = -Math.PI / 2;
        this._addMesh(engine, screenMesh);

        // Text on screen
        const screenTex = this._canvasLabel(gd.l1_powerRestored ? 'TERMINAL\nREADY' : 'NO POWER', 256, 128, 'bold 28px monospace', gd.l1_powerRestored ? '#000000' : '#ffffff');
        const screenTextMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.73, 0.53),
            new THREE.MeshBasicMaterial({ map: screenTex, transparent: true })
        );
        screenTextMesh.position.set(5.48, 1.6, -2);
        screenTextMesh.rotation.y = -Math.PI / 2;
        this._addMesh(engine, screenTextMesh);

        engine.interactableObjects.push({
            mesh: termMesh,
            label: '[E] USE TERMINAL',
            onInteract: () => {
                if (!gd.l1_powerRestored) {
                    engine.playError();
                    engine.showSubtitle('TERMINAL: [ERROR] No power. Restore auxiliary power first.');
                } else if (gd.l1_terminalUnlocked) {
                    engine.showSubtitle('TERMINAL: Access granted. Security safe unlocked.');
                } else {
                    engine.openTerminal('NEURAL LOCK SYSTEM', 4, '4289', () => {
                        gd.l1_terminalUnlocked = true;
                        engine.saveGame();
                        engine.showSubtitle('TERMINAL: Security lock disengaged. Safe unlocked.');
                        engine.spawnKeycard(6, 0.8, -0.5, 'access_card');
                    });
                }
            }
        });

        // ── Safe (inspectable, shows card if unlocked) ──
        const safeMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 0.8, 0.8),
            new THREE.MeshStandardMaterial({ color: 0x1a1a3a, metalness: 0.8, roughness: 0.2 })
        );
        safeMesh.position.set(6, 0.4, -0.5);
        this._addMesh(engine, safeMesh);
        const safeBody = new CANNON.Body({ mass: 0 });
        safeBody.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.4, 0.4)));
        safeBody.position.copy(safeMesh.position);
        this._addBody(engine, safeBody);
        engine.interactableObjects.push({
            mesh: safeMesh,
            label: '[E] INSPECT SAFE',
            onInteract: () => engine.openInspection(
                'SECURITY SAFE',
                gd.l1_terminalUnlocked
                    ? 'The safe is open. An ACCESS CARD is inside...'
                    : 'A heavy metallic safe with a neural-lock system. It requires terminal authorisation to open.'
            )
        });

        // ── Door panel ──
        const panelMat = new THREE.MeshStandardMaterial({
            color:    gd.l1_levelComplete ? 0x39ff14 : 0xff2d78,
            emissive: gd.l1_levelComplete ? 0x39ff14 : 0xff2d78,
            emissiveIntensity: 1.5
        });
        const panelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), panelMat);
        panelMesh.position.set(10.5, 2, -1);
        this._addMesh(engine, panelMesh);
        engine.interactableObjects.push({
            mesh: panelMesh,
            label: '[E] USE PANEL',
            onInteract: () => {
                if (gd.l1_levelComplete) {
                    engine.showSubtitle('Door already open. Proceed through the exit.');
                    return;
                }
                if (engine.hasItem('access_card')) {
                    panelMat.color.setHex(0x00ff00);
                    panelMat.emissive.setHex(0x003300);
                    engine.playSuccess();
                    engine.showSubtitle('AI-VEGA: Access granted. I didn\'t expect you to figure that out.');
                    gd.l1_levelComplete = true;
                    engine.saveGame();
                    engine.playHeavyDoor();
                    engine.triggerLevelComplete(1, 'AWAKENING CHAMBER',
                        '  Puzzles Solved : 3 / 3\n  Secrets Found  : 1 / 1\n  Hints Used      : 0'
                    );
                } else {
                    engine.playError();
                    engine.showSubtitle('ACCESS DENIED — Requires ACCESS CARD.');
                }
            }
        });

        // ── Wall code clue (Observation puzzle) ──
        // Placed on the NORTH wall near the pressure plate — player naturally looks
        // there when investigating the plate. Text is more visible but still requires
        // approaching (too small to read from spawn).
        const codeCanvas = document.createElement('canvas');
        codeCanvas.width = 512; codeCanvas.height = 96;
        const cctx = codeCanvas.getContext('2d');
        // Background panel
        cctx.fillStyle = '#080818'; cctx.fillRect(0, 0, 512, 96);
        cctx.strokeStyle = 'rgba(0,245,255,0.8)'; cctx.lineWidth = 2;
        cctx.strokeRect(3, 3, 506, 90);
        // Header
        cctx.font = '16px monospace'; cctx.fillStyle = 'rgba(0,245,255,0.8)';
        cctx.fillText('[ EMERGENCY MAINTENANCE ACCESS ]', 12, 22);
        // Code line — readable but requires walking up close
        cctx.font = 'bold 30px monospace'; cctx.fillStyle = 'rgba(255,45,120,1)';
        cctx.fillText('auth_override_key: 4289', 12, 62);
        // Signature
        cctx.font = '14px monospace'; cctx.fillStyle = 'rgba(200,200,200,0.8)';
        cctx.fillText('— Dr. E. Okafor, Chief Researcher', 12, 84);

        const codeTex = new THREE.CanvasTexture(codeCanvas);
        const hiddenCode = new THREE.Mesh(
            new THREE.PlaneGeometry(3.5, 0.65),
            new THREE.MeshBasicMaterial({ map: codeTex, transparent: true })
        );
        // North wall, at eye height, near the pressure plate — naturally in the player's path
        hiddenCode.position.set(-2, 1.4, -9.85);
        this._addMesh(engine, hiddenCode);

        // Small glow light pointing at the note (dim, draws attention)
        const noteLight = new THREE.PointLight(0x00f5ff, 1.5, 4);
        noteLight.position.set(-2, 1.6, -9);
        this._addMesh(engine, noteLight);

        engine.interactableObjects.push({
            mesh: hiddenCode,
            label: '[E] READ NOTE',
            onInteract: () => engine.openInspection(
                'EMERGENCY ACCESS NOTE',
                'Handwritten on a maintenance panel:\n\n"In case of neural-lock failure, use emergency auth override:\n\n  KEY: 4289\n\nDo not leave this visible. — E. Okafor"\n\nNote: The terminal is on the east side of the room.'
            )
        });

        // If terminal already unlocked but card not yet picked up, respawn it
        if (gd.l1_terminalUnlocked && !engine.hasItem('access_card') && !gd.l1_levelComplete) {
            engine.spawnKeycard(6, 0.8, -0.5, 'access_card');
        }

        // ── Lighting ──
        const ambient = new THREE.AmbientLight(0xffffff, 0.15);
        this._addMesh(engine, ambient);
        this._light(engine, 0xbf5fff, 4, 20, 0, 5, 0);    // Purple overhead
        this._light(engine, 0x00f5ff, 3, 15, 6, 3, -2);   // Blue terminal glow
        this._light(engine, 0x0055ff, 2, 15, -5, 2, -6);// Ambient blue

        // Flickering hazard light near pressure plate
        const hazLight = this._light(engine, 0xff2d78, 2, 10, 0, 3, -6);
        let hazTimer = 0;

        // ── Per-frame update ──
        this.activeUpdateLoop = (delta, now) => {
            // Door slide down when complete
            if (gd.l1_levelComplete && doorMesh.position.y > -3.5) {
                doorMesh.position.y -= delta * 2.5;
                doorBody.position.copy(doorMesh.position);
            }
            // Flicker light near plate
            hazTimer += delta;
            if (hazTimer > 0.1) {
                hazLight.intensity = gd.l1_powerRestored ? 0 : (Math.random() > 0.85 ? 0 : 1.5);
                hazTimer = 0;
            }
        };

        // ── AI Intro dialogue ──
        // First line nudges the player to look around; later lines hint at the note
        const aiLines = [
            { delay: 3000,  text: 'AI-VEGA: You have regained consciousness. This is the Awakening Chamber.' },
            { delay: 9000,  text: 'AI-VEGA: The terminal requires power. And an authorisation code.' },
            { delay: 18000, text: 'AI-VEGA: I suggest examining the walls. Previous researchers left... notes.' },
            { delay: 40000, text: 'AI-VEGA: The pressure plate and the terminal are related. Think about the order.' },
        ];
        for (const { delay, text } of aiLines) {
            setTimeout(() => engine.showSubtitle(text), delay);
        }
    }

    // ══════════════════════════════════════════════════════════════
    //  LEVEL 2 — THE MAINTENANCE SECTOR
    // ══════════════════════════════════════════════════════════════
    buildLevel2(engine) {
        const gd = engine.gameData;

        engine.setLevelHUD(2, 'MAINTENANCE SECTOR',
            'Reset the three power breakers in the correct sequence to open the vent shaft.');

        // Reset player position to start of level 2
        engine.playerBody.position.set(0, 3, 12);
        engine.playerBody.velocity.set(0, 0, 0);

        // ── Layout: A long maintenance corridor, 8 wide x 26 long ──
        this._floor(engine, 0, 0x080812, 30);

        // Ceiling (low — 4.5m)
        this._box(engine, 0, 4.5, 0, 10, 0.2, 28, 0x080812);

        // Walls
        this._box(engine, 0,  2.25, -14, 10, 4.5, 0.3, 0x0a0a1a); // North end
        this._box(engine, 0,  2.25,  14, 10, 4.5, 0.3, 0x0a0a1a); // South (entry)
        this._box(engine, -5, 2.25,  0, 0.3, 4.5, 28, 0x0a0a1a);  // West
        this._box(engine, 5,  2.25,  0, 0.3, 4.5, 28, 0x0a0a1a);  // East

        // Cyan industrial trim
        const trimMat2 = new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 1.5 });
        const addTrim2 = (x, y, z, w, h, d) => {
            const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat2);
            t.position.set(x, y, z);
            this._addMesh(engine, t);
        };
        // Floor trim strips
        addTrim2(-4.8, 0.05, 0, 0.08, 0.08, 26);
        addTrim2( 4.8, 0.05, 0, 0.08, 0.08, 26);
        // Ceiling strip
        addTrim2(0, 4.4, 0, 8, 0.06, 26);

        // ── Pipe clusters (visual, static physics) ──
        const pipeMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.9, roughness: 0.3 });
        const addPipe = (x, y, z, r, len, axis = 'y') => {
            const geo = new THREE.CylinderGeometry(r, r, len, 8);
            const mesh = new THREE.Mesh(geo, pipeMat);
            mesh.position.set(x, y, z);
            if (axis === 'z') mesh.rotation.x = Math.PI / 2;
            if (axis === 'x') mesh.rotation.z = Math.PI / 2;
            this._addMesh(engine, mesh);
        };
        addPipe(-4.5, 4, 0, 0.12, 26, 'z');
        addPipe(-3.8, 4, 0, 0.08, 26, 'z');
        addPipe( 4.5, 4, 0, 0.12, 26, 'z');
        addPipe( 3.8, 4, 0, 0.08, 26, 'z');

        // Pipe joints / valves
        const valveMat = new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0xff4400, emissiveIntensity: 0.3, metalness: 0.7 });
        [-8, -2, 4, 10].forEach(z => {
            const v = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 12), valveMat);
            v.position.set(-4.5, 4, z);
            v.rotation.y = Math.PI / 2;
            this._addMesh(engine, v);
        });

        // ── Steam vents (animated particles approximated with planes) ──
        const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 });
        const steamMeshes = [];
        [-10, -4, 3].forEach((z, i) => {
            const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.5), steamMat.clone());
            s.position.set(i % 2 === 0 ? -4.7 : 4.7, 2, z);
            s.rotation.y = Math.PI / 2;
            this._addMesh(engine, s);
            steamMeshes.push(s);
        });

        // ── Ventilation shaft (exit, locked until all breakers set) ──
        // Vent is in the NORTH wall, accessible by climbing
        const ventCoverMat = new THREE.MeshStandardMaterial({
            color:    gd.l2_ventOpen ? 0x39ff14 : 0x111122,
            emissive: gd.l2_ventOpen ? 0x39ff14 : 0x000000,
            emissiveIntensity: 1.5,
            metalness: 0.8
        });
        const ventCover = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.1), ventCoverMat);
        ventCover.position.set(0, 3, -13.85);
        this._addMesh(engine, ventCover);

        // Static collision for vent when closed
        const ventBody = new CANNON.Body({ mass: 0 });
        ventBody.addShape(new CANNON.Box(new CANNON.Vec3(0.75, 0.75, 0.05)));
        ventBody.position.copy(ventCover.position);
        if (!gd.l2_ventOpen) this._addBody(engine, ventBody);

        // ── Stack-to-reach platform (Puzzle 1: Physics box stacking) ──
        // There is a ledge at y=2.5, z=-9. Player must stack 2 crates to reach vent (y=3).
        // Platform / ledge jutting from north wall
        this._box(engine, 0, 1.5, -11, 4, 0.2, 2, 0x1a1a2a);   // Ledge surface

        // Two physics boxes player can pick up / push
        const crate1 = this._box(engine, -2, 0.6, 8, 1, 1, 1, 0x223344, null, 5);
        const crate2 = this._box(engine, 2,  0.6, 8, 1, 1, 1, 0x223344, null, 5);

        // Label on crates
        const crateLabel = this._canvasLabel('CARGO', 128, 64, 'bold 18px monospace', '#00f5ff', '#101a2a');
        crate1.mat = new THREE.MeshStandardMaterial({ color: 0x223344, map: crateLabel });
        crate2.mat = new THREE.MeshStandardMaterial({ color: 0x223344, map: crateLabel });

        // Crates are inspectable
        engine.interactableObjects.push({
            mesh: crate1.mesh,
            label: '[E] INSPECT',
            onInteract: () => engine.openInspection('CARGO CRATE', 'Heavy maintenance supply crate. Could be useful as a step-up...')
        });
        engine.interactableObjects.push({
            mesh: crate2.mesh,
            label: '[E] INSPECT',
            onInteract: () => engine.openInspection('CARGO CRATE', 'Smells of machine oil. Sturdy enough to stand on.')
        });

        // ── Breaker Panel (Puzzle 2: Sequence logic) ──
        // Three breakers on the east wall. Player must flip them in correct order: 2, 3, 1.
        // Clues are found in 3 inspection logs scattered around the room.
        const breakerCorrect = [1, 2, 0]; // indices in order they must be activated
        let breakerHits = [...(gd.l2_breakersSet)]; // [false, false, false]
        let breakerSequence = [];

        const breakerColors = [0xff0000, 0xff0000, 0xff0000];
        const breakerMeshes = [];
        const breakerMats   = [];

        const panelBacking = new THREE.Mesh(
            new THREE.BoxGeometry(0.2, 2.5, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x1a1a2a, metalness: 0.8 })
        );
        panelBacking.position.set(4.85, 2, -5);
        this._addMesh(engine, panelBacking);

        [0, 1, 2].forEach(i => {
            const mat = new THREE.MeshStandardMaterial({
                color:    breakerHits[i] ? 0x39ff14 : 0xff2d78,
                emissive: breakerHits[i] ? 0x39ff14 : 0xff2d78,
                emissiveIntensity: 1.5
            });
            breakerMats.push(mat);
            const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.4), mat);
            bMesh.position.set(4.8, 2 + (i - 1) * 0.6, -5);
            this._addMesh(engine, bMesh);
            breakerMeshes.push(bMesh);

            // Label
            const lbl = this._canvasLabel(`B-${i+1}`, 64, 32, 'bold 14px monospace', '#ffffff', '#000000');
            const lblMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: lbl }));
            lblMesh.position.set(4.72, 2 + (i-1)*0.6 + 0.25, -5);
            lblMesh.rotation.y = -Math.PI / 2;
            this._addMesh(engine, lblMesh);

            engine.interactableObjects.push({
                mesh: bMesh,
                label: `[E] FLIP BREAKER ${i+1}`,
                onInteract: () => {
                    if (breakerHits[i]) {
                        engine.showSubtitle(`Breaker ${i+1} is already active.`);
                        return;
                    }
                    const expected = breakerCorrect[breakerSequence.length];
                    if (expected === i) {
                        breakerHits[i] = true;
                        breakerSequence.push(i);
                        gd.l2_breakersSet[i] = true;
                        mat.color.setHex(0x00ff00);
                        mat.emissive.setHex(0x003300);
                        engine.playBeep(600 + i * 150, 'square', 0.2);
                        engine.saveGame();

                        if (breakerSequence.length === 3) {
                            // All correct!
                            engine.playSuccess();
                            gd.l2_ventOpen = true;
                            engine.saveGame();
                            engine.showSubtitle('AI-VEGA: Interesting. You found the correct sequence.');
                            ventCoverMat.color.setHex(0x003300);
                            ventCoverMat.emissive.setHex(0x005500);
                            engine.world.removeBody(ventBody);
                            // Update interact on vent
                            setTimeout(() => {
                                engine.interactableObjects.push({
                                    mesh: ventCover,
                                    label: '[E] ENTER VENT',
                                    onInteract: () => {
                                        engine.triggerLevelComplete(2, 'MAINTENANCE SECTOR',
                                            '  Breakers Reset  : 3 / 3\n  Boxes Stacked   : Physics OK\n  Secrets Found   : 1 / 1'
                                        );
                                    }
                                });
                            }, 800);
                        } else {
                            engine.showSubtitle(`Breaker ${i+1} activated. (${breakerSequence.length}/3 in sequence)`);
                        }
                    } else {
                        // Wrong order — reset
                        breakerSequence = [];
                        engine.playError();
                        engine.showSubtitle('SYSTEM: Sequence error. Breakers reset. Try again.');
                        gd.l2_breakersSet = [false, false, false];
                        breakerHits = [false, false, false];
                        breakerMats.forEach((m, j) => {
                            m.color.setHex(0xff2200);
                            m.emissive.setHex(0x440000);
                        });
                        engine.saveGame();
                    }
                }
            });
        });

        // ── Clue Logs (tell the player the correct order indirectly) ──
        // Log 1 (near entrance): "The secondary breaker (B-2) must always be reset first..."
        // Log 2 (mid corridor):  "...then B-3 to stabilise the surge..."
        // Log 3 (near vent):     "...finally B-1 to complete the cycle."
        const logData = [
            { pos: [-3.5, 1, 10],  rot: Math.PI/2,  title: 'MAINTENANCE LOG 47-A', text: 'Power cycling procedure:\n\n"The secondary breaker (B-2) must always be reset FIRST to avoid feedback surge."\n\n— Chief Engineer Vasquez' },
            { pos: [-3.5, 1, 0],   rot: Math.PI/2,  title: 'MAINTENANCE LOG 47-B', text: 'Continued:\n\n"After B-2 is set, engage B-3 to stabilise the power grid. This sequence is critical."\n\n— Chief Engineer Vasquez' },
            { pos: [-3.5, 1, -10], rot: Math.PI/2,  title: 'MAINTENANCE LOG 47-C', text: 'Final note:\n\n"Complete the cycle by engaging B-1 last. Total reset order: B-2, B-3, B-1."\n\n— Chief Engineer Vasquez' },
        ];
        logData.forEach(({ pos, rot, title, text }) => {
            const logMat = new THREE.MeshStandardMaterial({ color: 0x334433, emissive: 0x112211, emissiveIntensity: 0.4 });
            const logMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.22), logMat);
            logMesh.position.set(...pos);
            logMesh.rotation.y = rot;
            this._addMesh(engine, logMesh);
            engine.interactableObjects.push({
                mesh: logMesh,
                label: '[E] READ LOG',
                onInteract: () => engine.openInspection(title, text)
            });
        });

        // ── Secret: Hidden data drive behind pipe ──
        const driveMat = new THREE.MeshStandardMaterial({ color: 0xaa00ff, emissive: 0xaa00ff, emissiveIntensity: 0.5 });
        const driveMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.25), driveMat);
        driveMesh.position.set(-4.4, 0.2, -12); // Hidden near the north corner
        this._addMesh(engine, driveMesh);
        engine.interactableObjects.push({
            mesh: driveMesh,
            label: '[E] PICK UP',
            onInteract: () => {
                engine.scene.remove(driveMesh);
                const idx = engine.interactableObjects.findIndex(o => o.mesh === driveMesh);
                if (idx > -1) engine.interactableObjects.splice(idx, 1);
                engine.addItem('data_drive');
                gd.secretsFound = (gd.secretsFound || 0) + 1;
                engine.saveGame();
                engine.playSuccess();
                engine.showSubtitle('[SECRET] Found DATA DRIVE. AI-VEGA: You weren\'t supposed to find that.');
            }
        });

        // ── Lighting ──
        const ambient2 = new THREE.AmbientLight(0xffffff, 0.1);
        this._addMesh(engine, ambient2);
        this._light(engine, 0x00f5ff, 2.5, 15, 0, 4, -7); // Cyan industrial
        this._light(engine, 0x00f5ff, 2.0, 12,  0, 4, 7);
        this._light(engine, 0xbf5fff, 1.5, 10, -4, 3, 0);   // Purple ambient

        // Flickering repair light
        const repairLight = this._light(engine, 0xff2d78, 3, 8, 0, 4, -12);
        let flickerT = 0;

        // ── Per-frame update ──
        this.activeUpdateLoop = (delta, now) => {
            // Steam pulse
            steamMeshes.forEach((s, i) => {
                s.position.y = 2 + Math.sin(now * 0.001 + i * 1.5) * 0.3;
                s.material.opacity = 0.04 + Math.sin(now * 0.002 + i) * 0.03;
            });
            // Repair light flicker
            flickerT += delta;
            if (flickerT > 0.12) {
                repairLight.intensity = Math.random() > 0.1 ? 2 : 0.3;
                flickerT = 0;
            }
        };

        // ── AI Dialogue for Level 2 ──
        const aiLines2 = [
            { delay: 2000,  text: 'AI-VEGA: You progressed faster in the chamber than projected.' },
            { delay: 9000,  text: 'AI-VEGA: The maintenance sector. Unglamorous, but necessary.' },
            { delay: 20000, text: 'AI-VEGA: The power systems in this corridor are... unstable.' },
            { delay: 40000, text: 'AI-VEGA: Have you found the engineering logs yet? They may be useful.' },
        ];
        for (const { delay, text } of aiLines2) {
            setTimeout(() => engine.showSubtitle(text), delay);
        }
    }
}

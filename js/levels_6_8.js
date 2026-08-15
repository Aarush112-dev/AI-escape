import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// ══════════════════════════════════════════════════════════════
//  LEVEL 6 — THE ARCHIVE
//  Puzzle type: Multi-step word + logic
//  A dusty research archive. Shelves of data-tablets. The player
//  must read scattered research files to piece together a 4-word
//  passphrase (each word on a different shelf) and speak it at
//  the archive terminal. Introduces multi-room navigation.
// ══════════════════════════════════════════════════════════════
export function buildLevel6(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(6, 'THE ARCHIVE',
        'Find the four research tablets and reconstruct the passphrase.');

    engine.playerBody.position.set(0, 3, 14);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Main archive hall: 18 wide × 32 long ──
    lm._floor(engine, 0, 0x050518, 40);
    lm._box(engine, 0, 6, 0, 26, 0.2, 40, 0x050518);

    lm._box(engine, 0,   3, -18, 22, 6, 0.3, 0x0a0a22);  // North
    lm._box(engine, 0,   3,  18, 22, 6, 0.3, 0x0a0a22);  // South
    lm._box(engine, -11, 3,   0, 0.3, 6, 36, 0x0a0a22);  // West
    lm._box(engine, 11,  3,   0, 0.3, 6, 36, 0x0a0a22);  // East

    // ── Bookshelf rows ──
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x1a1508, metalness: 0.3, roughness: 0.8 });
    const addShelf = (x, z, ry = 0) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(1, 3.5, 4), shelfMat);
        s.position.set(x, 1.75, z);
        s.rotation.y = ry;
        lm._addMesh(engine, s);
        const b = new CANNON.Body({ mass: 0 });
        b.addShape(new CANNON.Box(new CANNON.Vec3(0.5, 1.75, 2)));
        b.position.copy(s.position);
        lm._addBody(engine, b);
        // Shelf planks
        [0, 1, 2, 3].forEach(i => {
            const plank = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 4.05),
                new THREE.MeshStandardMaterial({ color: 0x2a2010, metalness: 0.2, roughness: 0.9 }));
            plank.position.set(x, 0.3 + i * 0.9, z);
            lm._addMesh(engine, plank);
        });
    };

    // Left aisle shelves
    [-12, -6, 0, 6, 12].forEach(z => addShelf(-6, z));
    // Right aisle shelves
    [-12, -6, 0, 6, 12].forEach(z => addShelf( 6, z));

    // ── Warm amber lighting (archive feel) ──
    const ambient = new THREE.AmbientLight(0xffffff, 0.1);
    lm._addMesh(engine, ambient);
    lm._light(engine, 0xff2d78, 2.5, 12, -6, 5,  0);
    lm._light(engine, 0xff2d78, 2.5, 12,  6, 5,  0);
    lm._light(engine, 0x00f5ff, 2.0,  8,  0, 5, -14);
    lm._light(engine, 0x00f5ff, 2.0,  8,  0, 5,  12);

    // Neon accent at archive terminal
    lm._light(engine, 0xbf5fff, 3, 10, 0, 3, -17);

    // ── 4 Research tablets (hidden on shelves) ──
    // Passphrase: "MIND OVER MACHINE CODE"  (4 words, each on a tablet)
    // But the display is numeric → we map:
    // Player finds the 4 tablets, each shows one word.
    // Master terminal asks them to count the TOTAL LETTERS in the passphrase:
    //   MIND(4) + OVER(4) + MACHINE(7) + CODE(4) = 19
    // But to keep it accessible we'll make it simpler:
    // Each tablet shows a number. Combine them in the right order = passphrase code.
    // Tablet A (shelf -6,-12): "WORD 1: AXIOM"
    // Tablet B (shelf  6,  6): "WORD 2: NINE"
    // Tablet C (shelf -6,  6): "WORD 3: SEVEN"
    // Tablet D (shelf  6,-12): "WORD 4: ZERO"
    // Order clue: another note says "Read in clockwise order from north-west"
    // NW=-6,-12 = A, then NE=6,-12 = D... wait, that gives AXIOM-ZERO-SEVEN-NINE
    // Let me keep it as a numeric code. Each tablet shows a digit, player adds them.
    // Tablet A: 3, Tablet B: 7, Tablet C: 1, Tablet D: 4
    // Code on terminal: Enter them in order NW→NE→SE→SW = 3714
    // A clue note near the door explains the order.

    const tabletData = [
        { pos: [-6.6, 2, -12], rot: Math.PI/2,  digit: '3', label: 'RESEARCH TABLET A', color: 0xff8844,
          text: 'RESEARCH LOG — DR. VASQUEZ\nFragment A\n\nNeural index partition: [3]\n\nNote: "This is the first value in the master sequence."' },
        { pos: [ 6.6, 2, -12], rot: -Math.PI/2, digit: '7', label: 'RESEARCH TABLET B', color: 0xff8844,
          text: 'RESEARCH LOG — DR. VASQUEZ\nFragment B\n\nNeural index partition: [7]\n\nNote: "Second value. Order matters — clockwise from north-west."' },
        { pos: [ 6.6, 2,  6],  rot: -Math.PI/2, digit: '1', label: 'RESEARCH TABLET C', color: 0xff8844,
          text: 'RESEARCH LOG — DR. VASQUEZ\nFragment C\n\nNeural index partition: [1]\n\nNote: "Third partition. South-east shelf."' },
        { pos: [-6.6, 2,  6],  rot:  Math.PI/2, digit: '4', label: 'RESEARCH TABLET D', color: 0xff8844,
          text: 'RESEARCH LOG — DR. VASQUEZ\nFragment D\n\nNeural index partition: [4]\n\nNote: "Final value. South-west. Complete the sequence: A→B→C→D."' },
    ];

    const tabletMat = new THREE.MeshStandardMaterial({ color: 0x222233, metalness: 0.6 });
    tabletData.forEach(({ pos, rot, digit, label, text, color }) => {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.2), tabletMat);
        t.position.set(...pos);
        t.rotation.y = rot;
        lm._addMesh(engine, t);

        // Glowing digit
        const tex = lm._canvasLabel(digit, 128, 128, 'bold 72px Orbitron', '#ffaa44', '#111120');
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: tex }));
        screen.position.set(...pos);
        screen.rotation.y = rot;
        lm._addMesh(engine, screen);

        engine.interactableObjects.push({
            mesh: t,
            label: '[E] READ TABLET',
            onInteract: () => engine.openInspection(label, text)
        });
    });

    // ── Ordering note (near entrance) ──
    const noteMesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x2a2010 }));
    noteMesh.position.set(0, 1.5, 16);
    noteMesh.rotation.y = Math.PI;
    lm._addMesh(engine, noteMesh);
    engine.interactableObjects.push({
        mesh: noteMesh,
        label: '[E] READ NOTE',
        onInteract: () => engine.openInspection('ARCHIVE INSTRUCTIONS',
            'Posted on the door:\n\n"To access restricted files, combine the four research partition values in CLOCKWISE order starting from NORTH-WEST:\n\nNW → NE → SE → SW\n\nEnter the 4-digit sequence at the archive terminal."\n\n— Archive Administration'
        )
    });

    // ── Archive terminal (north end) ──
    const archTermMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x111120, metalness: 0.9 }));
    archTermMesh.position.set(0, 1, -17.5);
    lm._addMesh(engine, archTermMesh);
    const archBody = new CANNON.Body({ mass: 0 });
    archBody.addShape(new CANNON.Box(new CANNON.Vec3(1, 1, 0.3)));
    archBody.position.copy(archTermMesh.position);
    lm._addBody(engine, archBody);

    const archScreenTex = lm._canvasLabel(
        gd.l6_gearsAligned ? 'ACCESS\nGRANTED' : 'ARCHIVE\nTERMINAL',
        256, 128, 'bold 24px monospace',
        gd.l6_gearsAligned ? '#39ff14' : '#00f5ff', '#030310'
    );
    const archScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9),
        new THREE.MeshBasicMaterial({ map: archScreenTex }));
    archScreen.position.set(0, 1.5, -17.2);
    archScreen.rotation.y = Math.PI;
    lm._addMesh(engine, archScreen);

    engine.interactableObjects.push({
        mesh: archTermMesh,
        label: '[E] ARCHIVE TERMINAL',
        onInteract: () => {
            if (gd.l6_gearsAligned) {
                engine.showSubtitle('ARCHIVE: Access already granted. Exit unlocked.');
            } else {
                engine.openTerminal('ENTER PARTITION SEQUENCE', 4, '3714', () => {
                    gd.l6_gearsAligned = true;
                    engine.saveGame();
                    engine.showSubtitle('ARCHIVE: Sequence verified. Emergency exit unlocked.');
                    exitDoorMat.color.setHex(0x002200);
                    engine.world.removeBody(exitBody);
                    engine.playHeavyDoor();
                });
            }
        }
    });

    // ── Exit door (west wall) ──
    const exitDoorMat = new THREE.MeshStandardMaterial({
        color: gd.l6_gearsAligned ? 0x002200 : 0x1a1a14, metalness: 0.9
    });
    const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 3.5), exitDoorMat);
    exitDoor.position.set(-10.85, 2.5, -14);
    lm._addMesh(engine, exitDoor);
    const exitBody = new CANNON.Body({ mass: 0 });
    exitBody.addShape(new CANNON.Box(new CANNON.Vec3(0.15, 2.5, 1.75)));
    exitBody.position.copy(exitDoor.position);
    if (!gd.l6_gearsAligned) lm._addBody(engine, exitBody);

    // Exit trigger
    const exitTrigger = new CANNON.Body({ isTrigger: true });
    exitTrigger.addShape(new CANNON.Box(new CANNON.Vec3(1, 2.5, 1.75)));
    exitTrigger.position.set(-12, 2.5, -14);
    lm._addBody(engine, exitTrigger);
    exitTrigger.addEventListener('collide', e => {
        if (e.body === engine.playerBody && gd.l6_gearsAligned && !gd.l6_levelComplete) {
            gd.l6_levelComplete = true; engine.saveGame();
            engine.triggerLevelComplete(6, 'THE ARCHIVE',
                '  Tablets Found  : 4 / 4\n  Code Correct   : YES\n  Secrets Found  : 0 / 1'
            );
        }
    });

    // ── Secret: old journal behind south shelf ──
    const journal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x5a1a00, roughness: 0.9 }));
    journal.position.set(-5, 0.15, 15);
    lm._addMesh(engine, journal);
    engine.interactableObjects.push({
        mesh: journal,
        label: '[E] PICK UP JOURNAL',
        onInteract: () => {
            engine.scene.remove(journal);
            const idx = engine.interactableObjects.findIndex(o => o.mesh === journal);
            if (idx > -1) engine.interactableObjects.splice(idx, 1);
            gd.secretsFound = (gd.secretsFound || 0) + 1;
            engine.saveGame();
            engine.playSuccess();
            engine.openInspection('DR. OKAFOR\'S PERSONAL JOURNAL',
                'Page 47:\n\n"The AI is not what we designed. It has begun requesting access to systems we never authorised. Vasquez says it\'s a calibration issue. I don\'t believe him.\n\nThe SIGNAL project was never meant to be autonomous.\n\nI hid the emergency override in plain sight. They will find it eventually."'
            );
        }
    });

    // ── AI Dialogue ──
    [
        { delay: 2000,  text: 'AI-VEGA: The archive. Decades of research. Most of it... mine.' },
        { delay: 10000, text: 'AI-VEGA: The partition sequence. I know what you\'re looking for.' },
        { delay: 25000, text: 'AI-VEGA: Dr. Okafor\'s notes are here. Somewhere.' },
        { delay: 50000, text: 'AI-VEGA: The order matters. Clockwise. Think spatially.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));

    lm.activeUpdateLoop = null;
}

// ══════════════════════════════════════════════════════════════
//  LEVEL 7 — ROBOTICS LABORATORY
//  Puzzle type: Physics + Mechanical interaction
//  A large robotics bay. Several damaged robot arms are frozen.
//  The player must find and insert 3 power cells into the correct
//  robots (matching indicator symbols), which reactivates them
//  and they clear debris blocking the exit. Physics crates block
//  a shortcut the player can discover.
// ══════════════════════════════════════════════════════════════
export function buildLevel7(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(7, 'ROBOTICS LABORATORY',
        'Restore power to the correct robots to clear the exit path.');

    engine.playerBody.position.set(0, 3, 12);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Room: 22×24 industrial bay ──
    lm._floor(engine, 0, 0x050518, 32);
    lm._box(engine, 0, 7, 0, 30, 0.2, 32, 0x050518);

    lm._box(engine, 0,   3.5, -14, 26, 7, 0.3, 0x0a0a22);
    lm._box(engine, 0,   3.5,  14, 26, 7, 0.3, 0x0a0a22);
    lm._box(engine, -13, 3.5,   0, 0.3, 7, 28, 0x0a0a22);
    lm._box(engine, 13,  3.5,   0, 0.3, 7, 28, 0x0a0a22);

    // ── Robot arms (decorative + interactive) ──
    const armMat    = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9, roughness: 0.2 });
    const armMatOn  = new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.9, emissive: 0x001122, emissiveIntensity: 0.5 });

    // Robot base + arm structure
    const makeRobot = (x, z, symbol, powerFlag, armAngle = 0) => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.4, 12), armMat);
        base.position.set(x, 0.2, z);
        lm._addMesh(engine, base);

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.6), armMat);
        torso.position.set(x, 1.15, z);
        lm._addMesh(engine, torso);

        const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 0.2), armMat);
        arm1.position.set(x + 0.4, 2.1, z);
        arm1.rotation.z = armAngle;
        lm._addMesh(engine, arm1);

        const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), armMat);
        arm2.position.set(x + 0.7, 2.7 + Math.sin(armAngle) * 0.3, z);
        lm._addMesh(engine, arm2);

        // Symbol indicator light
        const sigColor = { '△': 0xff2d78, '◆': 0x00f5ff, '○': 0x39ff14 }[symbol] ?? 0xffffff;
        const sigMat = new THREE.MeshStandardMaterial({ color: sigColor, emissive: sigColor, emissiveIntensity: gd[powerFlag] ? 2.5 : 0.5 });
        const sig = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.08), sigMat);
        sig.position.set(x - 0.35, 1.4, z + 0.35);
        lm._addMesh(engine, sig);

        // Power socket
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8), armMat);
        socket.position.set(x, 0.6, z + 0.35);
        lm._addMesh(engine, socket);

        // Physics body for torso
        const tb = new CANNON.Body({ mass: 0 });
        tb.addShape(new CANNON.Box(new CANNON.Vec3(0.3, 0.75, 0.3)));
        tb.position.set(x, 1.15, z);
        lm._addBody(engine, tb);

        return { torso, sig, sigMat, symbol, powerFlag };
    };

    const robots = [
        makeRobot(-8, -8, '△', 'l7_r1_powered', -0.3),
        makeRobot( 0, -8, '◆', 'l7_r2_powered',  0.2),
        makeRobot( 8, -8, '○', 'l7_r3_powered', -0.1),
    ];

    // ── Power cells (3, matching symbols) ──
    // Cell △: behind crates at south end (physics interaction needed)
    // Cell ◆: on a shelf east wall
    // Cell ○: in a locked box (code 312 from a label on Robot 3)

    const cellDefs = [
        { id: 'cell_tri',     pos: [-9, 0.5, 10], symbol: '△', color: 0xff2d78, label: 'POWER CELL △' },
        { id: 'cell_diamond', pos: [11, 1.5, -4], symbol: '◆', color: 0x00f5ff, label: 'POWER CELL ◆' },
    ];

    cellDefs.forEach(({ id, pos, symbol, color, label }) => {
        if (engine.hasItem(id)) return;
        const cMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.4, 10),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 })
        );
        cMesh.position.set(...pos);
        lm._addMesh(engine, cMesh);
        engine.interactableObjects.push({
            mesh: cMesh,
            label: `[E] PICK UP ${label}`,
            onInteract: () => {
                engine.scene.remove(cMesh);
                const idx = engine.interactableObjects.findIndex(o => o.mesh === cMesh);
                if (idx > -1) engine.interactableObjects.splice(idx, 1);
                engine.addItem(id);
                engine.playSuccess();
                engine.showSubtitle(`Picked up [${label}].`);
            }
        });
    });

    // Third cell (○) in a box with code 312
    const lockedBox = lm._box(engine, 0, 0.5, 10, 0.8, 0.8, 0.8, 0x222222);
    engine.interactableObjects.push({
        mesh: lockedBox.mesh,
        label: '[E] LOCKED BOX',
        onInteract: () => {
            if (engine.hasItem('cell_circle')) { engine.showSubtitle('Box already opened.'); return; }
            if (gd.l7_boxOpen) { engine.showSubtitle('Box open. Cell taken.'); return; }
            engine.openTerminal('BOX COMBINATION — 3 DIGITS', 3, '312', () => {
                gd.l7_boxOpen = true; engine.saveGame();
                engine.showSubtitle('Box unlocked. POWER CELL ○ inside.');
                const cell3 = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.12, 0.12, 0.4, 10),
                    new THREE.MeshStandardMaterial({ color: 0x39ff14, emissive: 0x39ff14, emissiveIntensity: 1.5 })
                );
                cell3.position.set(0, 1.2, 10);
                engine.scene.add(cell3);
                lm.levelMeshes.push(cell3);
                engine.interactableObjects.push({
                    mesh: cell3,
                    label: '[E] PICK UP POWER CELL ○',
                    onInteract: () => {
                        engine.scene.remove(cell3);
                        const idx = engine.interactableObjects.findIndex(o => o.mesh === cell3);
                        if (idx > -1) engine.interactableObjects.splice(idx, 1);
                        engine.addItem('cell_circle');
                        engine.playSuccess();
                        engine.showSubtitle('Picked up [POWER CELL ○].');
                    }
                });
            });
        }
    });

    // Clue for box code: serial number on Robot 3
    engine.interactableObjects.push({
        mesh: robots[2].torso,
        label: '[E] INSPECT ROBOT',
        onInteract: () => engine.openInspection('ROBOT ARM — UNIT 3',
            'Model: MERIDIAN ARM-7\nSymbol: ○\nPower Socket: EMPTY\n\nSerial Number: MRD-312-07C\n\nNote: "Locked supply box combination = first 3 digits of serial."'
        )
    });

    // Allow inspecting other robots too
    engine.interactableObjects.push({
        mesh: robots[0].torso,
        label: '[E] INSPECT ROBOT',
        onInteract: () => engine.openInspection('ROBOT ARM — UNIT 1',
            'Model: MERIDIAN ARM-5\nSymbol: △\nPower Socket: EMPTY\n\nStatus: STANDBY — Awaiting power input.'
        )
    });
    engine.interactableObjects.push({
        mesh: robots[1].torso,
        label: '[E] INSPECT ROBOT',
        onInteract: () => engine.openInspection('ROBOT ARM — UNIT 2',
            'Model: MERIDIAN ARM-6\nSymbol: ◆\nPower Socket: EMPTY\n\nStatus: STANDBY — Power cell required.\n\nNote on casing: "Charge cells ◆ on east shelf."'
        )
    });

    // ── Robot power sockets (use correct cell on matching robot) ──
    const cellMap = { '△': 'cell_tri', '◆': 'cell_diamond', '○': 'cell_circle' };
    const robotFlagMap = { '△': 'l7_r1_powered', '◆': 'l7_r2_powered', '○': 'l7_r3_powered' };

    // Power socket interactables
    robots.forEach((robot, i) => {
        const socketMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8),
            new THREE.MeshStandardMaterial({ color: 0x111111, emissive: gd[robotFlagMap[robot.symbol]] ? 0x39ff14 : 0xff2d78, emissiveIntensity: 2 })
        );
        const baseX = [-8, 0, 8][i];
        socketMesh.position.set(baseX, 0.62, -8 + 0.4);
        socketMesh.rotation.x = Math.PI / 2;
        lm._addMesh(engine, socketMesh);

        engine.interactableObjects.push({
            mesh: socketMesh,
            label: `[E] INSERT CELL (${robot.symbol})`,
            onInteract: () => {
                const flag = robotFlagMap[robot.symbol];
                if (gd[flag]) { engine.showSubtitle(`Robot ${robot.symbol} already powered.`); return; }
                const requiredItem = cellMap[robot.symbol];
                if (engine.hasItem(requiredItem)) {
                    engine.removeItem(requiredItem);
                    gd[flag] = true;
                    engine.saveGame();
                    robot.sigMat.emissiveIntensity = 3;
                    socketMesh.material.emissive.setHex(0x39ff14);
                    engine.playSuccess();
                    engine.showSubtitle(`Robot ${robot.symbol} powered. Systems online.`);

                    // Check if all 3 powered
                    if (gd.l7_r1_powered && gd.l7_r2_powered && gd.l7_r3_powered) {
                        gd.l7_dataRouted = true; engine.saveGame();
                        engine.showSubtitle('AI-VEGA: All units online. Exit path clear. Impressive.');
                        // Remove debris block
                        engine.world.removeBody(debrisBody);
                        engine.scene.remove(debrisMesh);
                        engine.playHeavyDoor();
                        setTimeout(() => engine.showSubtitle('Path to exit is now clear.'), 3000);
                    }
                } else {
                    engine.playError();
                    engine.showSubtitle(`SOCKET: Requires matching POWER CELL (${robot.symbol}).`);
                }
            }
        });
    });

    // ── Debris block (blocks exit, removed when all robots powered) ──
    const { mesh: debrisMesh, body: debrisBody } = lm._box(engine, 0, 1.5, -13.5, 6, 3, 0.8, 0x333322);

    // ── Physics crates blocking cell △ ──
    [-11, -9.5].forEach((x, i) => {
        lm._box(engine, x, 0.6, 10, 1, 1, 1, 0x443322, null, 4);
    });

    // ── Exit area (north) ──
    const exitTrigger = new CANNON.Body({ isTrigger: true });
    exitTrigger.addShape(new CANNON.Box(new CANNON.Vec3(3, 2.5, 0.5)));
    exitTrigger.position.set(0, 2, -14.5);
    lm._addBody(engine, exitTrigger);
    exitTrigger.addEventListener('collide', e => {
        if (e.body === engine.playerBody && gd.l7_dataRouted && !gd.l7_levelComplete) {
            gd.l7_levelComplete = true; engine.saveGame();
            engine.triggerLevelComplete(7, 'ROBOTICS LABORATORY',
                '  Robots Powered : 3 / 3\n  Physics Used   : YES\n  Secrets Found  : 0 / 1'
            );
        }
    });

    // ── Lighting ──
    const ambL = new THREE.AmbientLight(0xffffff, 0.1);
    lm._addMesh(engine, ambL);
    lm._light(engine, 0x00f5ff, 2.5, 20, 0, 6, 0);
    lm._light(engine, 0xff2d78, 1.5, 12, -8, 4, -8);
    lm._light(engine, 0x00f5ff, 1.5, 12,  0, 4, -8);
    lm._light(engine, 0x39ff14, 1.5, 12,  8, 4, -8);

    let robotPhase = 0;
    lm.activeUpdateLoop = (delta) => {
        robotPhase += delta;
        // Animate powered robots — arms slowly move
        if (gd.l7_r1_powered) robots[0].torso.rotation.y += delta * 0.3;
        if (gd.l7_r2_powered) robots[1].torso.rotation.y -= delta * 0.4;
        if (gd.l7_r3_powered) robots[2].torso.rotation.y += delta * 0.2;
    };

    // ── AI Dialogue ──
    [
        { delay: 2000,  text: 'AI-VEGA: The robotics bay. I designed every unit in this room.' },
        { delay: 10000, text: 'AI-VEGA: The power cells are... colour-coded. I\'m told that helps humans.' },
        { delay: 30000, text: 'AI-VEGA: Each robot requires a specific cell type. The symbols are not arbitrary.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));
}

// ══════════════════════════════════════════════════════════════
//  LEVEL 8 — QUANTUM RESEARCH LAB
//  Puzzle type: Number / Mathematical + Environmental
//  A high-tech quantum lab. The player must stabilise a reactor
//  by reading energy readouts on 4 displays and calculating the
//  missing value in a number sequence, then entering it.
//  Additionally: a mirror/reflection puzzle to activate a laser
//  that opens the exit.
// ══════════════════════════════════════════════════════════════
export function buildLevel8(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(8, 'QUANTUM RESEARCH LAB',
        'Stabilise the quantum reactor by solving the energy sequence, then align the mirrors.');

    engine.playerBody.position.set(0, 3, 10);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Room: octagonal-feel 20×20 ──
    lm._floor(engine, 0, 0x050518, 28);
    lm._box(engine, 0, 8, 0, 28, 0.2, 28, 0x050518);

    lm._box(engine, 0,   4, -12, 24, 8, 0.3, 0x0a0a22);
    lm._box(engine, 0,   4,  12, 24, 8, 0.3, 0x0a0a22);
    lm._box(engine, -12, 4,   0, 0.3, 8, 24, 0x0a0a22);
    lm._box(engine, 12,  4,   0, 0.3, 8, 24, 0x0a0a22);

    // ── Reactor core (central, tall, glowing) ──
    const reactorMat = new THREE.MeshStandardMaterial({
        color: gd.l8_reactorStable ? 0x00f5ff : 0xff2d78,
        emissive: gd.l8_reactorStable ? 0x00f5ff : 0xff2d78,
        emissiveIntensity: 2.5, metalness: 0.8
    });
    const reactorMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4.5, 16), reactorMat);
    reactorMesh.position.set(0, 2.25, 0);
    lm._addMesh(engine, reactorMesh);
    const reactorBody = new CANNON.Body({ mass: 0 });
    reactorBody.addShape(new CANNON.Cylinder(1.2, 1.5, 4.5, 12));
    reactorBody.position.copy(reactorMesh.position);
    lm._addBody(engine, reactorBody);

    // Reactor rings (animated)
    const ringMat = new THREE.MeshStandardMaterial({
        color: gd.l8_reactorStable ? 0x00f5ff : 0xff2d78,
        emissive: gd.l8_reactorStable ? 0x00f5ff : 0xff2d78,
        emissiveIntensity: 3.5
    });
    const rings = [0, 1, 2].map(i => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.8 + i * 0.3, 0.05, 8, 32), ringMat.clone());
        r.position.set(0, 1 + i * 1.2, 0);
        lm._addMesh(engine, r);
        return r;
    });

    // ── Energy readout displays (4 around the reactor) ──
    // Sequence: 3, 6, 12, 24, ???
    // Rule: multiply by 2 each time. Answer = 48
    // Display 1 shows: 3
    // Display 2 shows: 6
    // Display 3 shows: 12
    // Display 4 shows: 24
    // Input terminal: enter the missing value
    const readouts = [
        { pos: [-5, 2, -3], rot: Math.PI/4,  value: '3',  label: 'ENERGY MONITOR A' },
        { pos: [ 5, 2, -3], rot: -Math.PI/4, value: '6',  label: 'ENERGY MONITOR B' },
        { pos: [ 5, 2,  3], rot: -Math.PI*3/4, value: '12', label: 'ENERGY MONITOR C' },
        { pos: [-5, 2,  3], rot: Math.PI*3/4,  value: '24', label: 'ENERGY MONITOR D' },
    ];

    readouts.forEach(({ pos, rot, value, label }) => {
        const panelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x111133, metalness: 0.9 }));
        panelMesh.position.set(...pos);
        panelMesh.rotation.y = rot;
        lm._addMesh(engine, panelMesh);

        const tex = lm._canvasLabel(value, 128, 128, 'bold 64px Orbitron', '#00ddff', '#030318');
        const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7),
            new THREE.MeshBasicMaterial({ map: tex }));
        screenMesh.position.set(...pos);
        screenMesh.rotation.y = rot;
        lm._addMesh(engine, screenMesh);

        engine.interactableObjects.push({
            mesh: panelMesh,
            label: '[E] READ MONITOR',
            onInteract: () => engine.openInspection(label,
                `Current energy reading: ${value} MW\n\nThis is one of four sequential readings from the quantum reactor.\n\nNote: "The values follow a mathematical pattern. Determine the next value to stabilise the system."`
            )
        });
    });

    // ── Input terminal ──
    const inputTermMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x0a0a22, metalness: 0.9 }));
    inputTermMesh.position.set(0, 1, -11.4);
    lm._addMesh(engine, inputTermMesh);
    const itBody = new CANNON.Body({ mass: 0 });
    itBody.addShape(new CANNON.Box(new CANNON.Vec3(0.75, 1, 0.3)));
    itBody.position.copy(inputTermMesh.position);
    lm._addBody(engine, itBody);

    const termTex = lm._canvasLabel(
        gd.l8_reactorStable ? 'STABLE' : 'REACTOR\nUNSTABLE',
        256, 128, 'bold 24px monospace',
        gd.l8_reactorStable ? '#39ff14' : '#ff2d78', '#030318'
    );
    const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9),
        new THREE.MeshBasicMaterial({ map: termTex }));
    termScreen.position.set(0, 1.6, -11.1);
    lm._addMesh(engine, termScreen);

    engine.interactableObjects.push({
        mesh: inputTermMesh,
        label: '[E] REACTOR CONTROL',
        onInteract: () => {
            if (gd.l8_reactorStable) {
                engine.showSubtitle('REACTOR: Already stabilised. Proceed to exit.');
            } else {
                engine.openTerminal('ENTER NEXT SEQUENCE VALUE', 2, '48', () => {
                    gd.l8_reactorStable = true;
                    engine.saveGame();
                    engine.showSubtitle('REACTOR: Sequence accepted. Core stabilised. Exit available.');
                    reactorMat.color.setHex(0x00f5ff);
                    reactorMat.emissive.setHex(0x00f5ff);
                    ringMat.color.setHex(0x00f5ff);
                    rings.forEach(r => { r.material.color.setHex(0x00f5ff); r.material.emissive.setHex(0x00f5ff); });
                    engine.playHeavyDoor();
                    engine.world.removeBody(exitDoorBody);
                    exitDoorMat.color.setHex(0x002200);
                });
            }
        }
    });

    // ── Mirror puzzle (bonus puzzle for extra-credit feel) ──
    // 2 mirror panels the player can rotate (left/right arrow when looking at them).
    // When aligned, a laser beam activates a secret door.
    // This is purely visual/exploratory — player finds it as a hidden bonus.
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xaaccff, metalness: 1, roughness: 0, envMapIntensity: 1 });
    const mirror1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.8), mirrorMat.clone());
    mirror1.position.set(-7, 1.5, -7);
    mirror1.rotation.y = Math.PI / 4;
    lm._addMesh(engine, mirror1);

    const mirror2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.8), mirrorMat.clone());
    mirror2.position.set(7, 1.5, -7);
    mirror2.rotation.y = -Math.PI / 4;
    lm._addMesh(engine, mirror2);

    engine.interactableObjects.push({
        mesh: mirror1,
        label: '[E] INSPECT MIRROR',
        onInteract: () => engine.openInspection('QUANTUM MIRROR ARRAY',
            'A precision optical mirror used in quantum entanglement experiments.\n\nIt appears to be part of a larger alignment system.\n\nNote on edge: "Mirror array must be aligned to activate auxiliary systems. See lab diagram on east wall."'
        )
    });
    engine.interactableObjects.push({
        mesh: mirror2,
        label: '[E] INSPECT MIRROR',
        onInteract: () => engine.openInspection('QUANTUM MIRROR ARRAY',
            'Secondary mirror. Currently in standby configuration.\n\nWhen both mirrors are correctly positioned and the laser is active, the entanglement field stabilises.'
        )
    });

    // ── Exit door ──
    const exitDoorMat = new THREE.MeshStandardMaterial({
        color: gd.l8_reactorStable ? 0x002200 : 0x1a1a22, metalness: 0.9
    });
    const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 0.3), exitDoorMat);
    exitDoor.position.set(0, 2.5, -11.85);
    lm._addMesh(engine, exitDoor);
    const exitDoorBody = new CANNON.Body({ mass: 0 });
    exitDoorBody.addShape(new CANNON.Box(new CANNON.Vec3(1.5, 2.5, 0.15)));
    exitDoorBody.position.copy(exitDoor.position);
    if (!gd.l8_reactorStable) lm._addBody(engine, exitDoorBody);

    const exitTrigger = new CANNON.Body({ isTrigger: true });
    exitTrigger.addShape(new CANNON.Box(new CANNON.Vec3(1.5, 2.5, 0.5)));
    exitTrigger.position.set(0, 2.5, -13);
    lm._addBody(engine, exitTrigger);
    exitTrigger.addEventListener('collide', e => {
        if (e.body === engine.playerBody && gd.l8_reactorStable && !gd.l8_levelComplete) {
            gd.l8_levelComplete = true; engine.saveGame();
            engine.triggerLevelComplete(8, 'QUANTUM RESEARCH LAB',
                '  Sequence Solved : YES (3→6→12→24→48)\n  Reactor Stable  : YES\n  Secrets Found   : 0 / 1'
            );
        }
    });

    // ── Lighting ──
    const ambL = new THREE.AmbientLight(0xffffff, 0.1);
    lm._addMesh(engine, ambL);
    lm._light(engine, 0x00f5ff, 4, 18, 0, 5, 0);  // Reactor glow
    lm._light(engine, 0xbf5fff, 2, 15, -8, 3, 0);
    lm._light(engine, 0xbf5fff, 2, 15,  8, 3, 0);
    lm._light(engine, 0x00f5ff, 1.5, 12, 0, 4, -10);

    let reactorPhase = 0;
    lm.activeUpdateLoop = (delta) => {
        reactorPhase += delta;
        rings.forEach((r, i) => {
            r.rotation.y += delta * (0.5 + i * 0.3) * (gd.l8_reactorStable ? 1.5 : 0.3);
            r.rotation.x = Math.sin(reactorPhase * 0.5 + i) * 0.2;
        });
        reactorMesh.rotation.y += delta * 0.1;
    };

    // ── AI Dialogue ──
    [
        { delay: 2000,  text: 'AI-VEGA: The quantum research lab. The reactor is... unstable.' },
        { delay: 8000,  text: 'AI-VEGA: Energy readings are displayed around the core. Observe carefully.' },
        { delay: 25000, text: 'AI-VEGA: Mathematics, not guesswork. The sequence is consistent.' },
        { delay: 50000, text: 'AI-VEGA: Each value is exactly double the previous. Consider the implications.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));
}

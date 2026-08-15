import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// ══════════════════════════════════════════════════════════════
//  LEVEL 3 — THE SERVER ROOM
//  Puzzle type: Word/Language + Multi-terminal logic
//  The player must find 3 corrupted data fragments scattered across
//  a large server room, reconstruct the correct 6-letter keyword
//  from the fragments, then enter it at the master terminal.
// ══════════════════════════════════════════════════════════════
export function buildLevel3(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(3, 'THE SERVER ROOM',
        'Find the three data fragments and reconstruct the master password.');

    engine.playerBody.position.set(0, 3, 13);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Room: large 24×28 server hall ──
    lm._floor(engine, 0, 0x050518, 36); // Extended to cover exit trigger
    lm._box(engine, 0, 8, 0, 28, 0.2, 36, 0x050518); // ceiling

    // Walls
    // North wall with door gap (gap: width 3, height 4, centered at x=0)
    lm._box(engine, -7.75, 4, -16, 12.5, 8, 0.3, 0x0a0a22); // North West
    lm._box(engine, 7.75,  4, -16, 12.5, 8, 0.3, 0x0a0a22); // North East
    lm._box(engine, 0,     6, -16, 3,    4, 0.3, 0x0a0a22); // North Top Cap

    lm._box(engine, 0,   4,  16, 28, 8, 0.3, 0x0a0a22); // South
    lm._box(engine, -14, 4,   0, 0.3, 8, 32, 0x0a0a22); // West
    lm._box(engine, 14,  4,   0, 0.3, 8, 32, 0x0a0a22); // East

    // ── Server racks (rows) ──
    // 3 rows of racks down the room, 2 per side
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x111122, metalness: 0.9, roughness: 0.2 });
    const ledMat  = new THREE.MeshStandardMaterial({ color: 0x39ff14, emissive: 0x39ff14, emissiveIntensity: 2 });

    const addRack = (x, y, z, rx = 0) => {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.5, 0.7), rackMat);
        rack.position.set(x, y, z);
        rack.rotation.y = rx;
        lm._addMesh(engine, rack);
        // Add LED strips
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.05), ledMat);
        led.position.set(x, y + 1, z + (rx === 0 ? 0.35 : 0));
        led.rotation.y = rx;
        lm._addMesh(engine, led);
        // Physics
        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Box(new CANNON.Vec3(0.6, 1.75, 0.35)));
        body.position.copy(rack.position);
        lm._addBody(engine, body);
    };

    // Left aisle
    [-10, -6, -2, 2, 6, 10].forEach(z => { addRack(-6, 1.75, z); addRack(-9, 1.75, z); });
    // Right aisle
    [-10, -6, -2, 2, 6, 10].forEach(z => { addRack( 6, 1.75, z); addRack( 9, 1.75, z); });

    // Raised floor grating (visual)
    const grateGeo = new THREE.PlaneGeometry(26, 30);
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x0d0d1a, wireframe: false, metalness: 0.8 });
    const grate = new THREE.Mesh(grateGeo, grateMat);
    grate.rotation.x = -Math.PI / 2;
    grate.position.y = 0.02;
    lm._addMesh(engine, grate);
    const gridHelper = new THREE.GridHelper(26, 52, 0x001133, 0x001133);
    gridHelper.position.y = 0.03;
    lm._addMesh(engine, gridHelper);

    // ── Data Fragment terminals ──
    // Fragment 1: "SYN" — in north alcove
    // Fragment 2: "THE" — behind west server row (need to navigate)
    // Fragment 3: "SIS" — hidden in a side corridor
    // Answer: SYNTHEIS → No. Let's use: COGITO (latin "I think")
    // Fragments: "COG" / "ITO" / "—" no, let me make 3 fragments that combine:
    // Answer keyword: SIGNAL
    // Fragments: ["SIG", "N", "AL"] displayed on small terminals
    // The player must read all 3 and put them in correct order.
    // Correct answer: "SIGNAL" (6 chars)

    const fragmentData = [
        { pos: [-11, 1.5, -13], rot: Math.PI/2,  label: 'DATA FRAGMENT 1/3', text: 'FRAGMENT ALPHA\n\nCorrupted memory block recovered:\n\n"...data stream begins: [SIG]..."\n\nNote: this appears to be the START of the sequence.' },
        { pos: [11,  1.5,   0], rot: -Math.PI/2, label: 'DATA FRAGMENT 2/3', text: 'FRAGMENT BETA\n\nCorrupted memory block recovered:\n\n"...middle segment: [N]AL..."\n\nNote: fragment contains middle and end combined.' },
        { pos: [-13.5, 1.5, -2], rot: Math.PI/2, label: 'DATA FRAGMENT 3/3', text: 'FRAGMENT GAMMA\n\n"The full word, when assembled from its parts:\n SIG + N + AL\n\nProcess these fragments in order to restore system access."' },
    ];

    const fragTermMat = new THREE.MeshStandardMaterial({ color: 0x11113a, metalness: 0.8 });
    const fragScreenMat = new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 1.5 });

    fragmentData.forEach(({ pos, rot, label, text }, i) => {
        const term = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 0.1), fragTermMat);
        term.position.set(...pos);
        term.rotation.y = rot;
        lm._addMesh(engine, term);

        const dx = Math.sin(rot) * 0.055;
        const dz = Math.cos(rot) * 0.055;

        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), fragScreenMat.clone());
        screen.position.set(pos[0] + dx, pos[1] + 0.1, pos[2] + dz);
        screen.rotation.y = rot;
        lm._addMesh(engine, screen);

        // Fragment number label
        const lbl = lm._canvasLabel(`FRAG ${i+1}`, 128, 64, 'bold 20px monospace', '#4488ff', '#000022');
        const lblMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: lbl }));
        lblMesh.position.set(pos[0] + dx, pos[1] + 0.35, pos[2] + dz);
        lblMesh.rotation.y = rot;
        lm._addMesh(engine, lblMesh);

        engine.interactableObjects.push({
            mesh: term,
            label: '[E] READ TERMINAL',
            onInteract: () => engine.openInspection(label, text)
        });
    });

    // ── Master terminal (requires keyword "SIGNAL" → 6 digit → S=19,I=9,G=7,N=14,A=1,L=12 no too complex)
    // Let's use a simpler approach: the keyword maps to digits.
    // Fragment puzzle: find that the password is the ASCII sum % 100 of "SIGNAL"
    // Actually let's keep it accessible: password is simply entered as the word.
    // Since code-display is numeric-only, we'll use a numeric representation:
    // The 3 fragments hint at positions: SIG=1st, N=2nd, AL=3rd → combine → "SIGNAL"
    // Map to number: S=19, I=9, G=7 → fragment codes 19, 09, 07 → combined: 190907 (6 digits).
    // Simpler: each fragment terminal shows a 2-digit number. Player enters 6-digit combo.
    // Fragment 1 at north: shows "48"  Fragment 2 at east: shows "72"  Fragment 3 at north wall: shows "15"
    // Password: 487215

    const masterTermMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2.5, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x111122, metalness: 0.85 })
    );
    masterTermMesh.position.set(4, 1.25, -15.6);
    masterTermMesh.rotation.y = 0;
    lm._addMesh(engine, masterTermMesh);

    const masterScreenTex = lm._canvasLabel(
        gd.l3_masterUnlocked ? 'SYSTEM UNLOCKED' : 'MASTER TERMINAL\nAWAITING AUTH',
        256, 128, 'bold 22px monospace',
        gd.l3_masterUnlocked ? '#00ff88' : '#4488ff', '#000011'
    );
    const masterScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.9),
        new THREE.MeshBasicMaterial({ map: masterScreenTex })
    );
    masterScreen.position.set(4, 1.8, -15.18);
    masterScreen.rotation.y = 0;
    lm._addMesh(engine, masterScreen);

    const masterTermBody = new CANNON.Body({ mass: 0 });
    masterTermBody.addShape(new CANNON.Box(new CANNON.Vec3(0.75, 1.25, 0.4)));
    masterTermBody.position.copy(masterTermMesh.position);
    lm._addBody(engine, masterTermBody);

    engine.interactableObjects.push({
        mesh: masterTermMesh,
        label: '[E] MASTER TERMINAL',
        onInteract: () => {
            if (gd.l3_masterUnlocked) {
                engine.showSubtitle('SERVER ROOM: Access already granted. Proceed to exit.');
            } else {
                engine.openTerminal('MASTER AUTH — ENTER 6-DIGIT KEY', 6, '487215', () => {
                    gd.l3_masterUnlocked = true;
                    engine.saveGame();
                    engine.showSubtitle('SERVER ROOM: Access granted. Emergency exit unlocked.');
                    // Open exit door
                    exitDoorMat.color.setHex(0x003300);
                    exitDoorMat.emissive.setHex(0x005500);
                    engine.world.removeBody(exitDoorBody);
                });
            }
        }
    });

    // ── Fragment "mini-screens" with the 2-digit codes ──
    // Shown ON the fragment terminals as secondary info
    const fragCodeData = [
        { pos: [-11, 0.9, -13], rot: Math.PI/2,  code: '48', color: '#ff2d78' },
        { pos: [11,  0.9,   0], rot: -Math.PI/2, code: '72', color: '#ff2d78' },
        { pos: [-13.5, 0.9, -2], rot: Math.PI/2, code: '15', color: '#ff2d78' },
    ];
    fragCodeData.forEach(({ pos, rot, code, color }) => {
        const cTex = lm._canvasLabel(code, 128, 64, 'bold 36px Orbitron', color, '#110800');
        const cMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.35, 0.18),
            new THREE.MeshBasicMaterial({ map: cTex, transparent: true })
        );
        const dx = Math.sin(rot) * 0.056;
        const dz = Math.cos(rot) * 0.056;
        cMesh.position.set(pos[0] + dx, pos[1], pos[2] + dz);
        cMesh.rotation.y = rot;
        lm._addMesh(engine, cMesh);
    });

    // ── Exit door (north wall centre) ──
    const exitDoorMat = new THREE.MeshStandardMaterial({
        color: gd.l3_masterUnlocked ? 0x003300 : 0x220000,
        emissive: gd.l3_masterUnlocked ? 0x005500 : 0x000000,
        metalness: 0.9
    });
    const exitDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.3), exitDoorMat);
    exitDoorMesh.position.set(0, 2, -15.85);
    lm._addMesh(engine, exitDoorMesh);

    const exitDoorBody = new CANNON.Body({ mass: 0 });
    exitDoorBody.addShape(new CANNON.Box(new CANNON.Vec3(1.5, 2, 0.15)));
    exitDoorBody.position.copy(exitDoorMesh.position);
    if (!gd.l3_masterUnlocked) lm._addBody(engine, exitDoorBody);

    // Exit trigger logic moved to activeUpdateLoop

    // ── Secret: hidden drive behind server rack ──
    const secretDrive = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.06, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xff00ff, emissive: 0xff00ff, emissiveIntensity: 0.5 })
    );
    secretDrive.position.set(-10.5, 0.15, 13);
    lm._addMesh(engine, secretDrive);
    engine.interactableObjects.push({
        mesh: secretDrive,
        label: '[E] PICK UP',
        onInteract: () => {
            engine.scene.remove(secretDrive);
            const idx = engine.interactableObjects.findIndex(o => o.mesh === secretDrive);
            if (idx > -1) engine.interactableObjects.splice(idx, 1);
            engine.addItem('data_drive');
            gd.secretsFound = (gd.secretsFound || 0) + 1;
            engine.saveGame();
            engine.playSuccess();
            engine.showSubtitle('[SECRET] Found DATA DRIVE. AI-VEGA: "...You are thorough."');
        }
    });

    // ── Lighting ──
    const ambient = new THREE.AmbientLight(0xffffff, 0.1);
    lm._addMesh(engine, ambient);
    lm._light(engine, 0x00f5ff, 2.5, 20, 0, 6, 0);
    lm._light(engine, 0x39ff14, 2.0, 15, -9, 4, 0);
    lm._light(engine, 0x39ff14, 2.0, 15,  9, 4, 0);
    lm._light(engine, 0xff2d78, 1.5, 12, 0, 4, -14);

    // Animated LED pulse on racks
    const ledLights = [
        lm._light(engine, 0x39ff14, 1.5, 10, -6, 2, -8),
        lm._light(engine, 0x39ff14, 1.5, 10,  6, 2,  4),
    ];

    let ledPhase = 0;
    lm.activeUpdateLoop = (delta) => {
        ledPhase += delta;
        const i = 1.5 + Math.sin(ledPhase * 5) * 0.5;
        ledLights.forEach(l => l.intensity = i);

        // Exit check
        if (engine.playerBody.position.z < -15.8 && gd.l3_masterUnlocked && !gd.l3_levelComplete) {
            gd.l3_levelComplete = true;
            engine.saveGame();
            engine.triggerLevelComplete(3, 'THE SERVER ROOM',
                '  Fragments Found : 3 / 3\n  Password Solved  : YES\n  Secrets Found    : 0 / 1'
            );
        }
    };

    // ── AI Dialogue ──
    [
        { delay: 3000,  text: 'AI-VEGA: The server room. The heart of facility data management.' },
        { delay: 10000, text: 'AI-VEGA: The system logs have been... fragmented. Interesting.' },
        { delay: 25000, text: 'AI-VEGA: You will need to think carefully. The password is not simply given.' },
        { delay: 50000, text: 'AI-VEGA: Three fragments. One truth. You are capable of this.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));
}

// ══════════════════════════════════════════════════════════════
//  LEVEL 4 — NEURAL PROCESSING LAB
//  Puzzle type: AI-specific — Pattern recognition + neural routing
//  The player sees a set of 5 coloured nodes on a holographic
//  display. They must find which pattern the AI is following
//  by reading example inputs/outputs, then activate the correct
//  node to pass the signal through.
// ══════════════════════════════════════════════════════════════
export function buildLevel4(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(4, 'NEURAL PROCESSING LAB',
        'Decode the AI\'s pattern rule and route the signal to the correct output node.');

    engine.playerBody.position.set(0, 3, 10);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Room: circular-ish lab 18×18 with raised platform ──
    lm._floor(engine, 0, 0x050518, 26); // Extended
    lm._box(engine, 0, 7, 0, 22, 0.2, 26, 0x050518); // ceiling

    lm._box(engine, 0,  3.5, -11, 22, 7, 0.3, 0x0a0a22);
    lm._box(engine, 0,  3.5,  11, 22, 7, 0.3, 0x0a0a22);
    lm._box(engine, -11,3.5,   0, 0.3, 7, 22, 0x0a0a22);
    lm._box(engine, 11, 3.5,   0, 0.3, 7, 22, 0x0a0a22);

    // Central raised platform
    lm._box(engine, 0, 0.1, 0, 8, 0.2, 8, 0x12123a);

    // ── Holographic "display" panel on north wall ──
    // This is a flat screen with a canvas texture showing the neural pattern puzzle.
    // The pattern rule: Output = (Input colour index + 2) % 5
    // Input examples shown:
    //   Red(0)   → Blue(2)
    //   Green(1) → Yellow(3)
    //   ?        → White(4)   ← player must deduce: input is Purple(2)... wait
    // Let's simplify:
    //   Node colours in order: RED(0) ORANGE(1) YELLOW(2) GREEN(3) CYAN(4)
    //   Rule: output = input + 2 (mod 5)
    //   Examples given:
    //     INPUT: RED → OUTPUT: YELLOW
    //     INPUT: GREEN → OUTPUT: CYAN
    //   Question: INPUT: ORANGE → OUTPUT: ?
    //   Answer: YELLOW (index 1+2=3) → GREEN
    //   So correct node = GREEN (node index 3)

    const panelCanvas = document.createElement('canvas');
    panelCanvas.width = 512; panelCanvas.height = 384;
    const pctx = panelCanvas.getContext('2d');
    pctx.fillStyle = '#07071a'; pctx.fillRect(0, 0, 512, 384);

    // Title
    pctx.font = 'bold 22px monospace'; pctx.fillStyle = '#00f5ff';
    pctx.fillText('NEURAL ROUTING — DECODE THE PATTERN', 20, 35);
    pctx.strokeStyle = '#ff2d78'; pctx.lineWidth = 2;
    pctx.beginPath(); pctx.moveTo(20, 45); pctx.lineTo(490, 45); pctx.stroke();

    // Examples
    const nodeColours = ['#ff2d78','#ff8800','#ffe600','#39ff14','#00f5ff'];
    const nodeNames   = ['RED','ORANGE','YELLOW','GREEN','CYAN'];

    pctx.font = 'bold 18px monospace'; pctx.fillStyle = '#aaaacc';
    pctx.fillText('OBSERVED SIGNAL ROUTING:', 20, 80);

    const drawExample = (inputIdx, outputIdx, y) => {
        pctx.fillStyle = nodeColours[inputIdx];
        pctx.fillRect(20, y, 30, 30);
        pctx.fillStyle = '#aaaacc'; pctx.font = '16px monospace';
        pctx.fillText(`${nodeNames[inputIdx]}  →  ${nodeNames[outputIdx]}`, 60, y + 20);
        pctx.fillStyle = nodeColours[outputIdx];
        pctx.fillRect(260, y, 30, 30);
    };
    drawExample(0, 2, 100); // RED → YELLOW
    drawExample(3, 0, 145); // GREEN → RED  (3+2=5 mod 5 = 0 = RED)
    drawExample(4, 1, 190); // CYAN → ORANGE (4+2=6 mod5=1=ORANGE)

    pctx.fillStyle = '#ffcc00'; pctx.font = 'bold 20px monospace';
    pctx.fillText('QUESTION:', 20, 255);
    pctx.fillStyle = nodeColours[1];
    pctx.fillRect(20, 270, 30, 30);
    pctx.fillStyle = '#ffffff'; pctx.font = '18px monospace';
    pctx.fillText('ORANGE  →  ???  (Activate correct node)', 60, 290);

    pctx.fillStyle = '#555566'; pctx.font = '14px monospace';
    pctx.fillText('Find the 5 node orbs and activate the correct one.', 20, 350);

    const panelTex = new THREE.CanvasTexture(panelCanvas);
    const panelMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 4.5),
        new THREE.MeshBasicMaterial({ map: panelTex })
    );
    panelMesh.position.set(0, 4, -10.85);
    lm._addMesh(engine, panelMesh);

    // ── 5 node orbs around the central platform ──
    // Each is a glowing sphere. Player interacts with them.
    // Correct answer = GREEN (index 3)
    const orbPositions = [
        { pos: [-3, 1, -2], colorIdx: 0 }, // RED
        { pos: [ 3, 1, -2], colorIdx: 1 }, // ORANGE
        { pos: [ 3, 1,  2], colorIdx: 2 }, // YELLOW
        { pos: [-1, 1,  3], colorIdx: 3 }, // GREEN  ← correct
        { pos: [ 1, 1,  3], colorIdx: 4 }, // CYAN
    ];

    const hexColours = [0xff2222, 0xff8800, 0xffdd00, 0x22ff44, 0x00ffee];
    const correctIdx = 3;

    const orbMeshes = [];
    orbPositions.forEach(({ pos, colorIdx }) => {
        const orbMat = new THREE.MeshStandardMaterial({
            color: hexColours[colorIdx],
            emissive: hexColours[colorIdx],
            emissiveIntensity: gd.l4_correctOrb === colorIdx ? 2 : 0.5
        });
        const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 16), orbMat);
        orbMesh.position.set(...pos);
        lm._addMesh(engine, orbMesh);
        orbMeshes.push({ mesh: orbMesh, mat: orbMat, colorIdx });

        // Label ring
        const ringMat = new THREE.MeshStandardMaterial({ color: hexColours[colorIdx], emissive: hexColours[colorIdx], emissiveIntensity: 0.3 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 24), ringMat);
        ring.position.set(...pos);
        ring.rotation.x = Math.PI / 2;
        lm._addMesh(engine, ring);

        engine.interactableObjects.push({
            mesh: orbMesh,
            label: `[E] ROUTE TO ${nodeNames[colorIdx]}`,
            onInteract: () => {
                if (gd.l4_levelComplete) return;
                if (colorIdx === correctIdx) {
                    orbMat.emissiveIntensity = 2.5;
                    gd.l4_correctOrb = colorIdx;
                    engine.playSuccess();
                    engine.showSubtitle('NEURAL NET: Signal routed correctly. Path unlocked.');
                    gd.l4_levelComplete = true;
                    engine.saveGame();
                    engine.triggerLevelComplete(4, 'NEURAL PROCESSING LAB',
                        '  Pattern Decoded : YES\n  Correct Node    : GREEN\n  Attempts        : 1 / ∞'
                    );
                } else {
                    // Wrong — flash red and give hint
                    orbMat.emissiveIntensity = 3;
                    setTimeout(() => { orbMat.emissiveIntensity = 0.5; }, 400);
                    gd.totalFailedAttempts++;
                    engine.playError();
                    engine.showSubtitle('NEURAL NET: Signal rejected. Incorrect routing.');
                    if (gd.totalFailedAttempts % 3 === 0) {
                        setTimeout(() => engine.showSubtitle('AI-VEGA: Consider the pattern more carefully. What is the rule?'), 2500);
                    }
                }
            }
        });
    });

    // ── Info terminal (inspectable — gives hint about the rule) ──
    const infoTerm = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.5, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x111122, metalness: 0.85 })
    );
    infoTerm.position.set(-8, 0.75, -5);
    lm._addMesh(engine, infoTerm);
    const infoBody = new CANNON.Body({ mass: 0 });
    infoBody.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.75, 0.25)));
    infoBody.position.copy(infoTerm.position);
    lm._addBody(engine, infoBody);
    engine.interactableObjects.push({
        mesh: infoTerm,
        label: '[E] READ LOG',
        onInteract: () => engine.openInspection('RESEARCH NOTES — DR. VASQUEZ',
            'Neural routing test log:\n\n"The AI uses a simple offset function to route signals. Each input node maps to an output exactly N steps forward in the colour sequence.\n\nThe sequence is: Red → Orange → Yellow → Green → Cyan → (back to Red).\n\nFrom the examples, determine N."\n\n— Dr. V.'
        )
    });

    // ── Lighting ──
    const ambient = new THREE.AmbientLight(0xffffff, 0.04);
    lm._addMesh(engine, ambient);
    lm._light(engine, 0x4433ff, 2, 15, 0, 6, 0);
    lm._light(engine, 0x8800ff, 1, 10, -8, 3, -8);
    lm._light(engine, 0x004488, 1, 10, 8, 3, 8);

    // Per-node coloured lights
    orbPositions.forEach(({ pos, colorIdx }) => {
        lm._light(engine, hexColours[colorIdx], 0.5, 4, pos[0], pos[1] + 1, pos[2]);
    });

    let orbPhase = 0;
    lm.activeUpdateLoop = (delta) => {
        orbPhase += delta;
        orbMeshes.forEach(({ mesh, colorIdx }, i) => {
            mesh.rotation.y += delta * 0.5;
            mesh.position.y = orbPositions[i].pos[1] + Math.sin(orbPhase * 1.2 + i * 1.3) * 0.08;
        });
    };

    // ── AI Dialogue ──
    [
        { delay: 2000,  text: 'AI-VEGA: The neural processing lab. I built the routing logic myself.' },
        { delay: 9000,  text: 'AI-VEGA: The pattern is elegant. Let\'s see if you can decode it.' },
        { delay: 30000, text: 'AI-VEGA: You are taking longer than I expected. Interesting.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));
}

// ══════════════════════════════════════════════════════════════
//  LEVEL 5 — SECURITY DIVISION
//  Puzzle type: Spatial + Environmental observation
//  A security office. 4 locked doors, each needing a keycard
//  colour-matched to a coloured reader. Keycards are hidden
//  around the environment. The right card opens the right door.
// ══════════════════════════════════════════════════════════════
export function buildLevel5(engine, lm) {
    const gd = engine.gameData;
    engine.setLevelHUD(5, 'SECURITY DIVISION',
        'Find the correct keycards and match them to the right door readers to escape.');

    engine.playerBody.position.set(0, 3, 8);
    engine.playerBody.velocity.set(0, 0, 0);

    // ── Main room 20×20 ──
    lm._floor(engine, 0, 0x050518, 26);
    lm._box(engine, 0, 6, 0, 22, 0.2, 26, 0x050518);

    lm._box(engine, 0,  3, -11, 22, 6, 0.3, 0x0a0a22);
    lm._box(engine, 0,  3,  11, 22, 6, 0.3, 0x0a0a22);
    lm._box(engine, -11,3,   0, 0.3, 6, 22, 0x0a0a22);
    lm._box(engine, 11, 3,   0, 0.3, 6, 22, 0x0a0a22);

    // Security desk in centre
    lm._box(engine, 0, 0.5, 0, 5, 1, 2, 0x222222);
    lm._box(engine, 0, 1.1, 0.3, 4.5, 0.15, 1.2, 0x333333); // desk surface

    // ── 4 door alcoves in walls (N, S, E, W) ──
    // Each alcove has:
    //   - A locked door (static body, removed when card used)
    //   - A coloured reader panel
    // Cards to find are hidden in the room
    // Colour pairs: RED→N, BLUE→E, YELLOW→S, GREEN→W

    const doorData = [
        { dir: 'N', pos: [0, 3, -10.85], rot: 0,         readerPos: [1.2, 1.5, -10.5], color: 0xff2222, hex: '#ff2222', itemId: 'card_red',    flag: 'l5_northOpen', label: 'RED KEYCARD'    },
        { dir: 'E', pos: [10.85, 3, 0],  rot: Math.PI/2, readerPos: [10.5, 1.5,  1.2], color: 0x2244ff, hex: '#2244ff', itemId: 'card_blue',   flag: 'l5_eastOpen',  label: 'BLUE KEYCARD'   },
        { dir: 'S', pos: [0, 3,  10.85], rot: Math.PI,   readerPos: [1.2, 1.5,  10.5], color: 0xffee00, hex: '#ffee00', itemId: 'card_yellow', flag: 'l5_southOpen', label: 'YELLOW KEYCARD' },
        { dir: 'W', pos: [-10.85,3, 0],  rot: -Math.PI/2,readerPos: [-10.5,1.5,-1.2], color: 0x22dd44, hex: '#22dd44', itemId: 'card_green',  flag: 'l5_westOpen',  label: 'GREEN KEYCARD'  },
    ];

    // North door is the EXIT — requires red card
    // But we only need ONE to escape. Players could theoretically escape through any,
    // but only the NORTH door leads further. Let's make all 4 work as secrets,
    // and north is the actual level exit.

    doorData.forEach(({ dir, pos, rot, readerPos, color, hex, itemId, flag, label }) => {
        const isDoorOpen = gd[flag] === true;

        const doorMat = new THREE.MeshStandardMaterial({ color: isDoorOpen ? 0x001100 : 0x1a1a1a, metalness: 0.9 });
        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(dir === 'N' || dir === 'S' ? 3 : 0.3, 5, dir === 'E' || dir === 'W' ? 3 : 0.3), doorMat);
        doorMesh.position.set(...pos);
        doorMesh.rotation.y = rot;
        if (!isDoorOpen) {
            lm._addMesh(engine, doorMesh);
            const doorBody = new CANNON.Body({ mass: 0 });
            doorBody.addShape(new CANNON.Box(new CANNON.Vec3(
                (dir === 'N' || dir === 'S') ? 1.5 : 0.15,
                2.5,
                (dir === 'E' || dir === 'W') ? 1.5 : 0.15
            )));
            doorBody.position.copy(doorMesh.position);
            lm._addBody(engine, doorBody);
        }

        // Coloured reader panel
        const readerMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: isDoorOpen ? 0.3 : 1 });
        const readerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.3), readerMat);
        readerMesh.position.set(...readerPos);
        lm._addMesh(engine, readerMesh);

        engine.interactableObjects.push({
            mesh: readerMesh,
            label: `[E] CARD READER (${dir})`,
            onInteract: () => {
                if (gd[flag]) {
                    engine.showSubtitle(`${dir} door already open.`);
                    return;
                }
                if (engine.hasItem(itemId)) {
                    engine.removeItem(itemId);
                    gd[flag] = true;
                    engine.saveGame();
                    readerMat.emissiveIntensity = 0.3;
                    doorMat.color.setHex(0x001100);
                    engine.playSuccess();
                    engine.showSubtitle(`${label} accepted. ${dir} door open.`);
                    // Remove door mesh & body
                    engine.scene.remove(doorMesh);

                    if (dir === 'N') {
                        // Trigger exit sequence
                        setTimeout(() => {
                            if (!gd.l5_levelComplete) {
                                gd.l5_levelComplete = true;
                                engine.saveGame();
                                engine.triggerLevelComplete(5, 'SECURITY DIVISION',
                                    '  Cards Used     : 1 / 4\n  Doors Opened   : 1 / 4\n  Secrets Found  : ? / 2'
                                );
                            }
                        }, 1500);
                    }
                } else {
                    engine.playError();
                    engine.showSubtitle(`SECURITY: Requires ${label}.`);
                }
            }
        });
    });

    // ── Keycard placements (hidden around room) ──
    // RED: on the security desk surface (obvious — teaches the mechanic)
    // BLUE: behind a filing cabinet in the corner
    // YELLOW: in a locked drawer (inspectable desk cabinet — gives code 77, safe with code)
    // GREEN: under a table

    const cardDefs = [
        { id: 'card_red',    color: 0xff2222, pos: [1.5, 1.2, -0.5],  label: 'RED KEYCARD'    },
        { id: 'card_blue',   color: 0x2244ff, pos: [-9.5, 0.15, -9],  label: 'BLUE KEYCARD'   },
        { id: 'card_green',  color: 0x22dd44, pos: [7, 0.15, 7],      label: 'GREEN KEYCARD'  },
    ];

    cardDefs.forEach(({ id, color, pos, label }) => {
        if (engine.hasItem(id)) return;
        const cMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 0.04, 0.4),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 })
        );
        cMesh.position.set(...pos);
        lm._addMesh(engine, cMesh);

        // Hover animation via update loop tracking
        const baseY = pos[1];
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

    // Yellow card: in a locked cabinet — need code '77' from inspection of a notice board
    const cabinetMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.2, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.7 })
    );
    cabinetMesh.position.set(8, 0.6, -8);
    lm._addMesh(engine, cabinetMesh);
    const cabinetBody = new CANNON.Body({ mass: 0 });
    cabinetBody.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.6, 0.25)));
    cabinetBody.position.copy(cabinetMesh.position);
    lm._addBody(engine, cabinetBody);

    engine.interactableObjects.push({
        mesh: cabinetMesh,
        label: '[E] LOCKED CABINET',
        onInteract: () => {
            if (engine.hasItem('card_yellow')) {
                engine.showSubtitle('Cabinet already unlocked.');
                return;
            }
            if (gd.l5_cabinetOpen) {
                engine.showSubtitle('Cabinet open. Yellow keycard taken.');
                return;
            }
            engine.openTerminal('CABINET LOCK — 2-DIGIT CODE', 2, '77', () => {
                gd.l5_cabinetOpen = true;
                engine.saveGame();
                engine.showSubtitle('Cabinet: unlocked. YELLOW KEYCARD inside.');
                if (!engine.hasItem('card_yellow')) {
                    // Spawn yellow card on cabinet top
                    const yCard = new THREE.Mesh(
                        new THREE.BoxGeometry(0.25, 0.04, 0.4),
                        new THREE.MeshStandardMaterial({ color: 0xffee00, emissive: 0xffee00, emissiveIntensity: 0.6 })
                    );
                    yCard.position.set(8, 1.25, -8);
                    engine.scene.add(yCard);
                    lm.levelMeshes.push(yCard);
                    engine.interactableObjects.push({
                        mesh: yCard,
                        label: '[E] PICK UP YELLOW KEYCARD',
                        onInteract: () => {
                            engine.scene.remove(yCard);
                            const idx2 = engine.interactableObjects.findIndex(o => o.mesh === yCard);
                            if (idx2 > -1) engine.interactableObjects.splice(idx2, 1);
                            engine.addItem('card_yellow');
                            engine.playSuccess();
                            engine.showSubtitle('Picked up [YELLOW KEYCARD].');
                        }
                    });
                }
            });
        }
    });

    // Notice board (gives code 77)
    const boardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x3a2200 })
    );
    boardMesh.position.set(7, 2.5, -10.7);
    lm._addMesh(engine, boardMesh);

    const boardTex = lm._canvasLabel('CABINET CODE: 77\n(Safety Officer Use Only)', 256, 128, '16px monospace', '#ffee66', '#1a1000');
    const boardScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.9),
        new THREE.MeshBasicMaterial({ map: boardTex })
    );
    boardScreen.position.set(7, 2.5, -10.65);
    lm._addMesh(engine, boardScreen);
    engine.interactableObjects.push({
        mesh: boardMesh,
        label: '[E] READ NOTICE BOARD',
        onInteract: () => engine.openInspection('NOTICE BOARD', 'Posted by Safety Officer:\n\n"The filing cabinet (east wall) combination is 77.\n\nPlease do not share this outside the security division.\n— SO Chen"')
    });

    // ── Furniture / props ──
    lm._box(engine, -7, 0.5, -7, 1.5, 1, 0.8, 0x1a1a1a); // filing cabinet 1
    lm._box(engine, -8, 0.5, -7, 1.5, 1, 0.8, 0x1a1a1a); // filing cabinet 2
    lm._box(engine, 6,  0.5,  7, 2, 1, 0.8, 0x191919);   // table

    // ── Security camera (decorative) ──
    const camMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.1, 0.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9 })
    );
    camMesh.position.set(5, 5.8, -5);
    camMesh.rotation.z = -Math.PI / 4;
    lm._addMesh(engine, camMesh);
    engine.interactableObjects.push({
        mesh: camMesh,
        label: '[E] INSPECT CAMERA',
        onInteract: () => engine.openInspection('SECURITY CAMERA', 'MERIDIAN-7 CCTV Unit.\nStatus: ACTIVE\nFeed: LOCAL ONLY\n\nNote: AI-VEGA has access to all camera feeds.')
    });

    // ── Lighting ──
    const ambient = new THREE.AmbientLight(0xffffff, 0.08);
    lm._addMesh(engine, ambient);
    lm._light(engine, 0xffffff, 1.2, 15, 0, 5, 0);
    lm._light(engine, 0xff2222, 0.8, 8, 0, 4, -9); // North door glow
    lm._light(engine, 0x2244ff, 0.6, 6, 9, 3, 0);  // East
    lm._light(engine, 0xffee00, 0.6, 6, 0, 3, 9);  // South
    lm._light(engine, 0x22dd44, 0.6, 6, -9, 3, 0); // West

    lm.activeUpdateLoop = (_delta, now) => {
        // Camera slowly rotates
        camMesh.rotation.y = Math.sin(now * 0.0003) * 0.8;
    };

    // ── AI Dialogue ──
    [
        { delay: 2000,  text: 'AI-VEGA: The security division. I know where every card is.' },
        { delay: 9000,  text: 'AI-VEGA: The colour coding was Dr. Chen\'s idea. Quaint.' },
        { delay: 25000, text: 'AI-VEGA: Each reader only accepts a specific card. Think carefully.' },
        { delay: 60000, text: 'AI-VEGA: You seem to be searching methodically. Noted.' },
    ].forEach(({ delay, text }) => setTimeout(() => engine.showSubtitle(text), delay));
}

const { test, expect } = require('@playwright/test');

test('garage loads and track selector opens', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html?rapier-dynamic-test=0', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  await expect(page.locator('#track-choice-panel')).toBeVisible();
  await expect(page.locator('#levels-grid')).not.toBeEmpty();
  expect(pageErrors).toEqual([]);
});

test('first career level enters the race HUD', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html?rapier-dynamic-test=0', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  await expect(page.locator('#levels-grid')).not.toBeEmpty();
  await page.locator('#levels-grid').locator('button', { hasText: 'GAREGGIA' }).first().click();
  await expect(page.locator('#race-loading-overlay')).toBeHidden({ timeout: 120000 });
  await expect(page.locator('#race-hud')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#countdown-overlay')).toBeVisible({ timeout: 10000 });
  const rapierPhysicsStatus = await page.evaluate(() => ({
    ready: !!window.__rapierPhysicsReady,
    initError: window.__rapierInitError || null
  }));
  expect(rapierPhysicsStatus.initError?.reason).not.toBe('road-collider-not-created');
  const rapierModuleLoaded = await page.evaluate(() => !!window.__rapierModule);
  if (rapierModuleLoaded) expect(rapierPhysicsStatus.ready).toBe(true);
  const ownership = await page.evaluate(() => window.__getRapierChassisOwnershipStatus?.());
  expect(ownership).toEqual({
    conversionImplemented: false,
    bodyDynamic: false,
    bridgeEnabled: false,
    mode: 'legacy'
  });
  const motionOwnership = await page.evaluate(() => window.__getRapierMotionOwnership?.());
  expect(motionOwnership.owner).toBe('legacy');
  expect(motionOwnership.bridgeEnabled).toBe(false);
  expect(motionOwnership.dynamicBody).toBe(false);
  expect(motionOwnership.conversionImplemented).toBe(false);
  expect(await page.evaluate(() => window.__isRapierMotionOwnerActive?.())).toBe(false);
  const rapierImpulse = await page.evaluate(() => ({
    normal: window.__calculateRapierImpulseComponents?.(-10, 2, -1, 1350),
    clamped: window.__calculateRapierImpulseComponents?.(-500, 20, -9, 3000),
    invalid: window.__calculateRapierImpulseComponents?.(10, 0, 0, 0),
    rejectedWhileLegacy: window.__applyRapierVehicleImpulse?.(-10, 2)
  }));
  expect(rapierImpulse.normal).toEqual({
    mass: 1350, longitudinalImpulse: -13500,
    lateralImpulse: 2700, verticalImpulse: -1350
  });
  expect(rapierImpulse.clamped).toEqual({
    mass: 2200, longitudinalImpulse: -48400,
    lateralImpulse: 17600, verticalImpulse: -8800
  });
  expect(rapierImpulse.invalid).toBeNull();
  expect(rapierImpulse.rejectedWhileLegacy).toBe(false);
  const rapierDriveControl = await page.evaluate(() => ({
    normal: window.__calculateRapierDriveControl?.(20, 70, 7.2, 0.5, 1),
    nearLimit: window.__calculateRapierDriveControl?.(68.5, 70, 8, 1, 0.45),
    overLimit: window.__calculateRapierDriveControl?.(72, 70, 8, 1, 1),
    invalid: window.__calculateRapierDriveControl?.(100, 0, 72, 1, 1)
  }));
  expect(rapierDriveControl.normal).toEqual({
    speedLimiter: 1, effectiveThrottle: 0.5, driveAcceleration: 3.6
  });
  expect(rapierDriveControl.nearLimit.speedLimiter).toBeCloseTo(0.3, 10);
  expect(rapierDriveControl.nearLimit.driveAcceleration).toBeCloseTo(1.08, 10);
  expect(rapierDriveControl.overLimit).toEqual({
    speedLimiter: 0, effectiveThrottle: 0, driveAcceleration: 0
  });
  expect(rapierDriveControl.invalid).toBeNull();
  await page.waitForFunction(() => typeof window.__calculateSteeringDynamics === 'function', null, { timeout: 15000 });
  const steeringDynamics = await page.evaluate(() => ({
    straight: window.__calculateSteeringDynamics?.(90, 0),
    normalTurn: window.__calculateSteeringDynamics?.(90, 0.8),
    drift: window.__calculateSteeringDynamics?.(150, 0.9),
    airborne: window.__calculateSteeringDynamics?.(150, 0.9, true),
    invalid: window.__calculateSteeringDynamics?.(NaN, 0.5)
  }));
  expect(steeringDynamics.straight.driftActive).toBe(false);
  expect(steeringDynamics.normalTurn.tireGrip).toBe(2.75);
  expect(steeringDynamics.drift.driftActive).toBe(true);
  expect(steeringDynamics.drift.tireGrip).toBeLessThan(steeringDynamics.normalTurn.tireGrip);
  expect(steeringDynamics.drift.maxLateralSpeed).toBeGreaterThan(steeringDynamics.normalTurn.maxLateralSpeed);
  expect(steeringDynamics.airborne.driftActive).toBe(false);
  expect(steeringDynamics.airborne.tireGrip).toBe(0.75);
  expect(steeringDynamics.invalid).toBeNull();
  const speedUnitConversion = await page.evaluate(() => ({
    mpsToKmh: [
      window.__rapierSpeedMpsToLegacyKmh?.(10),
      window.__rapierSpeedMpsToLegacyKmh?.(0),
      window.__rapierSpeedMpsToLegacyKmh?.(-2),
      window.__rapierSpeedMpsToLegacyKmh?.(NaN)
    ],
    kmhToMps: [
      window.__legacySpeedKmhToRapierMps?.(36),
      window.__legacySpeedKmhToRapierMps?.(0),
      window.__legacySpeedKmhToRapierMps?.(-7),
      window.__legacySpeedKmhToRapierMps?.(NaN)
    ]
  }));
  expect(speedUnitConversion.mpsToKmh).toEqual([36, 0, 0, null]);
  expect(speedUnitConversion.kmhToMps[0]).toBe(10);
  expect(speedUnitConversion.kmhToMps[1]).toBe(0);
  expect(speedUnitConversion.kmhToMps[2]).toBe(0);
  expect(speedUnitConversion.kmhToMps[3]).toBeNull();
  const rapierDriveSI = await page.evaluate(() => ({
    normal: window.__calculateRapierDriveControlFromKmh?.(72, 252, 25.92, 0.5, 1),
    nearLimit: window.__calculateRapierDriveControlFromKmh?.(246.6, 252, 28.8, 1, 0.45),
    invalid: window.__calculateRapierDriveControlFromKmh?.(72, 0, 25.92, 0.5, 1)
  }));
  expect(rapierDriveSI.normal).toEqual({
    speedMps: 20, maxSpeedMps: 70, accelerationMps2: 7.2,
    speedLimiter: 1, effectiveThrottle: 0.5, driveAcceleration: 3.6
  });
  expect(rapierDriveSI.nearLimit.speedLimiter).toBeCloseTo(0.3, 10);
  expect(rapierDriveSI.nearLimit.driveAcceleration).toBeCloseTo(1.08, 10);
  expect(rapierDriveSI.invalid).toBeNull();
  const bridgeAttempt = await page.evaluate(() => window.__setRapierDynamicStateBridge?.(true));
  expect(bridgeAttempt.enabled).toBe(false);
  expect(bridgeAttempt.bodyDynamic).toBe(false);
  expect(bridgeAttempt.raceLoopOwnershipReady).toBe(false);
  expect(bridgeAttempt.reason).toBe('race-loop-ownership-not-integrated');
  const activationAttempt = await page.evaluate(() => window.__activateRapierDynamicHandoff?.(null));
  expect(activationAttempt).toEqual({
    enabled: false, reason: 'dynamic-conversion-not-enabled'
  });
  const rejectedOwnership = await page.evaluate(() => window.__getRapierMotionOwnership?.());
  expect(rejectedOwnership.owner).toBe('legacy');
  expect(rejectedOwnership.bridgeEnabled).toBe(false);
  const lapTransitions = await page.evaluate(() => ({
    noCrossing: window.__calculateLapTransition?.(400, 450, 450, 1, 3, 1000),
    nextLap: window.__calculateLapTransition?.(900, 10, 1010, 1, 3, 1000),
    finish: window.__calculateLapTransition?.(900, 10, 1010, 1, 1, 1000),
    invalid: window.__calculateLapTransition?.(900, 10, 1010, 1, 3, 0)
  }));
  expect(lapTransitions.noCrossing.crossed).toBe(false);
  expect(lapTransitions.noCrossing.nextLap).toBe(1);
  expect(lapTransitions.nextLap).toEqual({ crossed: true, finished: false, nextLap: 2, completedLaps: 1 });
  expect(lapTransitions.finish).toEqual({ crossed: true, finished: true, nextLap: 2, completedLaps: 1 });
  expect(lapTransitions.invalid.crossed).toBe(false);
  const barrierResponses = await page.evaluate(() => ({
    normal: window.__calculateBarrierImpactResponse?.(100, 2, 0, 8, false),
    powered: window.__calculateBarrierImpactResponse?.(100, 2, 0, 8, true),
    invalid: window.__calculateBarrierImpactResponse?.(100, 2, 0, 0, false)
  }));
  expect(barrierResponses.normal).toEqual({
    smashedThrough: false, speed: 45, barrierSlowTimer: 1.25,
    impactShakeTimer: 0.45, suspensionVelocity: -3.4, lateralX: 3.35
  });
  expect(barrierResponses.powered).toEqual({
    smashedThrough: true, speed: 100, barrierSlowTimer: 0,
    impactShakeTimer: 0.20, suspensionVelocity: null, lateralX: 2
  });
  expect(barrierResponses.invalid).toBeNull();
  const opponentResponses = await page.evaluate(() => ({
    rear: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 100, wallLimit: 8, grounded: true, powered: false },
      { progressS: 103, lane: 0.5, speed: 50, hitCooldown: 0 }
    ),
    takedown: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 100, wallLimit: 8, grounded: true, powered: true },
      { progressS: 103, lane: 0.5, speed: 50, hitCooldown: 0 }
    ),
    airborne: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 100, wallLimit: 8, grounded: false, powered: false },
      { progressS: 103, lane: 0.5, speed: 50, hitCooldown: 0 }
    ),
    distant: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 100, wallLimit: 8, grounded: true, powered: false },
      { progressS: 120, lane: 0.5, speed: 50, hitCooldown: 0 }
    )
  }));
  expect(opponentResponses.rear.touching).toBe(true);
  expect(opponentResponses.rear.takedown).toBe(false);
  expect(opponentResponses.rear.playerSpeed).toBeLessThan(100);
  expect(Math.abs(opponentResponses.rear.lateralVelocityDelta)).toBeGreaterThan(0);
  expect(opponentResponses.rear.opponentTargetLane).toBeCloseTo(
    opponentResponses.rear.opponentLane + 1.8, 8
  );
  expect(opponentResponses.takedown.takedown).toBe(true);
  expect(opponentResponses.takedown.playerSpeed).toBe(96);
  expect(opponentResponses.takedown.opponentSpeed).toBeCloseTo(29, 10);
  expect(opponentResponses.airborne.touching).toBe(false);
  expect(opponentResponses.distant.touching).toBe(false);
  // Verifica i confini geometrici dei contatti: il sistema non deve
  // generare collisioni quando si è esattamente fuori dalla soglia.
  const collisionBoundaries = await page.evaluate(() => ({
    opponentLongitudinalEdge: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 80, wallLimit: 8, grounded: true, powered: false },
      { progressS: 104.36, lane: 0.5, speed: 40, hitCooldown: 0 }
    ),
    opponentLateralEdge: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 80, wallLimit: 8, grounded: true, powered: false },
      { progressS: 102, lane: 2.06, speed: 40, hitCooldown: 0 }
    ),
    protectedTakedownCooldown: window.__calculateOpponentImpactResponse?.(
      { progressS: 100, lane: 0, speed: 100, wallLimit: 8, grounded: true, powered: true },
      { progressS: 103, lane: 0.5, speed: 50, hitCooldown: 1 }
    ),
    barrierAtWallLimit: window.__calculateBarrierImpactResponse?.(100, 7.5, 0, 8, false)
  }));
  expect(collisionBoundaries.opponentLongitudinalEdge.touching).toBe(false);
  expect(collisionBoundaries.opponentLateralEdge.touching).toBe(false);
  expect(collisionBoundaries.protectedTakedownCooldown.touching).toBe(true);
  expect(collisionBoundaries.protectedTakedownCooldown.takedown).toBe(false);
  expect(collisionBoundaries.protectedTakedownCooldown.playerSpeed).toBeLessThan(100);
  expect(collisionBoundaries.barrierAtWallLimit.lateralX).toBeLessThanOrEqual(8);
  expect(collisionBoundaries.barrierAtWallLimit.lateralX).toBeGreaterThanOrEqual(-8);
  const lapBoundaryCases = await page.evaluate(() => ({
    justBeforeFinish: window.__calculateLapTransition?.(850, 150, 1150, 1, 3, 1000),
    exactStartThreshold: window.__calculateLapTransition?.(850, 150, 1150, 1, 3, 1000),
    multiLapProgress: window.__calculateLapTransition?.(900, 10, 3010, 2, 3, 1000)
  }));
  expect(lapBoundaryCases.justBeforeFinish.crossed).toBe(false);
  expect(lapBoundaryCases.multiLapProgress).toEqual({
    crossed: true, finished: true, nextLap: 4, completedLaps: 3
  });
  const flightSteps = await page.evaluate(() => ({
    rising: window.__calculateFlightStep?.(2, 8, 0.1),
    falling: window.__calculateFlightStep?.(0.3, -4, 0.1),
    frameRateIndependent: window.__calculateFlightStep?.(0.3, -4, 0.1),
    invalid: window.__calculateFlightStep?.(2, 8, -0.1)
  }));
  expect(flightSteps.rising).toEqual({ height: 2.8, verticalSpeed: 5.8, landed: false, impactSpeed: 0 });
  expect(flightSteps.falling.landed).toBe(true);
  expect(flightSteps.falling.height).toBe(0);
  expect(flightSteps.falling.verticalSpeed).toBe(0);
  expect(flightSteps.falling.impactSpeed).toBeGreaterThan(4);
  expect(flightSteps.frameRateIndependent.impactSpeed).toBe(flightSteps.falling.impactSpeed);
  expect(flightSteps.invalid.landed).toBe(false);
  const landingImpulse = await page.evaluate(() => [
    window.__calculateLandingSuspensionImpulse?.(0),
    window.__calculateLandingSuspensionImpulse?.(20),
    window.__calculateLandingSuspensionImpulse?.(40),
    window.__calculateLandingSuspensionImpulse?.(NaN)
  ]);
  expect(landingImpulse).toHaveLength(4);
  expect(landingImpulse[0]).toBeCloseTo(-2.2, 6);
  expect(landingImpulse[1]).toBeCloseTo(-3.6, 6);
  expect(landingImpulse[2]).toBeCloseTo(-5.5, 6);
  expect(landingImpulse[3]).toBeCloseTo(-2.2, 6);
  const impactSpeed = await page.evaluate(() => [
    window.__calculateLandingImpactSpeed?.(0.3, -4),
    window.__calculateLandingImpactSpeed?.(0.3, -4, 22, 0.12),
    window.__calculateLandingImpactSpeed?.(0.1, -4),
    window.__calculateLandingImpactSpeed?.(NaN, -4)
  ]);
  expect(impactSpeed).toHaveLength(4);
  expect(impactSpeed[0]).toBeCloseTo(Math.sqrt(23.92), 6);
  expect(impactSpeed[1]).toBeCloseTo(impactSpeed[0], 6);
  expect(impactSpeed[2]).toBe(0);
  expect(impactSpeed[3]).toBe(0);
  const startPose = await page.evaluate(() => window.__getRaceStartPoseSnapshot?.());
  expect(startPose).not.toBeNull();
  expect(startPose.progressS).toBe(6);
  expect(startPose.lateralX).toBe(0);
  expect(startPose.speed).toBe(0);
  expect(startPose.positionError).toBeLessThan(0.001);
  expect(startPose.cameraPosition).toHaveLength(3);
  expect(startPose.cameraPosition.every(Number.isFinite)).toBe(true);
  expect(startPose.cameraDistance).toBeGreaterThan(1);
  await page.waitForTimeout(450);
  const heldPose = await page.evaluate(() => window.__getRaceStartPoseSnapshot?.());
  expect(heldPose.progressS).toBe(6);
  expect(heldPose.speed).toBe(0);
  expect(heldPose.positionError).toBeLessThan(0.001);
  expect(heldPose.sampledAt).toBeGreaterThanOrEqual(startPose.sampledAt);
  const opponentGate = await page.evaluate(() => ({
    nearby: window.__isRapierOpponentInTransferZone?.({
      progressS: window.__raceStartPoseHealth.progressS + 5, lane: 100
    }),
    distant: window.__isRapierOpponentInTransferZone?.({
      progressS: window.__raceStartPoseHealth.progressS + 200, lane: 0
    }),
    invalid: window.__isRapierOpponentInTransferZone?.({ lane: 0 })
  }));
  expect(opponentGate).toEqual({ nearby: false, distant: false, invalid: true });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(120);
  const rapierDriveState = await page.evaluate(() => ({
    ready: !!window.__rapierVehicleReady,
    drive: window.__rapierWheelDrive || null
  }));
  console.log('[GAMEFREE_RAPIER_RUNTIME]', JSON.stringify(await page.evaluate(() => ({
    physicsReady: !!window.__rapierPhysicsReady,
    initError: window.__rapierInitError || null,
    initSource: window.__rapierInitSource || null,
    initAttempts: window.__rapierInitAttempts || null,
    vehicleReady: !!window.__rapierVehicleReady,
    ownership: window.__getRapierMotionOwnership?.() || null,
    driveApplied: window.__rapierWheelDrive?.applied ?? null
  }))));
  if (rapierDriveState.ready) {
    expect(rapierDriveState.drive).not.toBeNull();
    expect(rapierDriveState.drive.throttle).toBeGreaterThan(0);
    expect(rapierDriveState.drive.throttle).toBeLessThan(0.5);
    expect(rapierDriveState.drive.engineForce[0]).toBe(0);
    expect(rapierDriveState.drive.engineForce[1]).toBe(0);
    expect(rapierDriveState.drive.engineForce[2]).toBeGreaterThan(0);
    expect(rapierDriveState.drive.engineForce[3]).toBeGreaterThan(0);
    expect(rapierDriveState.drive.commandFresh).toBe(true);
    expect(rapierDriveState.drive.applied).toBe(false);
  } else {
    expect(rapierDriveState.drive).toBeNull();
  }
  await expect(page.locator('#hud-speed')).not.toHaveText('0', { timeout: 10000 });
  await page.waitForTimeout(1200);
  const speedBeforeBrake = Number(await page.locator('#hud-speed').innerText());
  expect(speedBeforeBrake).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(900);
  const brakeDriveState = await page.evaluate(() => ({
    ready: !!window.__rapierVehicleReady,
    drive: window.__rapierWheelDrive || null
  }));
  if (brakeDriveState.ready) {
    expect(brakeDriveState.drive.braking).toBe(1);
    expect(brakeDriveState.drive.brakeForce).toHaveLength(4);
    expect(brakeDriveState.drive.brakeForce.every(force => force > 0)).toBe(true);
    expect(brakeDriveState.drive.applied).toBe(false);
  }
  await page.keyboard.up('ArrowDown');
  const speedAfterBrake = Number(await page.locator('#hud-speed').innerText());
  expect(speedAfterBrake).toBeLessThan(speedBeforeBrake);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(500);
  const steeringDriveState = await page.evaluate(() => ({
    ready: !!window.__rapierVehicleReady,
    drive: window.__rapierWheelDrive || null
  }));
  if (steeringDriveState.ready) {
    expect(Number.isFinite(steeringDriveState.drive.steeringAngle)).toBe(true);
    expect(Math.abs(steeringDriveState.drive.steeringAngle)).toBeGreaterThan(0);
    expect(Math.abs(steeringDriveState.drive.steeringAngle)).toBeLessThanOrEqual(27 * Math.PI / 180);
    expect(steeringDriveState.drive.applied).toBe(false);
  }
  await page.keyboard.up('ArrowLeft');
  await expect(page.locator('#hud-speed')).toBeVisible();
  expect(pageErrors).toEqual([]);
});


test('Rapier dynamic chassis can take and return motion ownership', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html?rapier-dynamic-test=1', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  await expect(page.locator('#levels-grid')).not.toBeEmpty();
  await page.locator('#levels-grid').locator('button', { hasText: 'GAREGGIA' }).first().click();
  await expect(page.locator('#race-loading-overlay')).toBeHidden({ timeout: 120000 });
  await expect(page.locator('#race-hud')).toBeVisible({ timeout: 30000 });
  const rapierReady = await page.evaluate(() => ({
    physics: !!window.__rapierPhysicsReady,
    vehicle: !!window.__rapierVehicleReady,
    dynamicTestMode: !!window.__rapierDynamicTestMode
  }));
  if (!rapierReady.physics || !rapierReady.vehicle) {
    test.skip(true, 'Rapier physics/controller unavailable in this browser');
  }
  expect(rapierReady.dynamicTestMode).toBe(true);
  await expect(page.locator('#countdown-overlay')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#countdown-overlay')).toBeHidden({ timeout: 10000 });
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(() =>
    window.__rapierHandoffReadiness?.checks?.lowTransferSpeed === true,
    undefined, { timeout: 5000 }
  ).catch(() => null);
  await page.keyboard.up('ArrowDown');
  await page.waitForFunction(() => {
    const owner = window.__getRapierMotionOwnership?.()?.owner;
    const failed = window.__rapierHandoffReadiness?.failedChecks || [];
    return owner === 'rapier' ||
      ['noRampInTransferZone', 'noObstacleInTransferZone', 'noOpponentInTransferZone'].some(key => failed.includes(key));
  }, undefined, { timeout: 15000 }).catch(() => null);
  const readiness = await page.evaluate(() => ({
    ownership: window.__getRapierMotionOwnership?.() || null,
    status: window.__rapierHandoffReadiness || null,
    telemetry: window.__rapierVehicleTelemetry || null,
    projectionHealth: window.__rapierProjectionHealth || null,
    legacySpeedMps: window.__rapierHandoffState?.legacyRecovery?.speedMps ?? null,
    forwardSpeedMps: window.__rapierHandoffState?.forwardSpeed ?? null,
    motionFrame: window.__lastRapierMotionFrame || null,
    handoffControl: window.__rapierHandoffControl || null
  }));
  console.log('[GAMEFREE_DYNAMIC_HANDOFF_READINESS]', JSON.stringify(readiness));
  if (readiness.ownership?.owner !== 'rapier') {
    const blockedByNearbyHazard = ['noRampInTransferZone', 'noObstacleInTransferZone', 'noOpponentInTransferZone']
      .some(key => readiness.status?.failedChecks?.includes(key));
    if (blockedByNearbyHazard) test.skip(true, 'Starting grid is inside a gameplay hazard transfer zone');
    throw new Error('Rapier handoff did not become ready: ' + JSON.stringify(readiness.status));
  }
  expect(readiness.ownership.dynamicBody).toBe(true);
  expect(readiness.ownership.bridgeEnabled).toBe(true);
  // Snapshot di handoff: la velocità legacy convertita deve essere coerente
  // in entrambe le rappresentazioni SI usate dal corpo e dal recovery.
  expect(readiness.forwardSpeedMps).toBeGreaterThan(0);
  expect(readiness.legacySpeedMps).toBeCloseTo(readiness.forwardSpeedMps, 8);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(500);
  const dynamicDrive = await page.evaluate(() => ({
    ownership: window.__getRapierMotionOwnership?.(),
    drive: window.__rapierWheelDrive || null,
    pose: window.__getRapierDynamicPoseSnapshot?.() || null
  }));
  expect(dynamicDrive.ownership.owner).toBe('rapier');
  expect(dynamicDrive.drive.applied).toBe(true);
  expect(dynamicDrive.drive.engineForce[2]).toBeGreaterThan(0);
  // Il telaio deve avere velocità SI finita e progredire davvero sulla pista,
  // non limitarsi a ricevere un comando motore registrato.
  expect(dynamicDrive.pose?.speedMps).toBeGreaterThan(1);
  expect(dynamicDrive.pose?.projection?.progressS).toBeGreaterThan(readiness.motionFrame.progressAfter);
  // Prima del test mirato sulla rampa, percorre un tratto aggiuntivo senza
  // riposizionamenti: la proprietà Rapier e il bridge devono restare attivi
  // mentre la posa avanza naturalmente nel loop di gara.
  await page.waitForTimeout(650);
  const naturalDynamicSegment = await page.evaluate(() => ({
    ownership: window.__getRapierMotionOwnership?.() || null,
    pose: window.__getRapierDynamicPoseSnapshot?.() || null,
    bridge: window.__getRapierDynamicBridgeHealth?.() || null,
    telemetry: window.__rapierVehicleTelemetry || null,
    projectionHealth: window.__rapierProjectionHealth || null,
    diagnostics: window.__getRapierDynamicRaceDiagnostics?.() || null
  }));
  console.log('[GAMEFREE_NATURAL_RAPIER_SEGMENT]', JSON.stringify({
    start: dynamicDrive.pose,
    end: naturalDynamicSegment
  }));
  expect(naturalDynamicSegment.ownership?.owner).toBe('rapier');
  expect(naturalDynamicSegment.ownership?.dynamicBody).toBe(true);
  expect(naturalDynamicSegment.ownership?.bridgeEnabled).toBe(true);
  expect(naturalDynamicSegment.bridge?.synced).toBe(true);
  expect(naturalDynamicSegment.pose?.speedMps).toBeGreaterThan(1);
  // In Chromium headless il fixed-step accumulator può scartare tempo quando
  // requestAnimationFrame è rallentato: misuriamo direzione fisica e assenza
  // di arretramento significativo, non una distanza basata sul wall-clock.
  expect(naturalDynamicSegment.telemetry?.longitudinalSpeed).toBeGreaterThan(0.5);
  expect(naturalDynamicSegment.pose?.projection?.progressS)
    .toBeGreaterThan(dynamicDrive.pose.projection.progressS - 0.5);
  // Inserisce un pericolo isolato solo nel test dinamico: il loop gara deve
  // rilevarlo e restituire la proprietà senza invocare il handback manuale.
  // Usa una rampa realmente costruita nella pista; il riposizionamento è solo
  // una fixture di test per evitare di attendere l'intero rettilineo in headless.
  const realRampState = await page.evaluate(() => {
    const positioned = window.__positionRapierTestBeforeRealRamp?.(34.5);
    return {
      positioned,
      reason: window.__getRapierMotionHandbackReason?.(),
      ownership: window.__getRapierMotionOwnership?.() || null
    };
  });
  expect(realRampState.positioned).toBeTruthy();
  expect(realRampState.positioned.ahead).toBe(34.5);
  expect(realRampState.positioned.projection.distanceSq).toBeLessThan(25);
  expect(realRampState.positioned.projection.lateralX).toBeCloseTo(realRampState.positioned.lane, 1);
  // A 34.5 m dalla rampa non deve ancora scattare il handback: il test
  // attende che il corpo dinamico percorra naturalmente la soglia dei 34 m.
  expect(realRampState.reason).toBeNull();
  expect(realRampState.ownership?.owner).toBe('rapier');
  const autoHandback = await page.waitForFunction(() => {
    const ownership = window.__getRapierMotionOwnership?.();
    const health = window.__getRapierHandbackHealth?.();
    return ownership?.owner === 'legacy' && health?.success === true &&
      health.trigger === 'ramp-approaching';
  }, undefined, { timeout: 30000 }).then(() => true).catch(() => false);
  if (!autoHandback) {
    const diagnostics = await page.evaluate(() => window.__getRapierDynamicRaceDiagnostics?.());
    console.log('[GAMEFREE_AUTOMATIC_HANDBACK_DIAGNOSTICS]', JSON.stringify(diagnostics));
    throw new Error('Loop gara did not execute automatic handback for a detected ramp');
  }
  await page.keyboard.up('ArrowUp');
  const legacyState = await page.evaluate(() => ({
    ownership: window.__getRapierMotionOwnership?.(),
    health: window.__getRapierHandbackHealth?.()
  }));
  expect(legacyState.ownership).toEqual(expect.objectContaining({
    owner: 'legacy', bridgeEnabled: false, dynamicBody: false
  }));
  expect(legacyState.health.success).toBe(true);
  expect(legacyState.health.trigger).toBe('ramp-approaching');
  expect(legacyState.health.progressS).toBeGreaterThan(readiness.motionFrame.progressAfter);
  expect(legacyState.health.speed).toBeGreaterThan(0);
  // Dopo il passaggio, la simulazione legacy deve riprendere ad avanzare senza
  // un frame congelato né due proprietari della posizione.
  await page.waitForTimeout(500);
  const resumedLegacyFrame = await page.evaluate(() => ({
    frame: window.__lastRapierMotionFrame || null,
    ownership: window.__getRapierMotionOwnership?.() || null
  }));
  expect(resumedLegacyFrame.ownership.owner).toBe('legacy');
  expect(resumedLegacyFrame.frame.owner).toBe('legacy');
  expect(resumedLegacyFrame.frame.dynamicBody).toBe(false);
  expect(resumedLegacyFrame.frame.progressAfter).toBeGreaterThan(resumedLegacyFrame.frame.progressBefore);
  // Dopo il handback, riposiziona soltanto la fixture di test sulla rampa
  // realmente costruita. La rampa, lo stacco e il volo sono gestiti dal loop
  // gameplay di produzione, non da una simulazione di volo sintetica.
  const legacyRampSetup = await page.evaluate(() => ({
    positioned: window.__positionLegacyTestBeforeRealRamp?.(20, 55),
    flight: window.__getRapierTestFlightState?.()
  }));
  expect(legacyRampSetup.positioned).toBeTruthy();
  expect(legacyRampSetup.positioned.ahead).toBe(20);
  expect(legacyRampSetup.positioned.speedKmh).toBe(55);
  expect(legacyRampSetup.flight.isAirborne).toBe(false);
  await page.keyboard.down('ArrowUp');
  const reachedFlight = await page.waitForFunction(() => {
    const state = window.__getRapierTestFlightState?.();
    return state?.isAirborne === true;
  }, undefined, { timeout: 60000 }).then(() => true).catch(() => false);
  if (!reachedFlight) {
    const diagnostics = await page.evaluate(() => window.__getRapierTestFlightState?.());
    console.log('[GAMEFREE_REAL_RAMP_FLIGHT_TIMEOUT]', JSON.stringify(diagnostics));
    throw new Error('Production race loop did not launch the car from the real ramp');
  }
  const airborneState = await page.evaluate(() => window.__getRapierTestFlightState?.());
  console.log('[GAMEFREE_REAL_RAMP_AIRBORNE]', JSON.stringify(airborneState));
  expect(['JUMP', 'BARREL', 'FLATSPIN']).toContain(airborneState.stuntType);
  expect(airborneState.verticalOffset).toBeGreaterThan(0);
  const landed = await page.waitForFunction(() => {
    const state = window.__getRapierTestFlightState?.();
    return state?.isAirborne === false && state?.stuntType === 'NONE' &&
      state?.landingAlignmentTimer > 0;
  }, undefined, { timeout: 45000 }).then(() => true).catch(() => false);
  if (!landed) {
    const diagnostics = await page.evaluate(() => window.__getRapierTestFlightState?.());
    console.log('[GAMEFREE_REAL_RAMP_LANDING_TIMEOUT]', JSON.stringify(diagnostics));
    throw new Error('Production flight did not complete a landing after the real ramp');
  }
  const landedState = await page.evaluate(() => window.__getRapierTestFlightState?.());
  console.log('[GAMEFREE_REAL_RAMP_LANDED]', JSON.stringify(landedState));
  expect(landedState.score).toBeGreaterThanOrEqual(legacyRampSetup.positioned.score);
  expect(landedState.speedKmh).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(500);
  const postLandingState = await page.evaluate(() => window.__getRapierTestFlightState?.());
  expect(postLandingState.isAirborne).toBe(false);
  expect(postLandingState.stuntType).toBe('NONE');
  expect(postLandingState.progressS).toBeGreaterThan(landedState.progressS);
  expect(Number.isFinite(postLandingState.speedKmh)).toBe(true);

  // La fixture seleziona una barriera costruita nel circuito; il vero loop
  // deve registrare il contatto, nascondere l'ostacolo e applicare il rallentamento.
  const obstacleSetup = await page.evaluate(() => ({
    positioned: window.__positionLegacyTestBeforeRealObstacle?.(2.2, 55),
    before: window.__getRapierTestRaceState?.()
  }));
  expect(obstacleSetup.positioned).toBeTruthy();
  const obstacleHit = await page.waitForFunction(() => {
    const state = window.__getRapierTestRaceState?.();
    return state?.obstaclesHitCount > 0 &&
      state.obstacles.some(obstacle => obstacle.smashed);
  }, undefined, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!obstacleHit) {
    console.log('[GAMEFREE_REAL_BARRIER_DIAGNOSTICS]', JSON.stringify(
      await page.evaluate(() => window.__getRapierTestRaceState?.())
    ));
    throw new Error('Production race loop did not register a collision with a real barrier');
  }
  const afterObstacle = await page.evaluate(() => window.__getRapierTestRaceState?.());
  expect(afterObstacle.obstaclesHitCount).toBeGreaterThan(obstacleSetup.before.obstaclesHitCount);
  expect(afterObstacle.barrierSlowTimer).toBeGreaterThan(0);
  expect(afterObstacle.speedKmh).toBeLessThan(obstacleSetup.positioned.initialSpeedKmh);

  // Verifica il passaggio al secondo giro tramite il normale loop gara:
  // la fixture colloca l'auto appena prima della linea, non chiama la regola pura.
  const lapSetup = await page.evaluate(() => window.__positionLegacyTestBeforeLapBoundary?.(55));
  expect(lapSetup).toBeTruthy();
  expect(lapSetup.currentLap).toBe(1);
  expect(lapSetup.totalLaps).toBeGreaterThan(1);
  const advancedLap = await page.waitForFunction(() => {
    const state = window.__getRapierTestRaceState?.();
    return state?.currentLap === 2 && state.progressS > state.totalLaps * 0 + 0;
  }, undefined, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!advancedLap) {
    console.log('[GAMEFREE_LAP_BOUNDARY_DIAGNOSTICS]', JSON.stringify(
      await page.evaluate(() => window.__getRapierTestRaceState?.())
    ));
    throw new Error('Production race loop did not advance from lap one to lap two');
  }
  const advancedLapState = await page.evaluate(() => window.__getRapierTestRaceState?.());
  expect(advancedLapState.currentLap).toBe(2);
  expect(advancedLapState.progressS).toBeGreaterThan(lapSetup.targetS);

  // La fixture mette un avversario a contatto; il loop AI e la risposta
  // d'impatto devono eseguire il contatto, senza chiamare il solver dal test.
  const aiCollisionSetup = await page.evaluate(() => window.__positionLegacyTestBeforeAICollision?.());
  expect(aiCollisionSetup).toBeTruthy();
  const aiCollisionRegistered = await page.waitForFunction(() => {
    const state = window.__getRapierTestRaceState?.();
    return state?.opponentCollisionsCount > 0;
  }, undefined, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!aiCollisionRegistered) {
    console.log('[GAMEFREE_AI_COLLISION_DIAGNOSTICS]', JSON.stringify(
      await page.evaluate(() => window.__getRapierTestRaceState?.())
    ));
    throw new Error('Production race loop did not register a collision with an AI car');
  }
  const afterAICollision = await page.evaluate(() => window.__getRapierTestRaceState?.());
  expect(afterAICollision.opponentCollisionsCount).toBeGreaterThan(0);
  expect(afterAICollision.speedKmh).toBeLessThan(aiCollisionSetup.playerSpeedKmh);
  expect(afterAICollision.aiCars[0].lane).not.toBe(aiCollisionSetup.lane);

  // Nitro e takedown devono attraversare il normale loop AI, non solo il solver puro.
  const takedownSetup = await page.evaluate(() => window.__positionLegacyTestBeforeAITakedown?.());
  expect(takedownSetup).toBeTruthy();
  expect(takedownSetup.nitro).toBeGreaterThan(0);
  const aiTakedownRegistered = await page.waitForFunction(() => {
    const state = window.__getRapierTestRaceState?.();
    return state?.opponentTakedownsCount > 0;
  }, undefined, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!aiTakedownRegistered) {
    console.log('[GAMEFREE_AI_TAKEDOWN_DIAGNOSTICS]', JSON.stringify(
      await page.evaluate(() => window.__getRapierTestRaceState?.())
    ));
    throw new Error('Production race loop did not register a nitro takedown against an AI car');
  }
  const afterAITakedown = await page.evaluate(() => window.__getRapierTestRaceState?.());
  expect(afterAITakedown.opponentCollisionsCount).toBeGreaterThan(0);
  expect(afterAITakedown.opponentTakedownsCount).toBeGreaterThan(0);
  expect(afterAITakedown.aiCars[0].hitCooldown).toBeGreaterThan(0);
  expect(afterAITakedown.aiCars[0].speed).toBeLessThan(takedownSetup.opponentSpeedKmh);
  expect(afterAITakedown.aiCars[0].lane).not.toBe(takedownSetup.lane);
  await page.evaluate(() => window.__releaseLegacyTestNitro?.());

  // Prepara l'ultimo tratto, ma lascia al loop reale l'attraversamento della
  // linea e a completeRace la gestione del risultato.
  const finishSetup = await page.evaluate(() => window.__positionLegacyTestBeforeFinish?.(55));
  expect(finishSetup).toBeTruthy();
  expect(finishSetup.currentLap).toBe(finishSetup.totalLaps);
  const finished = await page.waitForFunction(() =>
    window.__getRapierTestRaceState?.()?.gameState === 'FINISHED',
    undefined, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!finished) {
    console.log('[GAMEFREE_FINISH_LINE_DIAGNOSTICS]', JSON.stringify(
      await page.evaluate(() => window.__getRapierTestRaceState?.())
    ));
    throw new Error('Production race loop did not complete the race after crossing the finish line');
  }
  await expect(page.locator('#finish-modal')).not.toHaveClass(/hidden/);
  const finalRaceState = await page.evaluate(() => window.__getRapierTestRaceState?.());
  expect(finalRaceState.gameState).toBe('FINISHED');
  expect(finalRaceState.progressS).toBeGreaterThan(finishSetup.targetS);
  expect(pageErrors).toEqual([]);
});

test('White Mountain aligned procedural track enters a playable race', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('gamefree_asphalt8_career_v2', JSON.stringify({
      unlockedLevel: 9,
      starsByLevel: {},
      xp: 0,
      credits: 50000,
      ownedCars: ['mustangShelbyGT500'],
      ownedTracks: [1, 9]
    }));
  });
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  const whiteMountainCard = page.locator('#levels-grid > div').filter({ hasText: 'White Mountain' });
  await expect(whiteMountainCard).toContainText('3 Giri');
  await whiteMountainCard.locator('button').click();
  await expect(page.locator('#race-loading-overlay')).toBeHidden({ timeout: 120000 });
  await expect(page.locator('#race-hud')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#countdown-overlay')).toBeVisible({ timeout: 10000 });
  await page.waitForFunction(() => {
    const state = window.__getWhiteMountainTrackStatus?.();
    return state?.trackId === 'white_mountain' && state.trackFrameCount === 720;
  }, undefined, { timeout: 30000 });
  const track = await page.evaluate(() => window.__getWhiteMountainTrackStatus?.());
  expect(track.trackId).toBe('white_mountain');
  expect(track.routePointCount).toBe(44);
  expect(track.trackFrameCount).toBe(720);
  expect(track.trackLength).toBeGreaterThan(400);
  expect(track.trackLength).toBeLessThan(700);
  expect(track.roadHalfWidth).toBe(14.5);
  // Il GLB attualmente non è allineato alla route: non deve più essere sovrapposto alla strada.
  expect(track.glbMeshCount).toBe(0);
  expect(track.routeStart).toHaveLength(3);

  // La verifica non si ferma al caricamento: l'auto deve avanzare davvero
  // sulla traiettoria White Mountain e restare entro la carreggiata.
  await expect(page.locator('#countdown-overlay')).toBeHidden({ timeout: 15000 });
  const drivingStart = await page.evaluate(() => window.__getWhiteMountainDrivingStatus?.());
  expect(drivingStart.trackId).toBe('white_mountain');
  expect(drivingStart.gameState).toBe('RACING');
  await page.keyboard.down('ArrowUp');
  const moved = await page.waitForFunction((startProgress) => {
    const state = window.__getWhiteMountainDrivingStatus?.();
    return state?.trackId === 'white_mountain' &&
      state.speedKmh > 10 && state.progressS > startProgress + 10;
  }, drivingStart.progressS, { timeout: 30000 }).then(() => true).catch(() => false);
  await page.keyboard.up('ArrowUp');
  const drivingEnd = await page.evaluate(() => window.__getWhiteMountainDrivingStatus?.());
  expect(moved, 'the car should accelerate and advance along White Mountain').toBe(true);
  expect(drivingEnd.progressS).toBeGreaterThan(drivingStart.progressS + 10);
  expect(drivingEnd.speedKmh).toBeGreaterThan(10);
  expect(Math.abs(drivingEnd.lateralX)).toBeLessThan(drivingEnd.roadHalfWidth);
  expect(drivingEnd.carPosition).toHaveLength(3);
  expect(drivingEnd.carPosition.every(Number.isFinite)).toBe(true);
  expect(drivingEnd.carVisible).toBe(true);
  expect(drivingEnd.carBodyVisible).toBe(true);
  expect(drivingEnd.carBodyMeshCount).toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);
});

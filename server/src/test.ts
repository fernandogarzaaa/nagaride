import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAGA_LANDMARKS, NAGA_ROUTES, INITIAL_STOPLIGHTS, INITIAL_TRAFFIC } from './data/nagaData.js';
import { generateAiCommuteAdvice, generateTrafficPrediction } from './ai.js';
import { seedDatabase, getStoplightsFromDb, getTrafficFromDb, getFloodAlertsFromDb } from './db.js';

describe('NagaRide Citywide Data & AI Engine', () => {
  it('covers all 27 Naga City barangays and outer corridors', () => {
    assert.ok(NAGA_LANDMARKS.length >= 30, 'Expected at least 30 landmarks/barangays');
    assert.ok(NAGA_ROUTES.length >= 8, 'Expected at least 8 transit routes');
    const names = NAGA_LANDMARKS.map((l) => l.name).join(' ');
    for (const brgy of ['Panicuason', 'Carolina', 'Del Rosario', 'Cararayan', 'Mabolo', 'San Isidro', 'Pacol', 'Sabang']) {
      assert.ok(names.includes(brgy), `Missing barangay coverage for ${brgy}`);
    }
  });

  it('seeds SQLite database and reads stoplights, traffic, and flood alerts', () => {
    seedDatabase();
    assert.ok(getStoplightsFromDb().length >= 5);
    assert.ok(getTrafficFromDb().length >= 4);
    assert.ok(getFloodAlertsFromDb().length >= 5);
  });

  it('generates AI commute advice and 45-min traffic predictions', async () => {
    const advice = await generateAiCommuteAdvice({
      query: 'How to avoid Panganiban traffic to Robinsons?',
      isStudentOrSenior: true,
      stoplights: INITIAL_STOPLIGHTS,
      traffic: INITIAL_TRAFFIC,
      vehicles: [],
    });
    assert.ok(advice.answer.length > 20);
    assert.ok(advice.recommendedRoutes.length > 0);

    const prediction = generateTrafficPrediction(INITIAL_TRAFFIC, INITIAL_STOPLIGHTS);
    assert.equal(prediction.window, 'Next 45 minutes');
    assert.ok(prediction.hotspots.length > 0);
  });
});

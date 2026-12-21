import { NAGA_ROUTES, NAGA_LANDMARKS, type Stoplight, type TrafficSegment, type LiveVehicle } from './data/nagaData.js';

export interface AiCopilotRequest {
  query: string;
  origin?: string;
  destination?: string;
  isStudentOrSenior?: boolean;
  stoplights: Stoplight[];
  traffic: TrafficSegment[];
  vehicles: LiveVehicle[];
}

export async function generateAiCommuteAdvice(req: AiCopilotRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const context = {
        routes: NAGA_ROUTES.map((r) => ({ code: r.code, name: r.name, type: r.type, fareRegular: r.fareRegular, fareDiscounted: r.fareDiscounted })),
        traffic: req.traffic.map((t) => ({ corridor: t.corridor, level: t.level, delayMins: t.delayMins })),
        stoplights: req.stoplights.map((s) => ({ intersection: s.intersection, status: s.status })),
      };
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `You are NagaRide AI Copilot, an expert transit assistant for Naga City, Camarines Sur, Philippines. Use this live city state: ${JSON.stringify(context)}. Keep answers concise, practical, with exact jeepney/e-jeep codes, fares in PHP, and stoplight/traffic warnings.`,
            },
            { role: 'user', content: req.query },
          ],
          max_tokens: 300,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          return {
            answer: text,
            source: 'openai',
            recommendedRoutes: pickMatchingRoutes(req.query),
            confidence: 0.96,
          };
        }
      }
    } catch {
      // Fallback to built-in Naga City AI engine
    }
  }

  // Built-in deterministic Naga City Transit Intelligence Engine
  const q = req.query.toLowerCase();
  const matchedRoutes = pickMatchingRoutes(req.query);
  const heavyTraffic = req.traffic.filter((t) => t.level === 'heavy' || t.level === 'gridlock');
  const brokenLights = req.stoplights.filter((s) => s.status === 'outage' || s.status === 'blinking' || s.status === 'long_queue');

  let answer = '';

  if (q.includes('traffic') || q.includes('stoplight') || q.includes('avoid') || q.includes('fast')) {
    const heavyList = heavyTraffic.map((t) => `${t.corridor} (+${t.delayMins}m delay)`).join('; ') || 'No major gridlocks';
    const lightList = brokenLights.slice(0, 2).map((s) => `${s.intersection} (${s.status.replace('_', ' ')})`).join('; ');
    answer = `Live Naga Traffic Analysis: ${heavyList}. Stoplight watch: ${lightList || 'All major signals normal'}. Pro Tip: Take Route J4 via Almeda Hwy / Diversion Road (avg 38 km/h) to bypass Panganiban Dr congestion.`;
  } else if (q.includes('fare') || q.includes('magkano') || q.includes('price') || q.includes('discount')) {
    answer = `Naga City Fare Guide: Traditional Jeepneys start at ₱13.00 regular (₱10.50 Student/Senior/PWD). Modern E-Jeeps (J4 Diversion, EJ5 Pacol) are ₱15.00–₱18.00 regular (₱12.00–₱14.50 discounted). Tricycle TODA base fare is ₱15.00 per passenger within Centro zones.`;
  } else if (q.includes('night') || q.includes('late') || q.includes('9 pm') || q.includes('10 pm') || q.includes('pacol')) {
    answer = `Late-Evening Naga Commute: Routes J1 (Centro–Robinsons) and J4 (Bicol Central–SM–Diversion) operate until 10:30–11:30 PM. For Pacol (EJ5), last regular dispatch is 9:00 PM; after 9:00 PM, board at Magsaysay Ave Tricycle TODA or use NagaRide Pro Live Trip Share.`;
  } else if (matchedRoutes.length > 0) {
    const top = matchedRoutes[0];
    const nearestVeh = req.vehicles.find((v) => v.routeId === top.id);
    const fare = req.isStudentOrSenior ? top.fareDiscounted : top.fareRegular;
    answer = `Best Route: Take ${top.code} (${top.name}). Fare: ₱${fare.toFixed(2)}. ${
      nearestVeh ? `Nearest unit ${nearestVeh.plateNumber} (${nearestVeh.occupancy}) is moving at ${nearestVeh.speedKmh} km/h.` : `Dispatches every ${top.frequencyMins} mins.`
    } ${brokenLights.length > 0 ? `Watch for ${brokenLights[0].intersection} (${brokenLights[0].status.replace('_', ' ')}).` : ''}`;
  } else {
    const landmarks = NAGA_LANDMARKS.slice(0, 4).map((l) => l.name).join(', ');
    answer = `NagaRide AI Copilot ready! Ask me about routes between ${landmarks}, live stoplight outages, tricycle TODA fares, or late-night jeepney schedules. Currently ${req.vehicles.length} tracked units are active across 6 Naga corridors.`;
  }

  return {
    answer,
    source: 'nagaride-engine',
    recommendedRoutes: matchedRoutes,
    confidence: 0.92,
  };
}

function pickMatchingRoutes(query: string) {
  const q = query.toLowerCase();
  const matches = NAGA_ROUTES.filter((r) => {
    const haystack = `${r.code} ${r.name} ${r.stops.map((s) => s.name).join(' ')}`.toLowerCase();
    const keywords = q.split(/\s+/).filter((w) => w.length > 2);
    return keywords.some((k) => haystack.includes(k));
  });
  return (matches.length > 0 ? matches : NAGA_ROUTES.slice(0, 2)).map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    type: r.type,
    fareRegular: r.fareRegular,
    fareDiscounted: r.fareDiscounted,
    frequencyMins: r.frequencyMins,
  }));
}

export function generateTrafficPrediction(traffic: TrafficSegment[], stoplights: Stoplight[]) {
  const hour = new Date().getHours();
  const isRush = (hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 19);
  return {
    window: 'Next 45 minutes',
    rushHourActive: isRush,
    cityCongestionIndex: isRush ? 74 : 42,
    summary: isRush
      ? 'Peak Naga commuter window: Panganiban Dr and Magsaysay Ave expected to slow by 15–25%. Diversion Rd remains fastest.'
      : 'Moderate Naga City flow. Expect minor 3–5 min queues at Concepcion and Peñafrancia intersections.',
    hotspots: traffic.map((t) => ({
      corridor: t.corridor,
      currentLevel: t.level,
      predictedLevel: isRush && t.level === 'moderate' ? 'heavy' : t.level,
      predictedDelayMins: isRush ? t.delayMins + 4 : Math.max(0, t.delayMins - 1),
    })),
    stoplightRiskCount: stoplights.filter((s) => s.status !== 'working').length,
  };
}

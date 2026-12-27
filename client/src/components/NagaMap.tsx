import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, Layers, LocateFixed, Radio, TrafficCone } from 'lucide-react';
import type { Landmark, LiveVehicle, Stoplight, TrafficSegment, TransitRoute } from '../types';

interface NagaMapProps {
  routes: TransitRoute[];
  vehicles: LiveVehicle[];
  traffic: TrafficSegment[];
  stoplights: Stoplight[];
  landmarks: Landmark[];
  selectedRouteId: string | null;
  userPosition: { lat: number; lng: number; accuracy?: number } | null;
  onLocateMe: () => void;
  onSelectVehicle: (v: LiveVehicle) => void;
  onReportStoplight: (sl: Stoplight) => void;
}

type MapLayerMode = 'street' | 'satellite' | 'hybrid';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const NagaMap: React.FC<NagaMapProps> = ({
  routes,
  vehicles,
  traffic,
  stoplights,
  landmarks,
  selectedRouteId,
  userPosition,
  onLocateMe,
  onSelectVehicle,
  onReportStoplight,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const trafficLayerRef = useRef<L.LayerGroup | null>(null);
  const stoplightLayerRef = useRef<L.LayerGroup | null>(null);
  const vehiclesLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite');
  const [showTraffic, setShowTraffic] = useState(true);
  const [showStoplights, setShowStoplights] = useState(true);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.6245, 123.2045],
      zoom: 14,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    routesLayerRef.current = L.layerGroup().addTo(map);
    trafficLayerRef.current = L.layerGroup().addTo(map);
    stoplightLayerRef.current = L.layerGroup().addTo(map);
    vehiclesLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);

    // Subtle landmark pins
    landmarks.forEach((lm) => {
      L.circleMarker([lm.lat, lm.lng], {
        radius: 4,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#0F172A',
        fillOpacity: 0.85,
      })
        .bindTooltip(`${lm.name} (${lm.category})`, { direction: 'top', offset: [0, -4] })
        .addTo(map);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [landmarks]);

  // Switch between Street, Satellite, and Hybrid layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }

    if (layerMode === 'street') {
      tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(map);
    } else {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: '© Esri Satellite',
        }
      ).addTo(map);

      if (layerMode === 'hybrid') {
        labelLayerRef.current = L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19 }
        ).addTo(map);
      }
    }
  }, [layerMode]);

  // Render transit routes
  useEffect(() => {
    const group = routesLayerRef.current;
    if (!group) return;
    group.clearLayers();

    routes.forEach((route) => {
      const isSelected = selectedRouteId === route.id;
      const opacity = selectedRouteId ? (isSelected ? 0.95 : 0.22) : 0.72;
      const weight = isSelected ? 6 : 3.5;

      L.polyline(route.path, {
        color: route.color,
        weight,
        opacity,
        dashArray: route.type === 'tricycle' ? '6 6' : undefined,
      })
        .bindPopup(
          `<div class="map-popup">
            <strong>${escapeHtml(route.code)} · ${escapeHtml(route.name)}</strong><br/>
            <span>Fare: ₱${route.fareRegular} Reg / ₱${route.fareDiscounted} Disc</span><br/>
            <span>Every ${route.frequencyMins} mins · ${escapeHtml(route.operatingHours)}</span>
          </div>`
        )
        .addTo(group);

      if (isSelected && mapRef.current) {
        mapRef.current.fitBounds(L.latLngBounds(route.path), { padding: [40, 40] });
      }
    });
  }, [routes, selectedRouteId]);

  // Render live traffic corridors
  useEffect(() => {
    const group = trafficLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showTraffic) return;

    const colorMap: Record<TrafficSegment['level'], string> = {
      smooth: '#10B981',
      moderate: '#F59E0B',
      heavy: '#F97316',
      gridlock: '#EF4444',
    };

    traffic.forEach((seg) => {
      L.polyline(seg.path, {
        color: colorMap[seg.level],
        weight: 8,
        opacity: 0.52,
      })
        .bindPopup(
          `<div class="map-popup">
            <strong>${escapeHtml(seg.corridor)}</strong><br/>
            <span>Status: ${escapeHtml(seg.level.toUpperCase())} (${seg.avgSpeedKmh} km/h)</span><br/>
            <span>Est. Delay: +${seg.delayMins} mins</span><br/>
            <small>${escapeHtml(seg.note)}</small>
          </div>`
        )
        .addTo(group);
    });
  }, [traffic, showTraffic]);

  // Render stoplight status pins
  useEffect(() => {
    const group = stoplightLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showStoplights) return;

    const statusColor: Record<Stoplight['status'], string> = {
      working: '#10B981',
      long_queue: '#F59E0B',
      blinking: '#F97316',
      outage: '#EF4444',
    };

    stoplights.forEach((sl) => {
      const icon = L.divIcon({
        className: 'stoplight-marker-wrapper',
        html: `<div class="stoplight-dot" style="background:${statusColor[sl.status]};">🚦</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([sl.lat, sl.lng], { icon }).addTo(group);
      marker.on('click', () => onReportStoplight(sl));
    });
  }, [stoplights, showStoplights, onReportStoplight]);

  // Render live vehicles (Jeepneys, E-Jeeps, Tricycles)
  useEffect(() => {
    const group = vehiclesLayerRef.current;
    if (!group) return;
    group.clearLayers();

    vehicles.forEach((v) => {
      const badgeColor =
        v.type === 'ejeep' ? '#059669' : v.type === 'tricycle' ? '#EA580C' : '#0D5C63';
      const emoji = v.type === 'tricycle' ? '🛺' : v.type === 'ejeep' ? '🚐' : '🚙';

      const icon = L.divIcon({
        className: 'vehicle-marker-wrapper',
        html: `<div class="vehicle-pill" style="background:${badgeColor};">
          <span>${emoji}</span>
          <span>${v.routeCode}</span>
        </div>`,
        iconSize: [64, 26],
        iconAnchor: [32, 13],
      });

      const marker = L.marker([v.lat, v.lng], { icon }).addTo(group);
      marker.on('click', () => onSelectVehicle(v));
    });
  }, [vehicles, onSelectVehicle]);

  // Render user GPS satellite position
  useEffect(() => {
    const group = userLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!userPosition) return;

    L.circle([userPosition.lat, userPosition.lng], {
      radius: userPosition.accuracy || 45,
      color: '#2563EB',
      weight: 1,
      fillColor: '#3B82F6',
      fillOpacity: 0.16,
    }).addTo(group);

    const userIcon = L.divIcon({
      className: 'user-gps-wrapper',
      html: `<div class="user-gps-dot"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([userPosition.lat, userPosition.lng], { icon: userIcon })
      .bindTooltip('Your Satellite GPS Location')
      .addTo(group);
  }, [userPosition]);

  const handleRecenter = () => {
    onLocateMe();
    if (mapRef.current && userPosition) {
      mapRef.current.flyTo([userPosition.lat, userPosition.lng], 16, { duration: 0.7 });
    }
  };

  return (
    <div className="map-shell">
      <div ref={mapContainerRef} className="leaflet-canvas" />

      {/* Top Map Controls */}
      <div className="map-controls-top">
        <div className="satellite-badge">
          <Radio size={13} className="pulse-icon" />
          <span>GPS + Satellite Live · Naga City</span>
        </div>

        <div className="layer-switcher" role="group" aria-label="Map layer mode">
          <button
            type="button"
            className={layerMode === 'satellite' ? 'active' : ''}
            onClick={() => setLayerMode('satellite')}
          >
            <Layers size={14} />
            Satellite
          </button>
          <button
            type="button"
            className={layerMode === 'hybrid' ? 'active' : ''}
            onClick={() => setLayerMode('hybrid')}
          >
            <Compass size={14} />
            Hybrid
          </button>
          <button
            type="button"
            className={layerMode === 'street' ? 'active' : ''}
            onClick={() => setLayerMode('street')}
          >
            Street
          </button>
        </div>
      </div>

      {/* Floating Right Controls */}
      <div className="map-controls-right">
        <button
          type="button"
          className={`map-fab ${showTraffic ? 'fab-active' : ''}`}
          onClick={() => setShowTraffic((v) => !v)}
          title="Toggle Traffic Layer"
        >
          <TrafficCone size={18} />
        </button>
        <button
          type="button"
          className={`map-fab ${showStoplights ? 'fab-active' : ''}`}
          onClick={() => setShowStoplights((v) => !v)}
          title="Toggle Stoplights"
        >
          <span style={{ fontSize: 15 }}>🚦</span>
        </button>
        <button
          type="button"
          className="map-fab fab-primary"
          onClick={handleRecenter}
          title="Center on My Satellite GPS"
        >
          <LocateFixed size={18} />
        </button>
      </div>
    </div>
  );
};

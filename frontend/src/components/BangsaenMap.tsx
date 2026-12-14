import React, { useMemo } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { ExternalLink, Navigation, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BURAPHA_UNIV_COORDS, Restaurant, TIER_CONFIG, TierLevel } from '../types';
import { haversineDistanceKm } from '../utils/exportUtils';

function createTierIcon(tier: TierLevel) {
  const color = TIER_CONFIG[tier]?.hex || '#64748B';
  const label = tier === 'UNRANKED' ? '?' : tier;
  return L.divIcon({
    className: 'custom-tier-marker',
    html: `<div style="
      width:34px;height:34px;border-radius:9999px;
      background:${color};color:#fff;font-weight:900;font-size:14px;
      display:flex;align-items:center;justify-content:center;
      border:3px solid #090D16;box-shadow:0 6px 14px rgba(0,0,0,0.55);
    ">${label}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  });
}

const buraphaIcon = L.divIcon({
  className: 'burapha-marker',
  html: `<div style="
    padding:4px 8px;border-radius:9999px;background:#FACC15;color:#0F172A;
    font-weight:800;font-size:11px;white-space:nowrap;border:2px solid #090D16;
    box-shadow:0 4px 12px rgba(0,0,0,0.45);
  ">🎓 ม.บูรพา</div>`,
  iconSize: [90, 26],
  iconAnchor: [45, 13],
});

interface BangsaenMapProps {
  restaurants: Restaurant[];
  nearBuraphaOnly?: boolean;
  radiusKm?: number;
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
}

export const BangsaenMap: React.FC<BangsaenMapProps> = ({
  restaurants,
  nearBuraphaOnly = false,
  radiusKm = 1.6,
  heightClass = 'h-[540px]',
  center = [13.2805, 100.925],
  zoom = 14,
}) => {
  const mappable = useMemo(
    () =>
      restaurants.filter((r) => {
        if (r.latitude === null || r.longitude === null) return false;
        if (!nearBuraphaOnly) return true;
        const dist = haversineDistanceKm(
          BURAPHA_UNIV_COORDS.lat,
          BURAPHA_UNIV_COORDS.lng,
          r.latitude,
          r.longitude
        );
        return dist <= radiusKm;
      }),
    [restaurants, nearBuraphaOnly, radiusKm]
  );

  return (
    <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-arena-border shadow-xl`}>
      <MapContainer center={center} zoom={zoom} className="w-full h-full z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Burapha University Reference Pin & Radius */}
        <Marker position={[BURAPHA_UNIV_COORDS.lat, BURAPHA_UNIV_COORDS.lng]} icon={buraphaIcon}>
          <Popup>
            <div className="text-xs space-y-1">
              <div className="font-bold text-amber-300">{BURAPHA_UNIV_COORDS.name}</div>
              <div className="text-slate-300">จุดอ้างอิงค้นหาร้านกะเพราหมูกรอบรอบมหาวิทยาลัย</div>
            </div>
          </Popup>
        </Marker>

        {nearBuraphaOnly && (
          <Circle
            center={[BURAPHA_UNIV_COORDS.lat, BURAPHA_UNIV_COORDS.lng]}
            radius={radiusKm * 1000}
            pathOptions={{ color: '#FACC15', fillColor: '#FACC15', fillOpacity: 0.08 }}
          />
        )}

        {mappable.map((r) => {
          const distFromBuu = haversineDistanceKm(
            BURAPHA_UNIV_COORDS.lat,
            BURAPHA_UNIV_COORDS.lng,
            r.latitude!,
            r.longitude!
          );
          const gmapsUrl =
            r.google_maps_url ||
            `https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`;

          return (
            <Marker
              key={r.id}
              position={[r.latitude!, r.longitude!]}
              icon={createTierIcon(r.tier)}
            >
              <Popup minWidth={230}>
                <div className="space-y-2 text-xs">
                  <img
                    src={r.food_image_url || r.storefront_image_url}
                    alt={r.name}
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${TIER_CONFIG[r.tier].badgeClass}`}>
                      {r.tier} Tier
                    </span>
                    <span className="text-amber-300 font-bold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {r.scores.total_score !== null ? r.scores.total_score.toFixed(2) : '-'}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-white">{r.name}</div>
                  <div className="text-slate-300">
                    ราคา: {r.price_range} • ห่าง ม.บูรพา {distFromBuu} กม.
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      to={`/restaurants/${r.id}`}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-rose-600 text-white text-center font-semibold hover:bg-rose-500 flex items-center justify-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>รายละเอียด</span>
                    </Link>
                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-1.5 px-2 rounded-lg bg-slate-800 text-emerald-300 border border-emerald-500/30 text-center font-semibold hover:bg-slate-700 flex items-center justify-center gap-1"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Google Maps</span>
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

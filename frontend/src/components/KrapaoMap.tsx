import React from 'react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { ExternalLink, Navigation, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Restaurant } from '../types';

function makeScoreIcon(score: number, isFavorite: boolean) {
  const bg = isFavorite ? '#F59E0B' : score >= 8.5 ? '#EA580C' : '#44403C';
  const fg = isFavorite ? '#0C0A09' : '#FAFAF9';
  return L.divIcon({
    className: 'krapao-pin',
    html: `<div style="
      padding:3px 8px;border-radius:9999px;background:${bg};color:${fg};
      font-weight:800;font-size:12px;border:2px solid #0C0A09;
      box-shadow:0 6px 14px rgba(0,0,0,0.55);white-space:nowrap;
    ">★ ${score.toFixed(1)}</div>`,
    iconSize: [52, 26],
    iconAnchor: [26, 13],
  });
}

interface Props {
  restaurants: Restaurant[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
}

export const KrapaoMap: React.FC<Props> = ({
  restaurants,
  center = [13.2815, 100.9242],
  zoom = 13,
  heightClass = 'h-[520px]',
}) => {
  const mappable = restaurants.filter(
    (r) => r.latitude !== null && r.longitude !== null
  );

  const mapCenter: [number, number] =
    mappable.length === 1
      ? [mappable[0].latitude!, mappable[0].longitude!]
      : center;

  return (
    <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-obsidian-border shadow-xl`}>
      <MapContainer center={mapCenter} zoom={zoom} className="w-full h-full z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {mappable.map((r) => {
          const gmaps = `https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`;
          return (
            <Marker
              key={r.id}
              position={[r.latitude!, r.longitude!]}
              icon={makeScoreIcon(r.total_score, r.is_favorite)}
            >
              <Popup minWidth={220}>
                <div className="space-y-2 text-xs">
                  {r.cover_image_url && (
                    <img
                      src={r.cover_image_url}
                      alt={r.name}
                      className="w-full h-24 object-cover rounded-lg"
                    />
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-amber-400 font-bold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {r.total_score.toFixed(2)} / 10
                    </span>
                    <span className="text-stone-400">
                      {r.price_thb !== null ? `${r.price_thb} ฿` : ''}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-white">{r.name}</div>
                  <div className="text-stone-400">{r.area_zone || r.address}</div>
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      to={`/restaurant/${r.id}`}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500 text-stone-950 font-bold text-center flex items-center justify-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>อ่านรีวิว</span>
                    </Link>
                    <a
                      href={gmaps}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-1.5 px-2 rounded-lg bg-obsidian-800 text-stone-200 border border-obsidian-border text-center flex items-center justify-center gap-1"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Maps</span>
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

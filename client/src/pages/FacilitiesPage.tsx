import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Navigation, CheckCircle2, Clock, Phone, Plus, Search, Crosshair } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

// Fix default Leaflet marker icon in Vite builds
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
});

interface UserLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  label?: string;
}

function MapController({
  coords,
  pickMode,
  onPick
}: {
  coords: UserLocation | null;
  pickMode: boolean;
  onPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (coords) {
      map.flyTo([coords.lat, coords.lng], Math.max(map.getZoom(), 14), { duration: 0.8 });
    }
  }, [coords?.lat, coords?.lng, map]);

  useMapEvents({
    click(e) {
      if (pickMode) {
        onPick(e.latlng.lat, e.latlng.lng);
      }
    }
  });

  return null;
}

export function FacilitiesPage() {
  const { user } = useAuth();
  const [facilities, setFacilities] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [filterCat, setFilterCat] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [userCoords, setUserCoords] = useState<UserLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [areaQuery, setAreaQuery] = useState('');
  const [searchingArea, setSearchingArea] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [facilityType, setFacilityType] = useState('Material Recovery Facility');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('12.9716');
  const [lng, setLng] = useState('77.5946');
  const [hours, setHours] = useState('Mon-Sat 09:00 AM - 06:00 PM');
  const [phone, setPhone] = useState('');

  const loadFacilities = async () => {
    const params = new URLSearchParams();
    if (filterCat) params.set('category', filterCat);
    if (verifiedOnly) params.set('verified_only', 'true');
    if (userCoords) {
      params.set('lat', String(userCoords.lat));
      params.set('lng', String(userCoords.lng));
    }
    const res = await apiFetch<{ facilities: any[] }>(`/facilities?${params.toString()}`);
    setFacilities(res.facilities);
  };

  useEffect(() => {
    apiFetch<{ categories: any[] }>('/waste/categories').then(d => setCategories(d.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    loadFacilities().catch(() => {});
  }, [filterCat, verifiedOnly, userCoords]);

  const applyGeolocation = (pos: GeolocationPosition, modeLabel: string) => {
    const { latitude, longitude, accuracy } = pos.coords;
    console.log(`[Geolocation:${modeLabel}] lat=${latitude}, lng=${longitude}, accuracy=${accuracy}m`);
    setUserCoords({
      lat: latitude,
      lng: longitude,
      accuracy,
      label: `Your Location (±${Math.round(accuracy)}m)`
    });
    setLocationError('');
    setLocating(false);
  };

  const formatGeoError = (err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      return 'Location permission denied. Enable browser location or search/pick your area manually.';
    }
    if (err.code === err.TIMEOUT) {
      return 'Location request timed out. Try searching your area or picking a point on the map.';
    }
    return err.message || 'Unable to determine your location. Try searching your area or picking on the map.';
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported by this browser. Use area search or Pick on Map.';
      console.error('[Geolocation]', msg);
      setLocationError(msg);
      return;
    }

    setLocating(true);
    setLocationError('');
    setPickMode(false);

    navigator.geolocation.getCurrentPosition(
      pos => applyGeolocation(pos, 'highAccuracy'),
      err => {
        console.warn(`[Geolocation:highAccuracy] GeolocationPositionError code=${err.code}, message=${err.message}`);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(formatGeoError(err));
          setLocating(false);
          return;
        }
        // Fallback to lower-accuracy network/Wi-Fi positioning
        navigator.geolocation.getCurrentPosition(
          pos => applyGeolocation(pos, 'lowAccuracyFallback'),
          fallbackErr => {
            console.error(
              `[Geolocation:lowAccuracyFallback] GeolocationPositionError code=${fallbackErr.code}, message=${fallbackErr.message}`
            );
            setLocationError(formatGeoError(fallbackErr));
            setLocating(false);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleAreaSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = areaQuery.trim();
    if (!q) return;
    setSearchingArea(true);
    setLocationError('');
    setPickMode(false);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) throw new Error(`Area search failed (${res.status})`);
      const results = await res.json();
      if (!Array.isArray(results) || results.length === 0) {
        setLocationError(`No location found for "${q}". Try another area name or Pick on Map.`);
        return;
      }
      const parsedLat = Number(results[0].lat);
      const parsedLng = Number(results[0].lon);
      console.log(`[AreaSearch] query="${q}" -> lat=${parsedLat}, lng=${parsedLng}`);
      setUserCoords({
        lat: parsedLat,
        lng: parsedLng,
        label: results[0].display_name?.split(',').slice(0, 2).join(',') || q
      });
    } catch (err: any) {
      setLocationError(err.message || 'Area search failed. Try Pick on Map.');
    } finally {
      setSearchingArea(false);
    }
  };

  const handleMapPick = (pickedLat: number, pickedLng: number) => {
    console.log(`[PickOnMap] lat=${pickedLat}, lng=${pickedLng}`);
    setUserCoords({
      lat: pickedLat,
      lng: pickedLng,
      label: 'Pinned Location'
    });
    setPickMode(false);
    setLocationError('');
  };

  const handleAddFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/facilities', {
      method: 'POST',
      body: JSON.stringify({
        name,
        facility_type: facilityType,
        address,
        latitude: Number(lat),
        longitude: Number(lng),
        operating_hours: hours,
        phone,
        accepted_categories: filterCat ? [filterCat] : ['plastic', 'paper-cardboard']
      })
    });
    setShowAdd(false);
    setName('');
    setAddress('');
    await loadFacilities();
  };

  const center: [number, number] = userCoords
    ? [userCoords.lat, userCoords.lng]
    : facilities.length > 0
      ? [facilities[0].latitude, facilities[0].longitude]
      : [12.9716, 77.5946];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Recycling Centre Finder</h1>
          <p className="text-sm text-slate-600 mt-1">
            Locate verified recycling, e-waste, battery, and composting facilities near you.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={locateMe}
            disabled={locating}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-60"
          >
            <MapPin className="w-4 h-4 text-emerald-700" /> {locating ? 'Locating...' : 'Use My Location'}
          </button>
          <button
            type="button"
            onClick={() => setPickMode(p => !p)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              pickMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="w-4 h-4" /> {pickMode ? 'Click Map to Set Pin...' : 'Pick on Map'}
          </button>
          {(user?.role === 'facility_manager' || user?.role === 'admin') && (
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Register Facility
            </button>
          )}
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAddFacility} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm grid sm:grid-cols-3 gap-3">
          <input value={name} onChange={e => setName(e.target.value)} required placeholder="Facility Name" className="px-3 py-2 text-sm border rounded-lg" />
          <select value={facilityType} onChange={e => setFacilityType(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white">
            <option>Material Recovery Facility</option>
            <option>E-Waste & Battery Specialist</option>
            <option>Composting & Biogas Center</option>
            <option>C&D and Special Waste Center</option>
          </select>
          <input value={address} onChange={e => setAddress(e.target.value)} required placeholder="Full Address" className="px-3 py-2 text-sm border rounded-lg" />
          <input value={lat} onChange={e => setLat(e.target.value)} required placeholder="Latitude" className="px-3 py-2 text-sm border rounded-lg" />
          <input value={lng} onChange={e => setLng(e.target.value)} required placeholder="Longitude" className="px-3 py-2 text-sm border rounded-lg" />
          <input value={hours} onChange={e => setHours(e.target.value)} required placeholder="Operating Hours" className="px-3 py-2 text-sm border rounded-lg" />
          <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Contact Phone" className="px-3 py-2 text-sm border rounded-lg" />
          <button type="submit" className="sm:col-span-2 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
            Submit Facility
          </button>
        </form>
      )}

      {locationError && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
          {locationError}
        </div>
      )}

      {/* Filters & Manual Area Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4">
        <form onSubmit={handleAreaSearch} className="flex items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={areaQuery}
              onChange={e => setAreaQuery(e.target.value)}
              placeholder="Search area or address (e.g., Indiranagar, Bengaluru)"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={searchingArea}
            className="px-3.5 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 disabled:opacity-60"
          >
            {searchingArea ? 'Searching...' : 'Set Area'}
          </button>
        </form>

        <select
          value={filterCat}
          onChange={e => setFilterCat(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Waste Categories</option>
          {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} className="rounded text-emerald-700" />
          <span>Verified Facilities Only</span>
        </label>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Map */}
        <div className="lg:col-span-2 h-[460px] rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
          <MapContainer center={center} zoom={12} className={`h-full w-full ${pickMode ? 'cursor-crosshair' : ''}`}>
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapController coords={userCoords} pickMode={pickMode} onPick={handleMapPick} />
            {userCoords && (
              <>
                {userCoords.accuracy && (
                  <Circle
                    center={[userCoords.lat, userCoords.lng]}
                    radius={Math.min(userCoords.accuracy, 2000)}
                    pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.12, weight: 1 }}
                  />
                )}
                <CircleMarker
                  center={[userCoords.lat, userCoords.lng]}
                  radius={9}
                  pathOptions={{ color: '#ffffff', fillColor: '#2563eb', fillOpacity: 1, weight: 3 }}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-blue-700">{userCoords.label || 'Your Location'}</div>
                      <div className="text-slate-600">
                        {userCoords.lat.toFixed(5)}, {userCoords.lng.toFixed(5)}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              </>
            )}
            {facilities.map(f => (
              <Marker key={f.id} position={[f.latitude, f.longitude]}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-slate-900">{f.name}</div>
                    <div className="text-emerald-700 font-semibold">{f.facility_type} ({f.verification_status})</div>
                    <div>{f.address}</div>
                    <div>{f.operating_hours}</div>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${f.latitude},${f.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 font-bold underline block pt-1"
                    >
                      Navigate
                    </a>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Facility List */}
        <div className="space-y-3 max-h-[460px] overflow-y-auto">
          {facilities.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
              No facilities match your current filter.
            </div>
          ) : (
            facilities.map(f => (
              <div key={f.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">{f.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 shrink-0 ${
                    f.verification_status === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    <CheckCircle2 className="w-3 h-3" /> {f.verification_status}
                  </span>
                </div>
                <div className="text-xs text-emerald-700 font-medium">{f.facility_type}</div>
                <div className="text-xs text-slate-600">{f.address}</div>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {f.operating_hours}</span>
                  {f.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {f.phone}</span>}
                  {f.distance_km != null && <span className="font-bold text-emerald-700">{f.distance_km} km away</span>}
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${f.latitude},${f.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline pt-1"
                >
                  <Navigation className="w-3.5 h-3.5" /> Get Directions
                </a>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

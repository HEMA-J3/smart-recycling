import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Upload, ScanLine, AlertCircle, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';
import { apiFetch, uploadImage } from '../lib/api';

export function ScannerPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [imagePreview, setImagePreview] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [itemName, setItemName] = useState('');
  const [weightKg, setWeightKg] = useState('1.0');
  const [locationText, setLocationText] = useState('');
  const [saving, setSaving] = useState(false);
  const [loggedReport, setLoggedReport] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ categories: any[] }>('/waste/categories')
      .then(d => {
        setCategories(d.categories);
        if (d.categories.length > 0) setSelectedSlug(d.categories[0].slug);
      })
      .catch(() => {});

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError('Camera access denied or unavailable. You can upload an image instead.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setImagePreview(dataUrl);
      setImageBase64(dataUrl);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      setImagePreview(res);
      setImageBase64(res);
    };
    reader.readAsDataURL(file);

    try {
      const url = await uploadImage(file);
      setUploadedUrl(url);
    } catch {
      // imageBase64 still works
    }
  };

  const runScan = async () => {
    setError('');
    setScanning(true);
    setScanResult(null);
    setLoggedReport(null);
    try {
      const data = await apiFetch<any>('/ai/scan-waste', {
        method: 'POST',
        body: JSON.stringify({ imageBase64, imageUrl: uploadedUrl })
      });
      setScanResult(data);
      if (data.prediction) {
        setSelectedSlug(data.prediction.category_slug);
        setItemName(data.prediction.detected_item);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const logWasteReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await apiFetch<{ report: any }>('/waste/reports', {
        method: 'POST',
        body: JSON.stringify({
          category_slug: selectedSlug,
          item_name: itemName || activeCategory?.name || 'Waste Item',
          estimated_weight_kg: Number(weightKg) || 1.0,
          image_url: uploadedUrl,
          ai_confidence: scanResult?.prediction?.confidence ?? null,
          ai_verified_by_user: true,
          location_text: locationText
        })
      });
      setLoggedReport(data.report);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeCategory = categories.find(c => c.slug === selectedSlug);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Waste Scanner & Identification</h1>
        <p className="text-sm text-slate-600 mt-1">
          Capture or upload a waste photo to identify its category, safety precautions, and disposal method.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Camera / Upload */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={startCamera}
              className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Camera className="w-4 h-4" /> Open Camera
            </button>
            <label className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" /> Upload Image
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {cameraActive && (
            <div className="space-y-3">
              <video ref={videoRef} autoPlay playsInline className="w-full rounded-xl bg-black max-h-72 object-cover" />
              <button
                type="button"
                onClick={capturePhoto}
                className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-semibold text-sm"
              >
                Capture Photograph
              </button>
            </div>
          )}

          {imagePreview && !cameraActive && (
            <div className="space-y-3">
              <img src={imagePreview} alt="Waste preview" className="w-full rounded-xl max-h-72 object-contain bg-slate-100 border border-slate-200" />
              <button
                type="button"
                onClick={runScan}
                disabled={scanning}
                className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <ScanLine className="w-4 h-4" /> {scanning ? 'Analyzing Waste...' : 'Identify Waste'}
              </button>
            </div>
          )}

          {!imagePreview && !cameraActive && (
            <div className="h-56 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-sm">
              <ScanLine className="w-8 h-8 mb-2" />
              <span>Open camera or upload a photo to scan</span>
            </div>
          )}
        </div>

        {/* Right: Results & Verification Form */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          {scanResult && !scanResult.aiConfigured && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">AI Vision API Not Configured</div>
                <p className="mt-0.5">{scanResult.message}</p>
              </div>
            </div>
          )}

          {scanResult?.prediction && (
            <div className={`p-4 rounded-xl border ${scanResult.requiresVerification ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  {scanResult.prediction.disposal_type}
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  Confidence: {Math.round((scanResult.prediction.confidence || 0) * 100)}%
                </span>
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">{scanResult.prediction.detected_item}</div>
              {scanResult.requiresVerification && (
                <p className="text-xs text-amber-800 mt-1 font-medium">
                  Prediction confidence is uncertain — please verify the category below before logging.
                </p>
              )}
            </div>
          )}

          <form onSubmit={logWasteReport} className="space-y-3">
            <h2 className="font-bold text-slate-900 text-sm">Verify & Log Waste Item</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Waste Category (12 Streams)</label>
              <select
                value={selectedSlug}
                onChange={e => setSelectedSlug(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {categories.map(c => (
                  <option key={c.slug} value={c.slug}>{c.name} ({c.disposal_type})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
                <input
                  value={itemName}
                  onChange={e => setItemName(e.target.value)}
                  required
                  placeholder="e.g. PET Bottles"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Est. Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={weightKg}
                  onChange={e => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location / Neighborhood</label>
              <input
                value={locationText}
                onChange={e => setLocationText(e.target.value)}
                placeholder="e.g. Indiranagar 12th Main"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {activeCategory && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div><strong className="text-slate-800">Disposal Method:</strong> {activeCategory.disposal_recommendations}</div>
                <div className="flex items-start gap-1.5 text-amber-800">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span><strong>Safety:</strong> {activeCategory.safety_precautions}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm"
            >
              {saving ? 'Logging...' : 'Log Waste & Generate Tracking ID'}
            </button>
          </form>

          {loggedReport && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Logged! Tracking ID: <span className="font-mono">{loggedReport.tracking_id}</span>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <Link to={`/tracker?id=${loggedReport.tracking_id}`} className="text-emerald-700 hover:underline flex items-center gap-1">
                  Track Lifecycle <ArrowRight className="w-3 h-3" />
                </Link>
                <Link to="/collections" className="text-emerald-700 hover:underline flex items-center gap-1">
                  Request Pickup <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

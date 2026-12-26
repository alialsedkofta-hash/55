/// <reference types="google.maps" />
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Crosshair,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route,
  Wrench,
  Zap,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import type { BidRequest, Job, TradeInfo } from '../types/hirfa';
import {
  DEFAULT_CRAFTSMAN_ORIGIN,
  getDistrictCoordinates,
  haversineDistanceKm,
  type LatLngPoint,
} from '../data/cairoLocations';
import { formatCurrencyEGP, toArabicDigits } from '../utils/format';

interface TrackingMapViewProps {
  jobs: Job[];
  bids: BidRequest[];
  trades: TradeInfo[];
  darkMode: boolean;
  initialTargetId?: string | null;
  onClearInitialTarget?: () => void;
  onOpenJobSheet: (job: Job) => void;
  onShowToast: (message: string) => void;
}

type DestinationKind = 'accepted' | 'pending' | 'urgent' | 'job';
type FilterMode = 'all' | 'requests' | 'jobs';

interface MapDestination {
  id: string;
  jobId: string;
  title: string;
  district: string;
  clientName: string;
  tradeLabel: string;
  price: number | null;
  kind: DestinationKind;
  badgeLabel: string;
  position: LatLngPoint;
  sourceJob?: Job;
  sourceBid?: BidRequest;
}

interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  path: LatLngPoint[];
  source: 'google' | 'approx';
}

// Module-level constant so APIProvider never re-runs its loader effect on re-renders.
// 'routes' is loaded independently by useMapsLibrary('routes') inside RouteTracker so
// a slow or unavailable Routes library never blocks the map itself from rendering.
const MAP_LIBRARIES: string[] = ['marker'];

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function isQuotaError(err: unknown): boolean {
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object' && err !== null
      ? JSON.stringify(err)
      : String(err);
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceededError') ||
    text.includes('OverQuotaMapError')
  );
}

function interpolateLine(
  start: LatLngPoint,
  end: LatLngPoint,
  steps = 28
): LatLngPoint[] {
  const pts: LatLngPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({
      lat: start.lat + (end.lat - start.lat) * t,
      lng: start.lng + (end.lng - start.lng) * t,
    });
  }
  return pts;
}

function samplePath(path: LatLngPoint[], progress: number): LatLngPoint {
  if (path.length === 0) return DEFAULT_CRAFTSMAN_ORIGIN;
  if (path.length === 1 || progress <= 0) return path[0];
  if (progress >= 1) return path[path.length - 1];
  const scaled = progress * (path.length - 1);
  const idx = Math.floor(scaled);
  const nextIdx = Math.min(idx + 1, path.length - 1);
  const frac = scaled - idx;
  return {
    lat: path[idx].lat + (path[nextIdx].lat - path[idx].lat) * frac,
    lng: path[idx].lng + (path[nextIdx].lng - path[idx].lng) * frac,
  };
}

function getMarkerColors(kind: DestinationKind): {
  bg: string;
  ring: string;
  text: string;
} {
  if (kind === 'accepted') {
    return {
      bg: 'bg-[#005C55]',
      ring: 'ring-[#005C55]/25',
      text: 'text-white',
    };
  }
  if (kind === 'pending') {
    return {
      bg: 'bg-[#0F766E]',
      ring: 'ring-[#0F766E]/25',
      text: 'text-white',
    };
  }
  if (kind === 'urgent') {
    return {
      bg: 'bg-[#A50030]',
      ring: 'ring-[#A50030]/25',
      text: 'text-white',
    };
  }
  return {
    bg: 'bg-[#334155]',
    ring: 'ring-[#334155]/20',
    text: 'text-white',
  };
}

interface RouteTrackerProps {
  origin: LatLngPoint;
  destination: LatLngPoint | null;
  darkMode: boolean;
  onRouteResolved: (metrics: RouteMetrics | null, errorMsg: string | null) => void;
  onLoadingChange: (loading: boolean) => void;
}

/**
 * Computes and draws a driving route using the modern Routes API JS SDK
 * (`routesLib.Route.computeRoutes` + `createPolylines()`).
 * Uses primitive dependencies + refs to prevent infinite request loops.
 */
function RouteTracker({
  origin,
  destination,
  darkMode,
  onRouteResolved,
  onLoadingChange,
}: RouteTrackerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const fallbackLineRef = useRef<google.maps.Polyline | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const onRouteResolvedRef = useRef(onRouteResolved);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const darkModeRef = useRef(darkMode);

  useEffect(() => {
    onRouteResolvedRef.current = onRouteResolved;
    onLoadingChangeRef.current = onLoadingChange;
    darkModeRef.current = darkMode;
  });

  // Recolor existing polylines when dark mode changes without re-fetching the route
  useEffect(() => {
    const strokeColor = darkMode ? '#5EEAD4' : '#005C55';
    polylinesRef.current.forEach((p) => {
      p.setOptions({ strokeColor });
    });
    if (fallbackLineRef.current) {
      fallbackLineRef.current.setOptions({ strokeColor });
    }
  }, [darkMode]);

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination?.lat ?? null;
  const destLng = destination?.lng ?? null;

  useEffect(() => {
    const clearOverlays = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      if (fallbackLineRef.current) {
        fallbackLineRef.current.setMap(null);
        fallbackLineRef.current = null;
      }
    };

    if (destLat === null || destLng === null) {
      clearOverlays();
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onLoadingChangeRef.current(false);
      onRouteResolvedRef.current(null, null);
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      if (fallbackLineRef.current && fallbackLineRef.current.getMap() !== map) {
        fallbackLineRef.current.setMap(map);
      }
      onLoadingChangeRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearOverlays();
      lastFetchedKeyRef.current = null;
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING' as google.maps.TravelModeString,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onLoadingChangeRef.current(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          const approxPts = interpolateLine(
            { lat: originLat, lng: originLng },
            { lat: destLat, lng: destLng }
          );
          const straightKm = haversineDistanceKm(
            { lat: originLat, lng: originLng },
            { lat: destLat, lng: destLng }
          );
          onRouteResolvedRef.current(
            {
              distanceMeters: Math.round(straightKm * 1000),
              durationMillis: Math.round((straightKm / 30) * 3600000),
              path: approxPts,
              source: 'approx',
            },
            'لم يُعثر على مسار طرق مباشر، تم عرض خط تقريبي.'
          );
          return;
        }

        const strokeColor = darkModeRef.current ? '#5EEAD4' : '#005C55';
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor,
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, {
            top: 56,
            right: 48,
            bottom: 92,
            left: 48,
          });
        }

        const decodedPath: LatLngPoint[] = (primaryRoute.path ?? []).map(
          (pt) => ({ lat: pt.lat, lng: pt.lng })
        );
        const usablePath =
          decodedPath.length >= 2
            ? decodedPath
            : interpolateLine(
                { lat: originLat, lng: originLng },
                { lat: destLat, lng: destLng }
              );

        onRouteResolvedRef.current(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            path: usablePath,
            source: 'google',
          },
          null
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Latch on failure so failed/quota-limited requests never auto-retry
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }

        const approxPts = interpolateLine(
          { lat: originLat, lng: originLng },
          { lat: destLat, lng: destLng }
        );
        const strokeColor = darkModeRef.current ? '#5EEAD4' : '#005C55';
        const dashedLine = new google.maps.Polyline({
          path: approxPts,
          geodesic: true,
          strokeColor,
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.85,
                strokeWeight: 3,
                scale: 3,
              },
              offset: '0',
              repeat: '14px',
            },
          ],
          map,
        });
        fallbackLineRef.current = dashedLine;

        const bounds = new google.maps.LatLngBounds();
        bounds.extend({ lat: originLat, lng: originLng });
        bounds.extend({ lat: destLat, lng: destLng });
        map.fitBounds(bounds, { top: 56, right: 48, bottom: 92, left: 48 });

        const straightKm = haversineDistanceKm(
          { lat: originLat, lng: originLng },
          { lat: destLat, lng: destLng }
        );
        onRouteResolvedRef.current(
          {
            distanceMeters: Math.round(straightKm * 1000),
            durationMillis: Math.round((straightKm / 28) * 3600000),
            path: approxPts,
            source: 'approx',
          },
          'تعذّر حساب مسار الطرق حالياً، يتم عرض مسار تقريبي مباشر.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      if (fallbackLineRef.current) {
        fallbackLineRef.current.setMap(null);
        fallbackLineRef.current = null;
      }
    };
  }, []);

  return null;
}

interface MapCameraHelperProps {
  focusTarget: LatLngPoint | null;
  focusSeq: number;
}

function MapCameraHelper({ focusTarget, focusSeq }: MapCameraHelperProps) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusTarget || focusSeq === 0) return;
    map.panTo(focusTarget);
    const zoom = map.getZoom() ?? 12;
    if (zoom < 13) map.setZoom(13);
  }, [map, focusTarget, focusSeq]);
  return null;
}

function MapStatusOverlay({ externalError }: { externalError: string | null }) {
  const status = useApiLoadingStatus();

  if (externalError || status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 p-6 text-center bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95">
        <AlertCircle className="w-9 h-9 text-light-error dark:text-dark-error" aria-hidden="true" />
        <p className="font-title font-semibold text-[15px] text-light-on-surface dark:text-dark-on-surface">
          {status === APILoadingStatus.AUTH_FAILURE
            ? 'تعذّر التحقق من مفتاح خرائط Google'
            : 'تعذّر تحميل خرائط Google حالياً'}
        </p>
        <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
          {externalError ??
            'تحقق من اتصال الإنترنت أو إعدادات صلاحية المفتاح والنطاق، ثم أعد تحميل الصفحة.'}
        </p>
      </div>
    );
  }

  if (status === APILoadingStatus.NOT_LOADED || status === APILoadingStatus.LOADING) {
    return (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 backdrop-blur-[1px] pointer-events-none">
        <div
          className="w-8 h-8 rounded-full border-3 border-light-primary/30 border-t-light-primary dark:border-dark-primary/30 dark:border-t-dark-primary animate-spin"
          aria-hidden="true"
        />
        <span className="font-body font-medium text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          جاري تحميل خريطة Google...
        </span>
      </div>
    );
  }

  return null;
}

interface DestinationMarkerProps {
  dest: MapDestination;
  selected: boolean;
  infoOpen: boolean;
  onSelect: () => void;
  onCloseInfo: () => void;
  onOpenDetails: () => void;
}

function DestinationMarker({
  dest,
  selected,
  infoOpen,
  onSelect,
  onCloseInfo,
  onOpenDetails,
}: DestinationMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = getMarkerColors(dest.kind);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={dest.position}
        title={`${dest.title} — ${dest.district}`}
        zIndex={selected ? 50 : dest.kind === 'accepted' ? 30 : 10}
        onClick={onSelect}
      >
        <div
          className={`flex flex-col items-center transition-transform duration-150 ${
            selected ? 'scale-115' : 'hover:scale-105'
          }`}
        >
          <div
            className={`flex items-center justify-center w-9 h-9 rounded-full shadow-lg border-2 border-white ring-4 ${colors.bg} ${colors.ring} ${colors.text}`}
          >
            {dest.kind === 'urgent' ? (
              <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
            ) : dest.kind === 'accepted' ? (
              <Wrench className="w-4 h-4" aria-hidden="true" />
            ) : (
              <MapPin className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <span
            className={`w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent -mt-0.5 ${
              dest.kind === 'urgent'
                ? 'border-t-[#A50030]'
                : dest.kind === 'accepted'
                ? 'border-t-[#005C55]'
                : dest.kind === 'pending'
                ? 'border-t-[#0F766E]'
                : 'border-t-[#334155]'
            }`}
            aria-hidden="true"
          />
        </div>
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={250}
          onCloseClick={onCloseInfo}
        >
          <div dir="rtl" className="font-body text-right p-0.5 text-slate-900">
            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
              <span className="inline-block px-2 py-0.5 rounded-full bg-teal-50 text-teal-900 text-[11px] font-bold">
                {dest.tradeLabel}
              </span>
              <span className="text-[11px] text-slate-600 font-medium">
                {dest.badgeLabel}
              </span>
            </div>
            <p className="font-bold text-[13px] leading-snug text-slate-900 mb-1">
              {dest.title}
            </p>
            <p className="text-[12px] text-slate-600 mb-1.5">
              {dest.clientName} · {dest.district}
            </p>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
              <span className="font-bold text-[12px] text-teal-800 tabular-nums">
                {dest.price !== null
                  ? formatCurrencyEGP(dest.price)
                  : 'بعد المعاينة'}
              </span>
              <button
                type="button"
                onClick={onOpenDetails}
                className="text-[12px] font-bold text-teal-800 hover:underline cursor-pointer"
              >
                التفاصيل
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface CraftsmanMarkerProps {
  position: LatLngPoint;
  isSimulating: boolean;
  isLiveGps: boolean;
}

function CraftsmanMarker({
  position,
  isSimulating,
  isLiveGps,
}: CraftsmanMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={isLiveGps ? 'موقعك الحالي (GPS)' : 'موقع الحرفي'}
        zIndex={100}
        onClick={() => setOpen((prev) => !prev)}
      >
        <div className="relative flex items-center justify-center">
          {(isSimulating || isLiveGps) && (
            <span
              aria-hidden="true"
              className="absolute w-12 h-12 rounded-full bg-[#005C55]/25 animate-ping"
            />
          )}
          <div className="relative w-10 h-10 rounded-full bg-[#005C55] border-[3px] border-white shadow-xl flex items-center justify-center text-white">
            <Navigation className="w-4 h-4 -rotate-45" aria-hidden="true" />
          </div>
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={210}
          onCloseClick={() => setOpen(false)}
        >
          <div dir="rtl" className="font-body text-right text-slate-900 p-0.5">
            <p className="font-bold text-[13px] mb-0.5">
              {isSimulating
                ? 'الحرفي في الطريق (محاكاة)'
                : isLiveGps
                ? 'موقعك الحالي (GPS)'
                : 'نقطة انطلاق الحرفي'}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function TrackingMapView({
  jobs,
  bids,
  trades,
  darkMode,
  initialTargetId,
  onClearInitialTarget,
  onOpenJobSheet,
  onShowToast,
}: TrackingMapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [filter, setFilter] = useState<FilterMode>('all');
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [origin, setOrigin] = useState<LatLngPoint>(DEFAULT_CRAFTSMAN_ORIGIN);
  const [isLiveGps, setIsLiveGps] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [infoOpenId, setInfoOpenId] = useState<string | null>(null);

  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);

  const [simRunning, setSimRunning] = useState(false);
  const [simProgress, setSimProgress] = useState(0);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);

  const [focusTarget, setFocusTarget] = useState<LatLngPoint | null>(null);
  const [focusSeq, setFocusSeq] = useState(0);

  const tradeLabelById = useMemo(() => {
    const record: Record<string, string> = {};
    trades.forEach((t) => {
      record[t.id] = t.shortLabel;
    });
    return record;
  }, [trades]);

  const destinations = useMemo<MapDestination[]>(() => {
    const list: MapDestination[] = [];
    const seenJobIds: Record<string, boolean> = {};

    // Prioritize active bids (accepted first, then pending)
    bids.forEach((bid) => {
      if (bid.status !== 'accepted' && bid.status !== 'pending') return;
      const matchedJob = jobs.find((j) => j.id === bid.jobId);
      seenJobIds[bid.jobId] = true;
      list.push({
        id: bid.jobId,
        jobId: bid.jobId,
        title: bid.jobTitle,
        district: bid.district,
        clientName: bid.clientName,
        tradeLabel: tradeLabelById[bid.trade] ?? bid.trade,
        price: bid.offeredAmount,
        kind: bid.status === 'accepted' ? 'accepted' : 'pending',
        badgeLabel: bid.status === 'accepted' ? 'طلب مقبول · جاري' : 'عرض قيد الانتظار',
        position: getDistrictCoordinates(bid.district, bid.id),
        sourceJob: matchedJob,
        sourceBid: bid,
      });
    });

    // Add remaining available jobs
    jobs.forEach((job) => {
      if (seenJobIds[job.id]) return;
      list.push({
        id: job.id,
        jobId: job.id,
        title: job.title,
        district: job.district,
        clientName: job.clientName,
        tradeLabel: tradeLabelById[job.trade] ?? job.trade,
        price: job.price,
        kind: job.urgent ? 'urgent' : 'job',
        badgeLabel: job.urgent ? 'عاجل اليوم' : 'فرصة متاحة',
        position: getDistrictCoordinates(job.district, job.id),
        sourceJob: job,
      });
    });

    return list;
  }, [jobs, bids, tradeLabelById]);

  const visibleDestinations = useMemo(() => {
    if (filter === 'requests') {
      return destinations.filter(
        (d) => d.kind === 'accepted' || d.kind === 'pending'
      );
    }
    if (filter === 'jobs') {
      return destinations.filter((d) => d.kind === 'urgent' || d.kind === 'job');
    }
    return destinations;
  }, [destinations, filter]);

  // Honor deep-link selection from JobsView / RequestsView
  useEffect(() => {
    if (!initialTargetId) return;
    const match = destinations.find((d) => d.id === initialTargetId);
    if (match) {
      setFilter('all');
      setSelectedId(match.id);
      setInfoOpenId(match.id);
      setSimRunning(false);
      setSimProgress(0);
    }
    onClearInitialTarget?.();
  }, [initialTargetId, destinations, onClearInitialTarget]);

  // Default to the first accepted request or urgent job if nothing selected yet
  useEffect(() => {
    if (selectedId && visibleDestinations.some((d) => d.id === selectedId)) {
      return;
    }
    if (visibleDestinations.length > 0) {
      setSelectedId(visibleDestinations[0].id);
    } else {
      setSelectedId(null);
    }
  }, [visibleDestinations, selectedId]);

  const selectedDest = useMemo(
    () => visibleDestinations.find((d) => d.id === selectedId) ?? null,
    [visibleDestinations, selectedId]
  );

  const handleSelectDestination = (dest: MapDestination) => {
    setSelectedId(dest.id);
    setInfoOpenId(dest.id);
    setSimRunning(false);
    setSimProgress(0);
  };

  const handleRouteResolved = useCallback(
    (metrics: RouteMetrics | null, errorMsg: string | null) => {
      setRouteMetrics(metrics);
      setRouteError(errorMsg);
      setSimRunning(false);
      setSimProgress(0);
    },
    []
  );

  const handleLoadingChange = useCallback((loading: boolean) => {
    setRouteLoading(loading);
  }, []);

  // Animate craftsman marker along the computed route when simulation is active
  useEffect(() => {
    if (!simRunning || !routeMetrics || routeMetrics.path.length < 2) return;
    const stepPerTick = simSpeed === 2 ? 0.018 : 0.009;
    const timer = window.setInterval(() => {
      setSimProgress((prev) => {
        const next = prev + stepPerTick;
        if (next >= 1) {
          setSimRunning(false);
          onShowToast('تم وصول الحرفي إلى موقع العميل (نهاية المحاكاة)');
          return 1;
        }
        return next;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [simRunning, routeMetrics, simSpeed, onShowToast]);

  const craftsmanPosition = useMemo<LatLngPoint>(() => {
    if (routeMetrics && routeMetrics.path.length >= 2 && (simRunning || simProgress > 0)) {
      return samplePath(routeMetrics.path, simProgress);
    }
    return origin;
  }, [origin, routeMetrics, simRunning, simProgress]);

  const remainingDistanceKm = useMemo(() => {
    if (!routeMetrics) return null;
    return Math.max(0, (routeMetrics.distanceMeters / 1000) * (1 - simProgress));
  }, [routeMetrics, simProgress]);

  const remainingMinutes = useMemo(() => {
    if (!routeMetrics) return null;
    return Math.max(0, Math.ceil((routeMetrics.durationMillis / 60000) * (1 - simProgress)));
  }, [routeMetrics, simProgress]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsError('المتصفح لا يدعم تحديد الموقع الجغرافي.');
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextOrigin = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setOrigin(nextOrigin);
        setIsLiveGps(true);
        setLocatingGps(false);
        setSimRunning(false);
        setSimProgress(0);
        setFocusTarget(nextOrigin);
        setFocusSeq((s) => s + 1);
        onShowToast('تم تحديد موقعك الحالي وتحديث المسار');
      },
      () => {
        setLocatingGps(false);
        setGpsError('تعذّر الوصول لموقعك. تأكد من السماح بإذن الموقع في المتصفح.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleResetOrigin = () => {
    setOrigin(DEFAULT_CRAFTSMAN_ORIGIN);
    setIsLiveGps(false);
    setGpsError(null);
    setSimRunning(false);
    setSimProgress(0);
    setFocusTarget(DEFAULT_CRAFTSMAN_ORIGIN);
    setFocusSeq((s) => s + 1);
    onShowToast('تم الرجوع لنقطة الانطلاق الافتراضية بالقاهرة');
  };

  const handleCenterOnCraftsman = () => {
    setFocusTarget({ ...craftsmanPosition });
    setFocusSeq((s) => s + 1);
  };

  const openDestinationDetails = (dest: MapDestination) => {
    if (dest.sourceJob) {
      onOpenJobSheet(dest.sourceJob);
      return;
    }
    if (dest.sourceBid) {
      const fallback: Job = {
        id: dest.sourceBid.jobId,
        trade: dest.sourceBid.trade,
        title: dest.sourceBid.jobTitle,
        price: dest.sourceBid.offeredAmount,
        workType: 'contract',
        district: dest.sourceBid.district,
        distanceKm: 5,
        postedAgo: dest.sourceBid.createdAt,
        description: dest.sourceBid.note,
        clientName: dest.sourceBid.clientName,
        clientRating: 4.8,
        inspectionNote: `موعد البدء المقترح: ${dest.sourceBid.estimatedStart}`,
        materialsNote: 'حسب الاتفاق مع العميل في تفاصيل الطلب',
        estimatedDays: 1,
        searchKeywords: dest.sourceBid.jobTitle,
      };
      onOpenJobSheet(fallback);
    }
  };

  if (!apiKey) {
    return (
      <div className="flex flex-col items-center justify-center text-center gap-3 p-8 rounded-[18px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
        <AlertCircle className="w-10 h-10 text-light-primary dark:text-dark-primary" aria-hidden="true" />
        <h1 className="font-headline font-bold text-[20px] text-light-on-surface dark:text-dark-on-surface">
          مفتاح خرائط Google غير مفعّل بعد
        </h1>
        <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
          يرجى إعداد مفتاح خرائط Google من إعدادات التطبيق لعرض خريطة تتبع الحرفيين وحساب المسارات الحقيقية.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline font-bold text-[24px] leading-[32px] text-light-on-surface dark:text-dark-on-surface">
            خريطة تتبع الحرفي والمهام
          </h1>
          <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            استعرض مواقع الفرص وطلباتك على خرائط Google عالية الجودة، واحسب مسار الوصول مع محاكاة التتبع المباشر.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locatingGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[13px] hover:bg-light-primary-container dark:hover:opacity-90 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{locatingGps ? 'جاري التحديد...' : 'تحديد موقعي الحالي'}</span>
          </button>

          {isLiveGps && (
            <button
              type="button"
              onClick={handleResetOrigin}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-medium text-[12px] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>إعادة الضبط</span>
            </button>
          )}
        </div>
      </section>

      {gpsError && (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-light-error-container/70 dark:bg-dark-error-container/50 text-light-on-error-container dark:text-dark-on-error-container font-body text-[13px]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Filters & Map Type Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'all' as FilterMode, label: 'كل المواقع', count: destinations.length },
            {
              id: 'requests' as FilterMode,
              label: 'طلباتي الجارية',
              count: destinations.filter((d) => d.kind === 'accepted' || d.kind === 'pending').length,
            },
            {
              id: 'jobs' as FilterMode,
              label: 'الفرص المتاحة',
              count: destinations.filter((d) => d.kind === 'urgent' || d.kind === 'job').length,
            },
          ].map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-full font-body text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <span>{item.label}</span>
                <span className="tabular-nums opacity-85">({item.count})</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shrink-0">
          <button
            type="button"
            aria-pressed={mapType === 'roadmap'}
            onClick={() => setMapType('roadmap')}
            className={`inline-flex items-center gap-1 px-3 py-1 min-h-[32px] rounded-full font-body text-[12px] font-bold transition-colors cursor-pointer ${
              mapType === 'roadmap'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Route className="w-3.5 h-3.5" aria-hidden="true" />
            <span>خريطة</span>
          </button>
          <button
            type="button"
            aria-pressed={mapType === 'hybrid'}
            onClick={() => setMapType('hybrid')}
            className={`inline-flex items-center gap-1 px-3 py-1 min-h-[32px] rounded-full font-body text-[12px] font-bold transition-colors cursor-pointer ${
              mapType === 'hybrid'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>قمر صناعي</span>
          </button>
        </div>
      </div>

      {/* Main Map + Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Map Column (Explicit CSS height required) */}
        <div className="lg:col-span-8 relative w-full rounded-[18px] overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant shadow-sm bg-light-surface-container-low dark:bg-dark-surface-container-low h-[400px] sm:h-[460px] lg:h-[580px]">
          <APIProvider
            apiKey={apiKey}
            language="ar"
            region="EG"
            libraries={MAP_LIBRARIES}
            onError={() => {
              setMapLoadError('حدث خطأ أثناء تحميل مكتبة خرائط Google. يرجى المحاولة مرة أخرى.');
            }}
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={DEFAULT_CRAFTSMAN_ORIGIN}
              defaultZoom={12}
              mapTypeId={mapType}
              colorScheme={darkMode ? 'DARK' : 'LIGHT'}
              gestureHandling="greedy"
              streetViewControl={true}
              fullscreenControl={true}
              zoomControl={true}
              mapTypeControl={false}
              style={{ width: '100%', height: '100%', position: 'relative' }}
            >
              <CraftsmanMarker
                position={craftsmanPosition}
                isSimulating={simRunning}
                isLiveGps={isLiveGps}
              />

              {visibleDestinations.map((dest) => (
                <DestinationMarker
                  key={dest.id}
                  dest={dest}
                  selected={selectedDest?.id === dest.id}
                  infoOpen={infoOpenId === dest.id}
                  onSelect={() => handleSelectDestination(dest)}
                  onCloseInfo={() => setInfoOpenId(null)}
                  onOpenDetails={() => openDestinationDetails(dest)}
                />
              ))}

              <RouteTracker
                origin={origin}
                destination={selectedDest?.position ?? null}
                darkMode={darkMode}
                onRouteResolved={handleRouteResolved}
                onLoadingChange={handleLoadingChange}
              />

              <MapCameraHelper focusTarget={focusTarget} focusSeq={focusSeq} />
            </GoogleMap>
            <MapStatusOverlay externalError={mapLoadError} />
          </APIProvider>

          {/* Center-on-craftsman floating control */}
          <button
            type="button"
            onClick={handleCenterOnCraftsman}
            aria-label="توسيط الخريطة على موقع الحرفي"
            className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant shadow-md hover:scale-105 transition-transform cursor-pointer"
          >
            <Crosshair className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Floating Route HUD */}
          {selectedDest && (
            <div className="absolute bottom-3 inset-x-3 z-10 pointer-events-none flex justify-center">
              <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-[14px] bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-md max-w-full">
                <div className="flex items-center gap-1.5 text-light-primary dark:text-dark-primary shrink-0">
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body font-bold text-[13px] tabular-nums">
                    {routeLoading
                      ? 'جاري حساب المسار...'
                      : remainingDistanceKm !== null
                      ? `${remainingDistanceKm.toFixed(1)} كم`
                      : '—'}
                  </span>
                </div>
                <span className="w-px h-4 bg-light-outline-variant dark:bg-dark-outline-variant" aria-hidden="true" />
                <div className="flex items-center gap-1 text-light-on-surface dark:text-dark-on-surface shrink-0">
                  <Clock className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true" />
                  <span className="font-body font-bold text-[13px] tabular-nums">
                    {routeLoading
                      ? '...'
                      : remainingMinutes !== null
                      ? simProgress >= 1
                        ? 'وصل'
                        : `${toArabicDigits(remainingMinutes)} د`
                      : '—'}
                  </span>
                </div>
                {routeMetrics && (
                  <span className="hidden sm:inline font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {routeMetrics.source === 'google'
                      ? 'مسار Google الفعلي'
                      : 'تقدير تقريبي'}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tracking Sidebar */}
        <aside className="lg:col-span-4 flex flex-col gap-3">
          {/* Active Tracking Control Card */}
          {selectedDest ? (
            <section
              aria-label="تفاصيل التتبع النشط"
              className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body text-[11px] font-bold">
                      {selectedDest.tradeLabel}
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {selectedDest.badgeLabel}
                    </span>
                  </div>
                  <h2 className="font-title font-semibold text-[16px] leading-snug text-light-on-surface dark:text-dark-on-surface">
                    {selectedDest.title}
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {selectedDest.clientName} · {selectedDest.district}
                  </p>
                </div>
                <span className="font-title font-semibold text-[14px] text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap shrink-0">
                  {selectedDest.price !== null
                    ? formatCurrencyEGP(selectedDest.price)
                    : 'معاينة'}
                </span>
              </div>

              {routeError && (
                <p className="text-[12px] font-body text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-[10px] px-3 py-2">
                  {routeError}
                </p>
              )}

              {/* Metrics Grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-[12px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low text-center">
                  <span className="block font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    المسافة
                  </span>
                  <span className="font-title font-bold text-[15px] text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {remainingDistanceKm !== null
                      ? `${remainingDistanceKm.toFixed(1)} كم`
                      : '—'}
                  </span>
                </div>
                <div className="rounded-[12px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low text-center">
                  <span className="block font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    الوصول
                  </span>
                  <span className="font-title font-bold text-[15px] text-light-primary dark:text-dark-primary tabular-nums">
                    {remainingMinutes !== null
                      ? simProgress >= 1
                        ? 'وصل'
                        : `${toArabicDigits(remainingMinutes)} د`
                      : '—'}
                  </span>
                </div>
                <div className="rounded-[12px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low text-center">
                  <span className="block font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    التقدم
                  </span>
                  <span className="font-title font-bold text-[15px] text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {Math.round(simProgress * 100)}%
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px] font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="inline-flex items-center gap-1">
                    {simProgress >= 1 ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        <span className="text-success font-bold">وصل الحرفي للموقع</span>
                      </>
                    ) : (
                      <span>محاكاة التتبع المباشر على المسار</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
                    className="font-bold text-light-primary dark:text-dark-primary cursor-pointer tabular-nums"
                  >
                    السرعة {simSpeed}×
                  </button>
                </div>
                <div className="h-2 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant overflow-hidden">
                  <div
                    className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-[width] duration-150"
                    style={{ width: `${Math.round(simProgress * 100)}%` }}
                  />
                </div>
              </div>

              {/* Simulation Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!routeMetrics || routeLoading}
                  onClick={() => {
                    if (simProgress >= 1) {
                      setSimProgress(0);
                      setSimRunning(true);
                    } else {
                      setSimRunning((prev) => !prev);
                    }
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[13px] disabled:opacity-50 cursor-pointer"
                >
                  {simRunning ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{simProgress >= 1 ? 'إعادة المحاكاة' : 'بدء التتبع'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimRunning(false);
                    setSimProgress(0);
                  }}
                  aria-label="إعادة التتبع للبداية"
                  className="inline-flex items-center justify-center w-11 h-[42px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => openDestinationDetails(selectedDest)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[12px] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>تفاصيل الطلب</span>
                </button>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedDest.position.lat},${selectedDest.position.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-[10px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[12px]"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>ملاحة Google</span>
                </a>
              </div>
            </section>
          ) : (
            <div className="rounded-[16px] p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-center font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              اختر موقعاً من الخريطة أو القائمة لعرض المسار.
            </div>
          )}

          {/* Legend */}
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5 px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#005C55]" aria-hidden="true" />
              <span>مقبول / الحرفي</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" aria-hidden="true" />
              <span>قيد الانتظار</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A50030]" aria-hidden="true" />
              <span>عاجل</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#334155]" aria-hidden="true" />
              <span>متاح</span>
            </span>
          </div>

          {/* Destinations List */}
          <section
            aria-label="قائمة المواقع"
            className="flex flex-col gap-2 max-h-[260px] lg:max-h-[245px] overflow-y-auto pl-0.5"
          >
            {visibleDestinations.map((dest) => {
              const selected = selectedDest?.id === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => handleSelectDestination(dest)}
                  className={`w-full text-right p-3 rounded-[14px] border transition-colors cursor-pointer flex items-center justify-between gap-2.5 ${
                    selected
                      ? 'bg-light-secondary-container/70 dark:bg-dark-secondary-container/60 border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                  }`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface truncate">
                      {dest.title}
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {dest.district} · {dest.tradeLabel} · {dest.badgeLabel}
                    </span>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      dest.kind === 'accepted'
                        ? 'bg-[#005C55]'
                        : dest.kind === 'pending'
                        ? 'bg-[#0F766E]'
                        : dest.kind === 'urgent'
                        ? 'bg-[#A50030]'
                        : 'bg-[#334155]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </section>
          <p className="font-body text-[11px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
            مواقع الفرص التجريبية تمثل مراكز تقريبية للأحياء بالقاهرة، وتُحسب المسافة والزمن الفعليان عبر خرائط Google.
          </p>
        </aside>
      </div>
    </div>
  );
}

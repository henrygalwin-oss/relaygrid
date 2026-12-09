"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import {
  SwarmRunResultSchema,
  SwarmStateResponseSchema,
  WeatherSchema,
  type AgentEvent,
  type AgentName,
  type AuditLog,
  type Dispatch,
  type Hazard,
  type LatLng,
  type Reservation,
  type Shelter,
  type Stock,
  type Supplier,
  type SupplierInput,
  type Vehicle,
  type Weather,
} from "@/schemas";
import { SCENARIO_PRESETS } from "@/lib/scenarios";
import { createId } from "@/lib/utils";
import { getCurrentIdToken } from "@/services/firebase.client";

export type UserRole = "COMMAND" | "DRIVER";
export type PipelineStatus = "IDLE" | "RUNNING" | "DONE" | "FALLBACK";

export interface MapLayers {
  flood: boolean;
  pharmacies: boolean;
  water: boolean;
  relays: boolean;
}

export interface SwarmState {
  role: UserRole;
  highContrast: boolean;
  floodActive: boolean;
  hazard: Hazard | null;
  suppliers: Supplier[];
  shelters: Shelter[];
  vehicles: Vehicle[];
  dispatches: Dispatch[];
  audit: AuditLog[];
  events: AgentEvent[];
  reservations: Reservation[];
  pipeline: Record<AgentName, PipelineStatus>;
  weather: Weather | null;
  selectedDispatchId: string | null;
  selectedShelterId: string;
  selectedScenarioId: string;
  layers: MapLayers;
  running: boolean;
  degraded: boolean;
  loading: boolean;
  floodFlashCount: number;
  focusTarget: LatLng | null;
  pickMode: boolean;
  pickedCoord: LatLng | null;
  recentlyOnboardedId: string | null;
  announcement: string;
}

const INITIAL_PIPELINE: Record<AgentName, PipelineStatus> = {
  SENTINEL: "IDLE",
  QUARTERMASTER: "IDLE",
  PATHFINDER: "IDLE",
  DISPATCHER: "IDLE",
};

const INITIAL_STATE: SwarmState = {
  role: "COMMAND",
  highContrast: false,
  floodActive: false,
  hazard: null,
  suppliers: [],
  shelters: [],
  vehicles: [],
  dispatches: [],
  audit: [],
  events: [],
  reservations: [],
  pipeline: { ...INITIAL_PIPELINE },
  weather: null,
  selectedDispatchId: null,
  selectedShelterId: "shelter-chaderghat",
  selectedScenarioId: "chaderghat-flash-flood",
  layers: {
    flood: true,
    pharmacies: true,
    water: true,
    relays: true,
  },
  running: false,
  degraded: false,
  loading: true,
  floodFlashCount: 0,
  focusTarget: null,
  pickMode: false,
  pickedCoord: null,
  recentlyOnboardedId: null,
  announcement: "",
};

type Action =
  | { type: "SET_ROLE"; role: UserRole }
  | { type: "SET_HIGH_CONTRAST"; value: boolean }
  | {
      type: "HYDRATE_SERVER";
      payload: {
        hazard: Hazard | null;
        suppliers: Supplier[];
        shelters: Shelter[];
        vehicles: Vehicle[];
        dispatches: Dispatch[];
        audit: AuditLog[];
        floodActive: boolean;
      };
    }
  | { type: "SET_WEATHER"; weather: Weather }
  | { type: "START_RUN" }
  | { type: "PUSH_EVENT"; event: AgentEvent }
  | { type: "SET_HAZARD"; hazard: Hazard | null }
  | { type: "SET_RESERVATIONS"; reservations: Reservation[] }
  | {
      type: "FINISH_RUN";
      dispatch: Dispatch;
      audit: AuditLog;
      degraded: boolean;
      suppliers?: Supplier[];
      vehicles?: Vehicle[];
    }
  | { type: "ABORT_RUN" }
  | { type: "RESET_RUN" }
  | { type: "SELECT_DISPATCH"; id: string | null }
  | { type: "SELECT_SHELTER"; id: string }
  | { type: "SELECT_SCENARIO"; id: string; shelterId: string }
  | { type: "UPDATE_DISPATCH"; dispatch: Dispatch; audit?: AuditLog }
  | { type: "ADD_SUPPLIER"; supplier: Supplier; event: AgentEvent }
  | { type: "CLEAR_RECENT_ONBOARD" }
  | { type: "TOGGLE_LAYER"; key: keyof MapLayers }
  | { type: "FOCUS_COORD"; coord: LatLng | null }
  | { type: "SET_PICK_MODE"; active: boolean }
  | { type: "SET_PICKED_COORD"; coord: LatLng | null }
  | { type: "ANNOUNCE"; message: string };

function swarmReducer(state: SwarmState, action: Action): SwarmState {
  switch (action.type) {
    case "SET_ROLE":
      return { ...state, role: action.role };
    case "SET_HIGH_CONTRAST":
      return { ...state, highContrast: action.value };
    case "HYDRATE_SERVER": {
      // On serverless deployments (e.g., Vercel), a cold-start poll may hit a fresh
      // MemoryStore instance. Preserve active client demo state if server returns empty.
      const serverHasDispatches = action.payload.dispatches.length > 0;
      const mergedDispatches = serverHasDispatches
        ? action.payload.dispatches
        : state.dispatches;
      const mergedAudit =
        action.payload.audit.length > 0 ? action.payload.audit : state.audit;
      const mergedHazard =
        state.running || (!action.payload.hazard && state.floodActive)
          ? state.hazard
          : action.payload.hazard;
      const mergedFlood =
        state.running || (!action.payload.floodActive && state.dispatches.length > 0 && !serverHasDispatches)
          ? state.floodActive
          : action.payload.floodActive;

      const nextSelected =
        state.selectedDispatchId ?? mergedDispatches[0]?.id ?? null;
      const nextShelter = action.payload.shelters.some(
        (s) => s.id === state.selectedShelterId
      )
        ? state.selectedShelterId
        : (action.payload.shelters[0]?.id ?? state.selectedShelterId);
      return {
        ...state,
        loading: false,
        suppliers:
          action.payload.suppliers.length > 0
            ? action.payload.suppliers
            : state.suppliers,
        shelters:
          action.payload.shelters.length > 0
            ? action.payload.shelters
            : state.shelters,
        vehicles:
          action.payload.vehicles.length > 0
            ? action.payload.vehicles
            : state.vehicles,
        dispatches: mergedDispatches,
        audit: mergedAudit,
        floodActive: mergedFlood,
        hazard: mergedHazard,
        selectedDispatchId: nextSelected,
        selectedShelterId: nextShelter,
      };
    }
    case "SET_WEATHER":
      return { ...state, weather: action.weather };
    case "START_RUN":
      return {
        ...state,
        running: true,
        floodActive: true,
        degraded: false,
        events: [],
        reservations: [],
        pipeline: { ...INITIAL_PIPELINE },
        floodFlashCount: state.floodFlashCount + 1,
      };
    case "PUSH_EVENT": {
      const nextStatus: PipelineStatus =
        action.event.status === "RUNNING"
          ? "RUNNING"
          : action.event.status === "DONE"
            ? "DONE"
            : "FALLBACK";
      return {
        ...state,
        events: [...state.events, action.event],
        pipeline: {
          ...state.pipeline,
          [action.event.agent]: nextStatus,
        },
      };
    }
    case "SET_HAZARD":
      return { ...state, hazard: action.hazard };
    case "SET_RESERVATIONS":
      return { ...state, reservations: action.reservations };
    case "FINISH_RUN": {
      const restDispatches = state.dispatches.filter(
        (d) => d.id !== action.dispatch.id
      );
      const restAudits = state.audit.filter((a) => a.id !== action.audit.id);
      return {
        ...state,
        running: false,
        degraded: action.degraded,
        dispatches: [action.dispatch, ...restDispatches],
        audit: [action.audit, ...restAudits],
        ...(action.suppliers ? { suppliers: action.suppliers } : {}),
        ...(action.vehicles ? { vehicles: action.vehicles } : {}),
        selectedDispatchId: action.dispatch.id,
      };
    }
    case "ABORT_RUN":
      return { ...state, running: false, degraded: true };
    case "RESET_RUN":
      return {
        ...state,
        running: false,
        floodActive: false,
        hazard: null,
        events: [],
        reservations: [],
        degraded: false,
        pipeline: { ...INITIAL_PIPELINE },
      };
    case "SELECT_DISPATCH":
      return { ...state, selectedDispatchId: action.id };
    case "SELECT_SHELTER":
      return { ...state, selectedShelterId: action.id };
    case "SELECT_SCENARIO":
      return {
        ...state,
        selectedScenarioId: action.id,
        selectedShelterId: action.shelterId,
      };
    case "UPDATE_DISPATCH": {
      const updated = state.dispatches.map((d) =>
        d.id === action.dispatch.id ? action.dispatch : d
      );
      const nextAudit = action.audit
        ? [action.audit, ...state.audit.filter((a) => a.id !== action.audit?.id)]
        : state.audit;
      return { ...state, dispatches: updated, audit: nextAudit };
    }
    case "ADD_SUPPLIER": {
      const without = state.suppliers.filter(
        (s) => s.id !== action.supplier.id
      );
      return {
        ...state,
        suppliers: [action.supplier, ...without],
        events: [...state.events, action.event],
        recentlyOnboardedId: action.supplier.id,
        focusTarget: action.supplier.location,
      };
    }
    case "CLEAR_RECENT_ONBOARD":
      return { ...state, recentlyOnboardedId: null };
    case "TOGGLE_LAYER":
      return {
        ...state,
        layers: {
          ...state.layers,
          [action.key]: !state.layers[action.key],
        },
      };
    case "FOCUS_COORD":
      return { ...state, focusTarget: action.coord };
    case "SET_PICK_MODE":
      return { ...state, pickMode: action.active };
    case "SET_PICKED_COORD":
      return { ...state, pickedCoord: action.coord, pickMode: false };
    case "ANNOUNCE":
      return { ...state, announcement: action.message };
    default:
      return state;
  }
}

export interface SwarmContextValue {
  state: SwarmState;
  setRole: (role: UserRole) => void;
  setHighContrast: (value: boolean) => void;
  runSwarm: (
    options?: string | { shelterId?: string; needs?: Partial<Stock> }
  ) => Promise<void>;
  resetSwarm: () => Promise<void>;
  approveDispatch: (
    dispatchId: string,
    decision: "APPROVE" | "OVERRIDE",
    note?: string
  ) => Promise<boolean>;
  updateDispatchStatus: (
    dispatchId: string,
    status: "EN_ROUTE" | "DELIVERED"
  ) => Promise<boolean>;
  onboardSupplier: (
    input: SupplierInput
  ) => Promise<{ ok: true; supplier: Supplier } | { ok: false; error: string }>;
  selectDispatch: (id: string | null) => void;
  selectShelter: (id: string) => void;
  selectScenario: (id: string) => void;
  toggleLayer: (key: keyof MapLayers) => void;
  focusCoord: (coord: LatLng | null) => void;
  setPickMode: (active: boolean) => void;
  setPickedCoord: (coord: LatLng | null) => void;
}

const SwarmContext = createContext<SwarmContextValue | null>(null);

const LS_ROLE = "relaygrid.role";
const LS_CONTRAST = "relaygrid.highContrast";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function SwarmProvider({
  children,
  initialState,
}: {
  children?: ReactNode;
  initialState?: Partial<SwarmState>;
}) {
  const [state, dispatch] = useReducer(
    swarmReducer,
    initialState ? { ...INITIAL_STATE, ...initialState } : INITIAL_STATE
  );
  const runCounterRef = useRef(0);

  const roleRef = useRef<UserRole>(state.role);
  useEffect(() => {
    roleRef.current = state.role;
  }, [state.role]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      const token = await getCurrentIdToken().catch(() => null);
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      } else {
        headers.set("x-relaygrid-role", roleRef.current);
      }
      return fetch(url, { ...init, headers });
    },
    []
  );

  // Hydrate persisted preferences client-side to avoid SSR hydration mismatch
  useEffect(() => {
    try {
      const savedRole = window.localStorage.getItem(LS_ROLE);
      if (savedRole === "COMMAND" || savedRole === "DRIVER") {
        dispatch({ type: "SET_ROLE", role: savedRole });
      }
      const savedContrast = window.localStorage.getItem(LS_CONTRAST);
      if (savedContrast === "true") {
        dispatch({ type: "SET_HIGH_CONTRAST", value: true });
      } else if (
        savedContrast === null &&
        window.matchMedia("(prefers-contrast: more)").matches
      ) {
        dispatch({ type: "SET_HIGH_CONTRAST", value: true });
      }
    } catch {
      // Ignore storage failures in restricted browsers
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "high-contrast",
      state.highContrast
    );
    document.documentElement.dataset["contrast"] = state.highContrast
      ? "high"
      : "normal";
  }, [state.highContrast]);

  const fetchServerState = useCallback(async () => {
    try {
      const res = await apiFetch("/api/swarm/state", { cache: "no-store" });
      if (!res.ok) return;
      const raw: unknown = await res.json();
      const parsed = SwarmStateResponseSchema.safeParse(raw);
      if (!parsed.success) return;
      dispatch({
        type: "HYDRATE_SERVER",
        payload: {
          hazard: parsed.data.hazard,
          suppliers: parsed.data.suppliers,
          shelters: parsed.data.shelters,
          vehicles: parsed.data.vehicles,
          dispatches: parsed.data.dispatches,
          audit: parsed.data.audit,
          floodActive: parsed.data.flood.active,
        },
      });
    } catch {
      // Never throw to UI
    }
  }, [apiFetch]);

  const fetchWeather = useCallback(async () => {
    try {
      const res = await fetch("/api/weather", { cache: "no-store" });
      if (!res.ok) return;
      const raw: unknown = await res.json();
      const parsed = WeatherSchema.safeParse(raw);
      if (parsed.success) {
        dispatch({ type: "SET_WEATHER", weather: parsed.data });
      }
    } catch {
      // Keep previous weather
    }
  }, []);

  // Poll state every 5s and weather every 60s; pause when tab hidden
  useEffect(() => {
    void fetchServerState();
    void fetchWeather();

    const stateTimer = window.setInterval(() => {
      if (!document.hidden) {
        void fetchServerState();
      }
    }, 5000);

    const weatherTimer = window.setInterval(() => {
      if (!document.hidden) {
        void fetchWeather();
      }
    }, 60_000);

    const onVisibility = () => {
      if (!document.hidden) {
        void fetchServerState();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(stateTimer);
      window.clearInterval(weatherTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchServerState, fetchWeather]);

  const setRole = useCallback((role: UserRole) => {
    dispatch({ type: "SET_ROLE", role });
    try {
      window.localStorage.setItem(LS_ROLE, role);
    } catch {
      // Ignore
    }
  }, []);

  const setHighContrast = useCallback((value: boolean) => {
    dispatch({ type: "SET_HIGH_CONTRAST", value });
    try {
      window.localStorage.setItem(LS_CONTRAST, String(value));
    } catch {
      // Ignore
    }
  }, []);

  const runSwarm = useCallback(
    async (
      options?: string | { shelterId?: string; needs?: Partial<Stock> }
    ) => {
      const runToken = ++runCounterRef.current;
      dispatch({ type: "START_RUN" });
      dispatch({
        type: "ANNOUNCE",
        message: "Flash flood simulation active. Running four-agent swarm.",
      });

      const activePreset = SCENARIO_PRESETS.find(
        (p) => p.id === state.selectedScenarioId
      );
      const targetShelterId =
        typeof options === "string"
          ? options
          : (options?.shelterId ??
            activePreset?.shelterId ??
            state.selectedShelterId);
      const targetNeeds =
        typeof options === "object" && options?.needs
          ? options.needs
          : (activePreset?.needs ?? {});

      try {
        await apiFetch("/api/flood", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ active: true }),
        });

        const res = await apiFetch("/api/swarm/run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            shelterId: targetShelterId,
            simulate: true,
            needs: targetNeeds,
          }),
        });

        if (!res.ok) {
          dispatch({ type: "ABORT_RUN" });
          return;
        }

        const raw: unknown = await res.json();
        const parsed = SwarmRunResultSchema.safeParse(raw);
        if (!parsed.success) {
          dispatch({ type: "ABORT_RUN" });
          return;
        }

        const result = parsed.data;
        const reduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const stepDelay = reduced ? 80 : 700;

        for (const evt of result.events) {
          if (runCounterRef.current !== runToken) return;
          dispatch({ type: "PUSH_EVENT", event: evt });
          if (evt.agent === "SENTINEL" && evt.status !== "RUNNING") {
            dispatch({ type: "SET_HAZARD", hazard: result.hazard });
          }
          if (evt.agent === "QUARTERMASTER" && evt.status !== "RUNNING") {
            dispatch({
              type: "SET_RESERVATIONS",
              reservations: result.reservations,
            });
          }
          await sleep(stepDelay);
        }

        const extra = raw as {
          suppliers?: Supplier[];
          vehicles?: Vehicle[];
        };

        if (runCounterRef.current !== runToken) return;
        dispatch({
          type: "FINISH_RUN",
          dispatch: result.dispatch,
          audit: result.audit,
          degraded: result.degraded,
          suppliers: extra.suppliers,
          vehicles: extra.vehicles,
        });
        dispatch({
          type: "ANNOUNCE",
          message: `Relay plan ready: ${result.plan.mode.toLowerCase()}, ${result.plan.legs.length} legs. Pending approval.`,
        });
      } catch {
        dispatch({ type: "ABORT_RUN" });
      }
    },
    [state.selectedShelterId, state.selectedScenarioId, apiFetch]
  );

  const resetSwarm = useCallback(async () => {
    runCounterRef.current += 1;
    dispatch({ type: "RESET_RUN" });
    try {
      await apiFetch("/api/flood", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ active: false }),
      });
    } catch {
      // Ignore
    }
  }, [apiFetch]);

  const approveDispatch = useCallback(
    async (
      dispatchId: string,
      decision: "APPROVE" | "OVERRIDE",
      note?: string
    ): Promise<boolean> => {
      try {
        const res = await apiFetch("/api/approve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            dispatchId,
            decision,
            ...(note ? { note } : {}),
          }),
        });
        if (!res.ok) return false;
        const raw = (await res.json()) as {
          dispatch?: Dispatch;
          audit?: AuditLog;
        };
        if (raw.dispatch) {
          dispatch({
            type: "UPDATE_DISPATCH",
            dispatch: raw.dispatch,
            audit: raw.audit,
          });
          dispatch({
            type: "ANNOUNCE",
            message:
              decision === "APPROVE"
                ? "Dispatch approved and marked en route."
                : "Dispatch overridden by command.",
          });
        }
        return true;
      } catch {
        return false;
      }
    },
    [apiFetch]
  );

  const updateDispatchStatus = useCallback(
    async (
      dispatchId: string,
      status: "EN_ROUTE" | "DELIVERED"
    ): Promise<boolean> => {
      try {
        const res = await apiFetch("/api/dispatch/status", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ dispatchId, status }),
        });
        if (!res.ok) return false;
        const raw = (await res.json()) as {
          dispatch?: Dispatch;
          audit?: AuditLog;
        };
        if (raw.dispatch) {
          dispatch({
            type: "UPDATE_DISPATCH",
            dispatch: raw.dispatch,
            audit: raw.audit,
          });
          dispatch({
            type: "ANNOUNCE",
            message: `Dispatch status updated to ${status.toLowerCase()}.`,
          });
        }
        return true;
      } catch {
        return false;
      }
    },
    [apiFetch]
  );

  const onboardSupplier = useCallback(
    async (
      input: SupplierInput
    ): Promise<
      { ok: true; supplier: Supplier } | { ok: false; error: string }
    > => {
      try {
        const res = await apiFetch("/api/suppliers", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          supplier?: Supplier;
          issues?: Array<{ path: string; message: string }>;
          error?: string;
        };
        if (!res.ok || !data.supplier) {
          const msg =
            data.issues?.map((i) => `${i.path}: ${i.message}`).join("; ") ||
            data.error ||
            "Onboarding failed";
          return { ok: false, error: msg };
        }

        const now = new Date();
        const event: AgentEvent = {
          id: createId("evt", now),
          agent: "QUARTERMASTER",
          status: "DONE",
          message: `SUPPLIER ONBOARDED · ${data.supplier.name} (${data.supplier.type})`,
          zodVerified: true,
          at: now.toISOString(),
        };
        dispatch({ type: "ADD_SUPPLIER", supplier: data.supplier, event });
        dispatch({
          type: "ANNOUNCE",
          message: `Supplier ${data.supplier.name} onboarded and verified.`,
        });
        window.setTimeout(() => {
          dispatch({ type: "CLEAR_RECENT_ONBOARD" });
        }, 1600);
        return { ok: true, supplier: data.supplier };
      } catch {
        return { ok: false, error: "Network error submitting supplier" };
      }
    },
    [apiFetch]
  );

  const selectDispatch = useCallback(
    (id: string | null) => dispatch({ type: "SELECT_DISPATCH", id }),
    []
  );
  const selectShelter = useCallback(
    (id: string) => dispatch({ type: "SELECT_SHELTER", id }),
    []
  );
  const selectScenario = useCallback((id: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === id);
    if (preset) {
      dispatch({
        type: "SELECT_SCENARIO",
        id: preset.id,
        shelterId: preset.shelterId,
      });
    }
  }, []);
  const toggleLayer = useCallback(
    (key: keyof MapLayers) => dispatch({ type: "TOGGLE_LAYER", key }),
    []
  );
  const focusCoord = useCallback(
    (coord: LatLng | null) => dispatch({ type: "FOCUS_COORD", coord }),
    []
  );
  const setPickMode = useCallback(
    (active: boolean) => dispatch({ type: "SET_PICK_MODE", active }),
    []
  );
  const setPickedCoord = useCallback(
    (coord: LatLng | null) => dispatch({ type: "SET_PICKED_COORD", coord }),
    []
  );

  const value = useMemo<SwarmContextValue>(
    () => ({
      state,
      setRole,
      setHighContrast,
      runSwarm,
      resetSwarm,
      approveDispatch,
      updateDispatchStatus,
      onboardSupplier,
      selectDispatch,
      selectShelter,
      selectScenario,
      toggleLayer,
      focusCoord,
      setPickMode,
      setPickedCoord,
    }),
    [
      state,
      setRole,
      setHighContrast,
      runSwarm,
      resetSwarm,
      approveDispatch,
      updateDispatchStatus,
      onboardSupplier,
      selectDispatch,
      selectShelter,
      selectScenario,
      toggleLayer,
      focusCoord,
      setPickMode,
      setPickedCoord,
    ]
  );

  return (
    <SwarmContext.Provider value={value}>{children}</SwarmContext.Provider>
  );
}

export function useSwarm(): SwarmContextValue {
  const ctx = useContext(SwarmContext);
  if (!ctx) {
    throw new Error("useSwarm must be used within SwarmProvider");
  }
  return ctx;
}

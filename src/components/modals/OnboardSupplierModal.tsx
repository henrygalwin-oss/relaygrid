"use client";

import { Crosshair } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Segmented } from "@/components/ui/Segmented";
import { SupplierInputSchema, type SupplierType } from "@/schemas";

export interface OnboardSupplierModalProps {
  open: boolean;
  onClose: () => void;
}

const TYPE_OPTIONS: ReadonlyArray<{ value: SupplierType; label: string }> = [
  { value: "PHARMACY", label: "Pharmacy" },
  { value: "WATER_DEPOT", label: "Water Depot" },
  { value: "KIRANA_WHOLESALE", label: "Kirana Wholesale" },
];

export function OnboardSupplierModal({
  open,
  onClose,
}: OnboardSupplierModalProps) {
  const { state, onboardSupplier, setPickMode, setPickedCoord } = useSwarm();

  const [name, setName] = useState("");
  const [type, setType] = useState<SupplierType>("PHARMACY");
  const [lat, setLat] = useState("17.4120");
  const [lng, setLng] = useState("78.4780");
  const [water, setWater] = useState("400");
  const [medicine, setMedicine] = useState("60");
  const [rations, setRations] = useState("120");
  const [phone, setPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const displayedLat = state.pickedCoord
    ? state.pickedCoord.lat.toFixed(4)
    : lat;
  const displayedLng = state.pickedCoord
    ? state.pickedCoord.lng.toFixed(4)
    : lng;

  // Hide dialog temporarily while picking on the map
  const dialogVisible = open && !state.pickMode;

  const handleLatChange = (value: string) => {
    if (state.pickedCoord) {
      setLng(state.pickedCoord.lng.toFixed(4));
      setPickedCoord(null);
    }
    setLat(value);
  };

  const handleLngChange = (value: string) => {
    if (state.pickedCoord) {
      setLat(state.pickedCoord.lat.toFixed(4));
      setPickedCoord(null);
    }
    setLng(value);
  };

  const handleClose = () => {
    setPickMode(false);
    setPickedCoord(null);
    setFieldErrors({});
    setServerError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const candidate = {
      name,
      type,
      location: {
        lat: Number(displayedLat),
        lng: Number(displayedLng),
      },
      stock: {
        water_litres: Math.max(0, Math.floor(Number(water) || 0)),
        medicine_kits: Math.max(0, Math.floor(Number(medicine) || 0)),
        dry_ration_packs: Math.max(0, Math.floor(Number(rations) || 0)),
      },
      ...(phone.trim() ? { phone: phone.trim() } : {}),
    };

    const parsed = SupplierInputSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await onboardSupplier(parsed.data);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      setName("");
      setPhone("");
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={dialogVisible}
      onClose={handleClose}
      title="Onboard Civic Supplier"
      subtitle="Validated against Hyderabad geofence and Zod schema before entering the mesh."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div>
          <label htmlFor="sup-name" className="label-micro mb-1 block">
            BUSINESS NAME
          </label>
          <input
            id="sup-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-describedby={fieldErrors["name"] ? "err-name" : undefined}
            placeholder="e.g. Banjara Relief Pharmacy"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)]"
          />
          {fieldErrors["name"] ? (
            <p id="err-name" role="alert" className="mt-1 text-[11px] text-[var(--hazard)]">
              {fieldErrors["name"]}
            </p>
          ) : null}
        </div>

        <div>
          <span className="label-micro mb-1 block">SUPPLIER TYPE</span>
          <Segmented
            options={TYPE_OPTIONS}
            value={type}
            onChange={setType}
            ariaLabel="Supplier type"
            className="w-full justify-between"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label-micro">COORDINATES (HYDERABAD GEOFENCE)</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPickMode(true)}
            >
              <Crosshair className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Pick on map</span>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <input
                aria-label="Latitude"
                type="number"
                step="0.0001"
                value={displayedLat}
                onChange={(e) => handleLatChange(e.target.value)}
                aria-describedby={
                  fieldErrors["location.lat"] ? "err-lat" : undefined
                }
                className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--text)]"
              />
              {fieldErrors["location.lat"] ? (
                <p id="err-lat" role="alert" className="mt-1 text-[11px] text-[var(--hazard)]">
                  {fieldErrors["location.lat"]}
                </p>
              ) : null}
            </div>
            <div>
              <input
                aria-label="Longitude"
                type="number"
                step="0.0001"
                value={displayedLng}
                onChange={(e) => handleLngChange(e.target.value)}
                aria-describedby={
                  fieldErrors["location.lng"] ? "err-lng" : undefined
                }
                className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--text)]"
              />
              {fieldErrors["location.lng"] ? (
                <p id="err-lng" role="alert" className="mt-1 text-[11px] text-[var(--hazard)]">
                  {fieldErrors["location.lng"]}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label htmlFor="sup-water" className="label-micro mb-1 block">
              WATER (L)
            </label>
            <input
              id="sup-water"
              type="number"
              min={0}
              max={100000}
              value={water}
              onChange={(e) => setWater(e.target.value)}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--text)]"
            />
          </div>
          <div>
            <label htmlFor="sup-med" className="label-micro mb-1 block">
              MEDICINE KITS
            </label>
            <input
              id="sup-med"
              type="number"
              min={0}
              max={100000}
              value={medicine}
              onChange={(e) => setMedicine(e.target.value)}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--text)]"
            />
          </div>
          <div>
            <label htmlFor="sup-rat" className="label-micro mb-1 block">
              RATION PACKS
            </label>
            <input
              id="sup-rat"
              type="number"
              min={0}
              max={100000}
              value={rations}
              onChange={(e) => setRations(e.target.value)}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--text)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sup-phone" className="label-micro mb-1 block">
            CONTACT PHONE (OPTIONAL)
          </label>
          <input
            id="sup-phone"
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91-40-5550-0199"
            className="mono w-full rounded-md border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--muted)]"
          />
          {fieldErrors["phone"] ? (
            <p role="alert" className="mt-1 text-[11px] text-[var(--hazard)]">
              {fieldErrors["phone"]}
            </p>
          ) : null}
        </div>

        {serverError ? (
          <div
            role="alert"
            className="rounded-md border border-[var(--hazard)] bg-[rgba(229,72,77,0.12)] px-3 py-2 text-xs text-[var(--text)]"
          >
            {serverError}
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
          <Button variant="secondary" size="md" onClick={handleClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" disabled={submitting}>
            {submitting ? "Verifying..." : "Register Supplier"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

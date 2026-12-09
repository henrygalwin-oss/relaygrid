import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DriverView } from "@/components/driver/DriverView";
import { CommandWorkspace } from "@/components/layout/CommandWorkspace";
import { TopCommandBar } from "@/components/layout/TopCommandBar";
import { PipelineStepper } from "@/components/pipeline/PipelineStepper";
import { SwarmProvider } from "@/components/providers/SwarmProvider";
import type { Dispatch } from "@/schemas";

const SAMPLE_DISPATCH: Dispatch = {
  id: "dsp_ui_test_1",
  status: "EN_ROUTE",
  vehicleId: "veh-ht-2",
  driverId: "drv-02",
  supplierId: "sup-dilsukhnagar-water",
  shelterId: "shelter-chaderghat",
  manifest: [
    { sku: "WATER", quantity: 600, unit: "litres" },
    { sku: "MEDICINE", quantity: 40, unit: "kits" },
  ],
  plan: {
    mode: "MULTI_HOP",
    handoffPoint: { lat: 17.3649, lng: 78.5297 },
    totalEtaMin: 26.8,
    centralBaselineEtaMin: 150,
    timeSavedMin: 123.2,
    legs: [
      {
        legIndex: 1,
        label: "Dry Trunk: Dilsukhnagar -> Dry Handoff",
        vehicleClass: "HEAVY_TRUCK",
        from: { lat: 17.3688, lng: 78.5247 },
        to: { lat: 17.3649, lng: 78.5297 },
        path: [
          { lat: 17.3688, lng: 78.5247 },
          { lat: 17.3649, lng: 78.5297 },
        ],
        distanceKm: 1.03,
        etaMin: 2.5,
        safe: true,
        crossesHazard: false,
      },
      {
        legIndex: 2,
        label: "Flood Insertion (BOAT): Dry Handoff -> Chaderghat",
        vehicleClass: "BOAT",
        from: { lat: 17.3649, lng: 78.5297 },
        to: { lat: 17.3733, lng: 78.4957 },
        path: [
          { lat: 17.3649, lng: 78.5297 },
          { lat: 17.3733, lng: 78.4957 },
        ],
        distanceKm: 4.51,
        etaMin: 19.3,
        safe: false,
        crossesHazard: true,
      },
    ],
  },
  mapsLinks: {
    leg1: "https://www.google.com/maps/dir/?api=1&origin=17.3688,78.5247&destination=17.3649,78.5297&travelmode=driving",
    leg2: "https://www.google.com/maps/dir/?api=1&origin=17.3649,78.5297&destination=17.3733,78.4957&travelmode=driving",
  },
  summary: "Multi-hop relay staged to Chaderghat Relief Camp.",
  createdAt: "2026-12-09T07:00:00.000Z",
};

describe("RelayGrid UI & Accessibility Markup Suite", () => {
  it("PipelineStepper renders semantic <ol> with only <li> direct children", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        SwarmProvider,
        null,
        React.createElement(PipelineStepper)
      )
    );

    const olMatch = /<ol[^>]*aria-label="Agent pipeline"[^>]*>([\s\S]*?)<\/ol>/.exec(
      html
    );
    expect(olMatch).not.toBeNull();
    const inner = olMatch?.[1] ?? "";
    expect(inner.startsWith("<li")).toBe(true);
    // Ensure no direct <div class="contents"> wrappers exist inside <ol>
    expect(inner).not.toContain('class="contents"');
    expect(inner).not.toMatch(/<\/li>\s*<div/);
  });

  it("TopCommandBar renders accessible controls for scenario, flood, supplier, role, and HC", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        SwarmProvider,
        null,
        React.createElement(TopCommandBar, { onOpenOnboard: () => undefined })
      )
    );

    expect(html).toContain('aria-label="Select Hyderabad disaster scenario"');
    expect(html).toContain('aria-label="Trigger Flash Flood simulation"');
    expect(html).toContain('aria-label="Onboard new civic supplier"');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain("Command");
    expect(html).toContain("Driver");
    expect(html).toContain('aria-label="HC"');
    expect(html).toContain('aria-pressed="false"');
  });

  it("CommandWorkspace includes skip link, polite live status region, and mobile Feed|Map|Dispatch tablist", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        SwarmProvider,
        null,
        React.createElement(CommandWorkspace)
      )
    );

    expect(html).toContain("Skip to map");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-label="Mobile workspace view"');
    expect(html).toContain("lg:hidden");
    expect(html).toContain(">Feed<");
    expect(html).toContain(">Map<");
    expect(html).toContain(">Dispatch<");
  });

  it("DriverView renders Google Maps handoff links and 56px touch controls when dispatch is active", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        SwarmProvider,
        {
          initialState: {
            role: "DRIVER",
            dispatches: [SAMPLE_DISPATCH],
            selectedDispatchId: SAMPLE_DISPATCH.id,
          },
        },
        React.createElement(DriverView)
      )
    );

    expect(html).toContain("https://www.google.com/maps/dir/?api=1");
    expect(html).toContain("Open Safe Route in Google Maps");
    expect(html).toContain("Open Leg 2 (Handoff → Shelter) in Maps");
    expect(html).toContain("min-h-[56px]");
    expect(html).toContain("Mark Handoff Complete");
    expect(html).toContain("Mark Delivered");
  });
});

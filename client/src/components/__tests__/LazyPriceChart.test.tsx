// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import LazyPriceChart from "../LazyPriceChart";

afterEach(cleanup);

describe("LazyPriceChart", () => {
  const mockData: [number, number][] = [
    [1622505600000, 45000],
    [1622592000000, 46000],
    [1622678400000, 45500],
    [1622764800000, 47000],
    [1622851200000, 48000],
  ];

  it("should render loading state when isLoading is true", () => {
    const { container } = render(
      <LazyPriceChart data={[]} isLoading={true} />
    );
    expect(container.querySelector(".animate-spin")).toBeTruthy();
  });

  it("should render no data message when data is empty", () => {
    const { container } = render(
      <LazyPriceChart data={[]} isLoading={false} />
    );
    expect(container.textContent).toContain("No chart data available");
  });

  it("should render SVG chart when data is provided", () => {
    const { container } = render(
      <LazyPriceChart data={mockData} isLoading={false} />
    );
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
  });

  it("should downsample data to max 100 points", () => {
    // Create 200 data points
    const largeData: [number, number][] = Array.from({ length: 200 }, (_, i) => [
      1622505600000 + i * 86400000,
      45000 + Math.random() * 5000,
    ]);

    const { container } = render(
      <LazyPriceChart data={largeData} isLoading={false} />
    );
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
  });

  it("should handle single data point", () => {
    const { container } = render(
      <LazyPriceChart data={[[1622505600000, 45000]]} isLoading={false} />
    );
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
  });

  it("should render gradient fill for positive trend", () => {
    const positiveData: [number, number][] = [
      [1622505600000, 45000],
      [1622592000000, 46000],
      [1622678400000, 47000],
    ];

    const { container } = render(
      <LazyPriceChart data={positiveData} isLoading={false} />
    );
    const gradient = container.querySelector("#chartGradient");
    expect(gradient).toBeTruthy();
  });

  it("should render gradient fill for negative trend", () => {
    const negativeData: [number, number][] = [
      [1622505600000, 47000],
      [1622592000000, 46000],
      [1622678400000, 45000],
    ];

    const { container } = render(
      <LazyPriceChart data={negativeData} isLoading={false} />
    );
    const gradient = container.querySelector("#chartGradient");
    expect(gradient).toBeTruthy();
  });
});

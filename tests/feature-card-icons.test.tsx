import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FeatureCard } from "@/app/_components/feature-card";
import {
  ActivityIcon,
  BoxIcon,
  FlaskIcon,
  HeartPulseIcon,
  RocketIcon,
  SparklesIcon,
} from "@/app/_components/icons";

describe("FeatureCard", () => {
  it("renders the icon, the title as a heading and the children", () => {
    render(
      <ul>
        <FeatureCard icon={<span data-testid="icon">i</span>} title="Probes">
          Liveness and readiness
        </FeatureCard>
      </ul>,
    );
    expect(screen.getByRole("listitem")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Probes", level: 3 })).toBeTruthy();
    expect(screen.getByText("Liveness and readiness")).toBeTruthy();
    expect(screen.getByTestId("icon")).toBeTruthy();
  });
});

describe("icons", () => {
  const icons = {
    HeartPulseIcon,
    ActivityIcon,
    FlaskIcon,
    BoxIcon,
    RocketIcon,
    SparklesIcon,
  };

  it.each(Object.entries(icons))("%s renders a decorative svg", (_name, Component) => {
    const { container } = render(<Component />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelectorAll("path").length).toBeGreaterThan(0);
  });
});

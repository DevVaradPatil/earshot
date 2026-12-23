import "@testing-library/jest-dom/vitest";

// jsdom has no layout, so it does not ship this; Radix sliders expect it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

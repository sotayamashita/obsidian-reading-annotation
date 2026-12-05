export default {
	mutate: ["src/**/*.ts", "!src/**/*.test.ts", "!src/__mocks__/**"],
	plugins: ["@stryker-mutator/vitest-runner"],
	reporters: ["clear-text", "progress"],
	testRunner: "vitest",
};

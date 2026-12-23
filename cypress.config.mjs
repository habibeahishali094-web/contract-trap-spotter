import { defineConfig } from "cypress";

export default defineConfig({
  video: true,
  viewportWidth: 1280,
  viewportHeight: 800,
  includeShadowDom: true,
  e2e: {
    baseUrl: "http://127.0.0.1:4173",
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: false,
    // Videodaki yazılar okunsun diye pencere büyük açılır.
    setupNodeEvents(on) {
      on("before:browser:launch", (browser, options) => {
        if (browser.name === "electron") {
          options.preferences.width = 1920;
          options.preferences.height = 1080;
        }
        return options;
      });
    }
  }
});

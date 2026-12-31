import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.STUDY_PLAN_BUILD_DIR || ".next",
  async redirects() {
    const source = "/subjects/:id/english/annual-knowledge";
    const destination = "/subjects/:id/english/six-knowledge";
    return [
      { source, destination, permanent: true },
      { source: source + "/:slug", destination: destination + "/topics/:slug", permanent: true },
      { source: "/subjects/:id/math/thinking/:path*", destination: "/subjects/:id", permanent: true },
    ];
  },
  // Isolated production builds never reuse the previous release's webpack cache.
  ...(process.env.STUDY_PLAN_LOW_MEMORY_BUILD === "1" && {
    webpack(config, { dev }) {
      if (!dev) config.cache = false;
      return config;
    },
  }),
  experimental: process.env.STUDY_PLAN_LOW_MEMORY_BUILD === "1" ? {
    cpus: 1,
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
    parallelServerCompiles: false,
    parallelServerBuildTraces: false,
  } : undefined,
  outputFileTracingIncludes: {
    "/api/math/six-lower/review": ["./content/six-lower/review.pdf"],
    "/subjects/*/english/focus/*": ["./src/server/english-focus/*.json"],
    "/api/english/focus/*": ["./src/server/english-focus/*.json"],
    "/api/english/focus/audio/*": ["./content/english-focus/audio/*.mp3"],
    "/subjects/*/english/final-exams": ["./src/server/english-finals/*.txt", "./content/english-finals/source.encrypted.json"],
    "/subjects/*/english/final-exams/*": ["./src/server/english-finals/*.txt", "./content/english-finals/source.encrypted.json"],
    "/api/english/final-exams/*": ["./src/server/english-finals/*.txt", "./content/english-finals/source.encrypted.json"],
    "/api/english/final-exams/media/*": ["./content/english-finals/audio/*.mp3", "./content/english-finals/student.pdf", "./content/english-finals/written-*.pdf", "./content/grade-six-reviews/english-source-print.encrypted.json"],
    "/subjects/*/chinese/annual-knowledge/**": ["./content/grade-six-reviews/wuxi-annual-chinese.encrypted.json"],
    "/api/grade-six-reviews/**": ["./content/grade-six-reviews/*.encrypted.json"],
    "/subjects/*/math/atlas": ["./content/grade-six-reviews/math-reader.encrypted.json"],
    "/subjects/*/math/final-exams": ["./content/grade-six-reviews/math-final-{assessment,original}.encrypted.json"],
    "/subjects/*/math/final-exams/*": ["./content/grade-six-reviews/math-final-{assessment,original}.encrypted.json"],
    "/api/math/final-exams/*": ["./content/grade-six-reviews/math-final-{assessment,original}.encrypted.json"],
    "/subjects/*/english/six-grammar": ["./content/grade-six-reviews/pep-six-grammar-reader.encrypted.json"],
    "/subjects/*/english/six-grammar/*": ["./content/grade-six-reviews/pep-six-grammar-reader.encrypted.json"],
    "/api/english/locked": ["./content/grade-six-reviews/pep-six-grammar-reader.encrypted.json"],
    "/subjects/*/english/grammar/*": ["./content/grade-six-reviews/school-grammar-reader.encrypted.json"],
    "/subjects/*/english/term-review": ["./content/english-six-knowledge/manifest.public.json", "./content/english-six-knowledge/sealed/book.encrypted.json"],
    "/subjects/*/english/term-review/*": ["./content/english-extension/questions.public.json", "./content/english-extension/short-choices.public.json"],
    "/subjects/*/english/atlas": ["./content/grade-six-reviews/english-atlas-reader.encrypted.json"],
    "/api/extension-practice/**": ["./content/math-extension/questions.public.json", "./content/math-extension/answers.encrypted.json", "./content/english-extension/questions.public.json", "./content/english-extension/answers.encrypted.json", "./content/english-extension/short-choices.public.json"],
    "/subjects/*/math/extension-bank*": ["./content/math-extension/questions.public.json"],
    "/subjects/*/math/extension-bank/**": ["./content/math-extension/questions.public.json"],
    "/subjects/*/english/extension-practice*": ["./content/english-extension/questions.public.json", "./content/english-extension/short-choices.public.json"],
    "/subjects/*/english/extension-practice/**": ["./content/english-extension/questions.public.json", "./content/english-extension/short-choices.public.json"],
    "/subjects/*/english/six-knowledge*": ["./content/english-six-knowledge/manifest.public.json", "./content/english-six-knowledge/sealed/book.encrypted.json", "./content/grade-six-reviews/wuxi-annual-english.encrypted.json"],
    "/subjects/*/english/six-knowledge/**": ["./content/english-six-knowledge/manifest.public.json", "./content/english-six-knowledge/sealed/book.encrypted.json", "./content/grade-six-reviews/wuxi-annual-english.encrypted.json"],
    "/api/english/toefl-temp/**": ["./content/toefl-temp/audio/*.mp3"],
    "/api/chinese/six/**": ["./content/chinese-six/sealed/**/*"],
    "/subjects/*/chinese/six/**": ["./content/chinese-six/sealed/bank.encrypted.json"],
    "/api/math/grade6-bank/**": [
      "./content/grade6-bank/manifest.json",
      "./content/grade6-bank/questions.public.json",
      "./content/grade6-bank/questions.native.public.json",
      "./content/grade6-bank/public/**/*",
      "./content/grade6-bank/sealed/**/*",
    ],
    "/subjects/*/math/problem-bank*": ["./content/grade6-bank/manifest.json"],
    "/subjects/*/math/problem-bank/**": ["./content/grade6-bank/manifest.json"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.githubusercontent.com",
        pathname: "/media/zhelinz8108-sys/congcong-study/**",
      },
    ],
  },
  outputFileTracingExcludes: {
    "/api/english/six/**": ["./content/english-six/assets/**/*", "./content/english-six/ocr-work/**/*"],
    "/*": [
      "./content/math-extension/research/**/*",
      "./content/english-extension/research/**/*",
      "./content/english-six-knowledge/private/**/*",
      "./content/chinese-six/*.private.json",
      "./content/chinese-six/pages/**/*",
      "./content/grade6-bank/answers.private.json",
      "./content/grade6-bank/import-audit.private.json",
      "./content/grade6-bank/private/**/*",
    ],
    "/api/upload": [
      "./public/**/*",
      "./.chrome-*-profile/**/*",
      "./.tmp-*/**/*",
      "./downloads/**/*",
      "./tmp/**/*",
    ],
    "/api/files/*": [
      "./public/**/*",
      "./.chrome-*-profile/**/*",
      "./.tmp-*/**/*",
      "./downloads/**/*",
      "./tmp/**/*",
    ],
  },
};

export default nextConfig;

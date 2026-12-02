import { FlatCompat } from "@eslint/eslintrc";
import js from "@eslint/js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname
});

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      ".next-*/**", // 측정·검증용 따로 빌드(NEXT_DIST_DIR)
      ".open-next/**", // Cloudflare 배포 빌드 산출물 — 검사하면 수만 건이 쏟아져 진짜 경고가 묻힌다
      ".wrangler/**",
      "node_modules/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      ".scratch-pw/**",
      "tmp/**", // 코덱스·에이전트 작업 폴더(생성 스크립트·검증 로그) — 커밋도 검사도 하지 않는다

      "next-env.d.ts"
    ]
  },
  js.configs.recommended,
  ...compat.extends("next/core-web-vitals", "next/typescript")
];

export default eslintConfig;

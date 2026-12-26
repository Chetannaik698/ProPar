/// <reference types="vite/client" />

declare const __PROPAAR_ANALYSIS_API_URL__: string;
declare const __PROPAAR_WEBSITE_URL__: string;

declare module '*.css?inline' {
  const content: string;
  export default content;
}


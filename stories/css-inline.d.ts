// Vite resolves `?inline` imports (a stylesheet as a string) in Storybook.
declare module "*.css?inline" {
  const css: string;
  export default css;
}
declare module "*.css";

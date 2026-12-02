import { checkpoint, defineNavBlock, Engine } from "waygraph";

const Page = checkpoint("Hit");
const hit = (name: string) => defineNavBlock({ name: `hit-${name}`, checkpoint: Page, url: `/hit/${name}` });
const engine = new Engine();

export const aFlow = engine.map({ labels: ["pool"] }).gotoPage(hit("a"));
export const bFlow = engine.map({ labels: ["pool"] }).gotoPage(hit("b"));
export const cFlow = engine.map({ labels: ["pool"] }).gotoPage(hit("c"));
export const dFlow = engine.map({ labels: ["pool"] }).gotoPage(hit("d"));
/** Needs the clean environment: pinned to it, and alone there when POOL_EXCLUSIVE is set. */
export const cleanFlow = engine.map({ labels: ["pool"], baseUrl: process.env["POOL_PIN"] ?? "http://unset.test", exclusive: process.env["POOL_EXCLUSIVE"] === "1" }).gotoPage(hit("clean"));

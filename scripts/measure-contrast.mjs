import { spawnSync } from "node:child_process";
import { realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    url: { type: "string" },
    dir: { type: "string" },
    width: { type: "string" },
    height: { type: "string" },
    theme: { type: "string", default: "light" },
    dpr: { type: "string", default: "1" },
    scrollbar: { type: "string", default: "off" },
    format: { type: "string", default: "json" },
    playwright: { type: "string" },
    chrome: { type: "boolean" },
    help: { type: "boolean" },
  },
});

const usage = `node scripts/measure-contrast.mjs (--url URL | --dir DIR) --width PX --height PX
  [--theme light|dark] [--dpr 1|2] [--scrollbar on|off] [--format json|csv]
  [--playwright PATH] [--chrome]`;
const selectors = {
  location: "[data-hero] p:first-child",
  name: "[data-hero] h1",
  role: "[data-hero] h1 + p",
  intro: "[data-hero] h1 + p + p",
  works: '[data-hero] a[href="#works"]:not([aria-label])',
  scroll: '[data-hero] a[aria-label^="SCROLL"]',
};

async function serveBuild(route, root, origin) {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();

  let file;
  try {
    const pathname = decodeURIComponent(url.pathname);
    const candidate = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
    file = await realpath(resolve(root, `.${candidate}`));
    const parts = relative(root, file).split(sep);
    if (parts.some((part) => part.startsWith("."))) return route.fulfill({ status: 404 });
  } catch {
    return route.fulfill({ status: 404 });
  }
  return route.fulfill({ path: file });
}

async function readHero(selectors) {
  const hero = document.querySelector("[data-hero]");
  if (!hero) throw new Error("Missing [data-hero]");
  await hero.querySelector("img")?.decode();
  await document.fonts.ready;
  if ([...document.fonts].some((face) => face.status === "error")) {
    throw new Error("A web font failed to load");
  }
  window.scrollTo({ left: 0, top: 0, behavior: "instant" });
  hero.getBoundingClientRect();
  const entranceAnimations = hero
    .getAnimations({ subtree: true })
    .filter(
      (animation) =>
        animation.playState === "running" &&
        Number.isFinite(animation.effect?.getComputedTiming().endTime),
    );
  await Promise.allSettled(entranceAnimations.map((animation) => animation.finished));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

  const labels = new Map(
    Object.entries(selectors).map(([key, selector]) => [document.querySelector(selector), key]),
  );
  const canvas = new OffscreenCanvas(1, 1).getContext("2d");
  const textBlocks = new Map();
  const walker = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    const element = walker.currentNode.parentElement;
    if (!text || element.closest("svg, script, style, template")) continue;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;

    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const boxes = [...range.getClientRects()]
      .filter(({ width, height }) => width > 0 && height > 0)
      .map(({ left, top, right, bottom }) => [left, top, right, bottom]);
    if (!boxes.length) continue;

    if (!textBlocks.has(element)) {
      const cssColor = getComputedStyle(element).webkitTextFillColor;
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = cssColor;
      canvas.fillRect(0, 0, 1, 1);
      const alpha = canvas.getImageData(0, 0, 1, 1).data[3];
      const opaqueColor = cssColor
        .replace(/^rgba\(([^,]+), ([^,]+), ([^,]+), [^)]+\)$/, "rgb($1, $2, $3)")
        .replace(/ \/ [^)]+\)$/, ")");
      canvas.fillStyle = opaqueColor;
      canvas.fillRect(0, 0, 1, 1);
      const color = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      const key = labels.get(element) ?? `${element.localName}-${textBlocks.size + 1}`;
      textBlocks.set(element, { element: key, text: [], boxes: [], color, alpha: alpha / 255 });
      element.setAttribute("data-contrast-measure-text", "");
    }
    textBlocks.get(element).text.push(text);
    textBlocks.get(element).boxes.push(...boxes);
  }
  return {
    clientWidth: document.documentElement.clientWidth,
    blocks: [...textBlocks.values()],
  };
}

function pixels(image, width, height) {
  const expectedBytes = width * height * 3;
  const result = spawnSync("magick", ["png:-", "-colorspace", "sRGB", "-depth", "8", "rgb:-"], {
    input: image,
    maxBuffer: expectedBytes + 1024 * 1024,
    timeout: 20_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 || result.stdout.length !== expectedBytes) {
    throw new Error(result.stderr.toString().trim() || "Unexpected screenshot dimensions");
  }
  return result.stdout;
}

function linear(channel) {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance(red, green, blue) {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrastAt(image, i, { color, alpha }) {
  const [r, g, b] = color;
  const red = r * alpha + image[i] * (1 - alpha);
  const green = g * alpha + image[i + 1] * (1 - alpha);
  const blue = b * alpha + image[i + 2] * (1 - alpha);
  const foreground = luminance(red, green, blue);
  const background = luminance(image[i], image[i + 1], image[i + 2]);
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
}

function glyphs(block, width, height, dpr, whiteMask, blackMask, hidden) {
  const glyphPixels = new Set();
  let min = Infinity;
  let solidPixels = 0;
  for (const [left, top, right, bottom] of block.boxes) {
    for (
      let y = Math.max(0, Math.floor(top) * dpr);
      y < Math.min(height, Math.ceil(bottom) * dpr);
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(left) * dpr);
        x < Math.min(width, Math.ceil(right) * dpr);
        x++
      ) {
        const pixel = y * width + x;
        if (glyphPixels.has(pixel)) continue;
        const i = pixel * 3;
        const coverage = Math.min(
          whiteMask[i] - blackMask[i],
          whiteMask[i + 1] - blackMask[i + 1],
          whiteMask[i + 2] - blackMask[i + 2],
        );
        if (coverage <= 4) continue;
        glyphPixels.add(pixel);
        if (coverage < 251) continue;
        min = Math.min(min, contrastAt(hidden, i, block));
        solidPixels++;
      }
    }
  }
  if (!solidPixels)
    throw new Error(`No solid glyph pixels for ${block.element} (${glyphPixels.size} mask pixels)`);
  return { block, glyphPixels, min, solidPixels };
}

function outerContrast(sample, allGlyphs, background, width, height, radius) {
  const outer = new Set();
  for (const pixel of sample.glyphPixels) {
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
        const neighbor = pixel + dy * width + dx;
        if (!allGlyphs.has(neighbor)) outer.add(neighbor);
      }
    }
  }
  const ratios = Array.from(outer, (pixel) => contrastAt(background, pixel * 3, sample.block));
  ratios.sort((a, b) => a - b);
  return ratios[Math.ceil(ratios.length * 0.05) - 1] ?? null;
}

async function measure() {
  const width = Number(values.width);
  const height = Number(values.height);
  const dpr = Number(values.dpr);
  const { theme, scrollbar, format } = values;
  if (
    Boolean(values.dir) === Boolean(values.url) ||
    ![width, height].every((size) => Number.isSafeInteger(size) && size > 0) ||
    ![1, 2].includes(dpr) ||
    !["light", "dark"].includes(theme) ||
    !["on", "off"].includes(scrollbar) ||
    !["json", "csv"].includes(format)
  ) {
    throw new Error(usage);
  }
  const root = values.dir ? await realpath(values.dir) : null;
  const url = new URL(values.url ?? "http://contrast-measurement.test/");
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Use an HTTP or HTTPS URL");

  const require = createRequire(import.meta.url);
  let playwrightPath;
  try {
    playwrightPath = require.resolve(values.playwright ? resolve(values.playwright) : "playwright");
  } catch (cause) {
    throw new Error(
      "Playwright が見つかりません。--playwright でリポジトリ外にインストールした playwright パッケージのパスを指定してください。",
      { cause }
    );
  }
  const { chromium } = require(playwrightPath);
  const browser = await chromium.launch({
    channel: values.chrome ? "chrome" : "chromium",
    ignoreDefaultArgs: ["--hide-scrollbars"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      colorScheme: theme,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    if (root) await page.route("**/*", (route) => serveBuild(route, root, url.origin));
    const response = await page.goto(url.href, { waitUntil: "load" });
    if (!response?.ok()) throw new Error(`Page returned HTTP ${response?.status()}`);
    await page.addStyleTag({
      content:
        scrollbar === "on"
          ? "html { overflow-y: scroll !important; } html::-webkit-scrollbar { width: 15px !important; }"
          : "html::-webkit-scrollbar { width: 0 !important; }",
    });

    const { clientWidth, blocks } = await page.evaluate(readHero, selectors);
    if (clientWidth !== width - (scrollbar === "on" ? 15 : 0)) {
      throw new Error(`Scrollbar setting not applied (clientWidth: ${clientWidth})`);
    }
    if (!blocks.length) throw new Error("No visible hero text");

    const pixelWidth = width * dpr;
    const pixelHeight = height * dpr;
    const shot = async () => {
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      return pixels(await page.screenshot({ scale: "device" }), pixelWidth, pixelHeight);
    };
    const textSelector = "[data-contrast-measure-text]";
    const shotWithFill = async (color) => {
      const style = await page.addStyleTag({
        content: `${textSelector} { -webkit-text-fill-color: ${color} !important; }`,
      });
      try {
        return await shot();
      } finally {
        await style.evaluate((element) => element.remove());
      }
    };
    const whiteMask = await shotWithFill("white");
    const blackMask = await shotWithFill("black");
    const hidden = await shotWithFill("transparent");
    await page.addStyleTag({
      content: `${textSelector} { text-shadow: none !important; }`,
    });
    const unshadowed = await shotWithFill("transparent");

    const samples = blocks.map((block) =>
      glyphs(block, pixelWidth, pixelHeight, dpr, whiteMask, blackMask, hidden),
    );
    const allGlyphs = new Set(samples.flatMap(({ glyphPixels }) => [...glyphPixels]));
    const rows = samples.map((sample) => ({
      width,
      height,
      theme,
      dpr,
      scrollbar,
      clientWidth,
      browser: browser.version(),
      element: sample.block.element,
      text: sample.block.text.join(" "),
      underGlyphMin: sample.min,
      outerP05: outerContrast(sample, allGlyphs, unshadowed, pixelWidth, pixelHeight, 3 * dpr),
      solidPixels: sample.solidPixels,
    }));
    if (format === "json") return JSON.stringify(rows, null, 2);
    const csvCell = (value) =>
      typeof value === "string" ? `"${value.replaceAll('"', '""')}"` : (value ?? "");
    return [
      Object.keys(rows[0]).join(","),
      ...rows.map((row) => Object.values(row).map(csvCell).join(",")),
    ].join("\n");
  } finally {
    await browser.close();
  }
}

try {
  console.log(values.help ? usage : await measure());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

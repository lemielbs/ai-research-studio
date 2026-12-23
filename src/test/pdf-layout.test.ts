import { describe, expect, it } from "vitest";
import { encode } from "fast-png";
import { buildPdf, checkPdf } from "@/lib/pdf";
import { THEMES } from "@/lib/themes";
import { buildLaunchKitSample } from "@/lib/launch-kit";

function png(width = 480, height = 320, alpha = false) {
  const channels = alpha ? 4 : 3;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      data[i] = x % 256; data[i + 1] = y % 256; data[i + 2] = (x + y) % 256;
      if (alpha) data[i + 3] = x < width / 2 ? 120 : 255;
    }
  }
  return "data:image/png;base64," + Buffer.from(encode({width,height,data,channels,depth:8})).toString("base64");
}

const cover = png(320, 480);
const art = png();
const title = "A practical guide for planning meaningful routines and tracking your progress without getting overwhelmed";
const book = { title: "Daily routines", subtitle: "A practical workbook", productType: "workbook",
  completeCover: true, cover, coverByline: "LJ Digital Studio" };
const chapters = [
  { title, image_url: art, content: "Start with your current routine.\n\n## Worked steps\n\n> Example: One small change\n> Make time in the morning.\n\n## Worksheet: Daily plan\n\n> Instructions: Take your time.\n\n> Field: What are your three priorities and why?\n\n> Field: Date\n\n> Checkpoint: Check your plan.\n\nANCHOR_ONE" },
  { title: "Review progress", image_url: art, content: "## Worksheet: Review\n\n> Field: What did you learn today?\n\n- [ ] Check progress\n\n| Day | Notes |\n| --- | --- |\n| Monday | |\n| Tuesday | |\n\n> Checkpoint: Done.\n\nANCHOR_TWO" },
];

describe("editorial PDF layout", () => {
  it.each(THEMES.map(({id}) => id))("keeps chapters distinct, contents and fillable fields in %s", async (theme) => {
    const positions: number[] = [];
    const pdf = await buildPdf({...book, theme}, chapters, (_, page) => { positions.push(page); });
    const output = pdf.output();
    expect(positions[0]).toBe(3);
    expect(positions[1]).toBeGreaterThan(positions[0]!);
    expect(output).toContain("ANCHOR_ONE");
    expect(output).toContain("ANCHOR_TWO");
    expect(output).toContain("/AcroForm");
    const { issues } = await checkPdf({...book, theme}, chapters);
    expect(issues.filter(({message}) => /edge|blank|missing.*field|outside the page/i.test(message))).toEqual([]);
  });

  it("compresses opaque PNG and preserves transparent PNG without dropping images", async () => {
    const big = png(960, 640);
    const transparent = png(480, 320, true);
    const { doc, issues } = await checkPdf({...book, cover: big}, [
      {...chapters[0]!, image_url: transparent}, {...chapters[1]!, image_url: big},
    ]);
    expect(issues.filter(({message}) => /image could not|artwork could not/i.test(message))).toEqual([]);
    const output = doc.output();
    expect(output).toContain("/SMask");
    expect(output).toContain("/FlateDecode");
    expect(doc.output("arraybuffer").byteLength).toBeLessThan(960 * 640 * 3);
  });

  it("flags missing artwork in an illustrated book and exports a sample from the same page plan", async () => {
    const { issues } = await checkPdf(book, [chapters[0]!, {...chapters[1]!, image_url: null}]);
    expect(issues).toContainEqual(expect.objectContaining({chapterIndex: 1, message: expect.stringContaining("missing its chapter artwork")}));
    const sample = await buildLaunchKitSample(book, chapters);
    expect(sample.first).toBe(3);
    expect(sample.pdf.getNumberOfPages()).toBe(1 + sample.pages.length);
    expect(sample.pdf.output()).not.toContain("/Subtype /Widget");
  });

  it("flows oversized paragraphs, worked examples, and tables without lost end markers", async () => {
    const many = Array.from({length: 65}, (_, i) => "A useful detailed example " + i + " helps the reader consider alternatives.").join(" ");
    const table = Array.from({length: 36}, (_, i) => "| Week " + (i + 1) + " | |").join("\n");
    const content = "## Plan\n\n" + many + " END_PARAGRAPH\n\n> Example: Long example\n> " + many + " END_EXAMPLE\n\n## Worksheet: Long table\n\n| Week | Notes |\n| --- | --- |\n" + table + "\n\n> Checkpoint: END_TABLE";
    const { doc, issues } = await checkPdf({...book, cover: null, completeCover: false}, [{title:"Detailed plan",content}]);
    expect(doc.output()).toContain("END_PARAGRAPH");
    expect(doc.output()).toContain("END_EXAMPLE");
    expect(doc.output()).toContain("END_TABLE");
    expect(issues.filter(({message}) => /edge|blank|outside the page/.test(message))).toEqual([]);
  });
});

describe("dual-use workbook answer fields", () => {
  it("writes fixed readable text appearances with printable, independent widgets", async () => {
    const { doc, issues } = await checkPdf(book, chapters);
    const pdf = doc.output();
    expect(pdf).toContain("/DA (/Helv 11 Tf 0 g)");
    expect(pdf).toContain("/DA (/Helv 10 Tf 0 g)");
    expect(pdf).toContain("/DR << /Font << /Helv << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >>");
    const widgets = pdf.split(/\nendobj\s*\n/).filter((object) => object.includes("/Subtype /Widget"));
    expect(widgets).toHaveLength(6);
    expect(widgets.every((object) => /\/F 4(?:\s|$)/.test(object))).toBe(true);
    const names = widgets.map((object) => object.match(/\/T \(([^)]*)\)/)?.[1]);
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(widgets.length);
    expect(widgets.filter((object) => object.includes("/FT /Tx"))).toHaveLength(5);
    expect(widgets.filter((object) => object.includes("/FT /Btn"))).toHaveLength(1);
    expect(issues.filter(({message}) => /missing.*field|outside the page|edge/i.test(message))).toEqual([]);
  });

  it("contains differently shaped art without clipping or oversized headings", async () => {
    const titles = ["A short chapter", "Creating a Sustainable Dating and Parenting Schedule", title, "A chapter without artwork"];
    const images = [png(640,360), png(480,320), png(320,480), null];
    const {doc,issues} = await checkPdf(book, titles.map((title,i)=>({title,image_url:images[i] ?? null,content:"A readable introduction.\n\n## Worksheet: Reflection\n\n> Field: Describe your next steps."})));
    expect(issues.filter(({message}) => /edge|outside the page|blank/.test(message))).toEqual([]);
    expect(issues.some(({message}) => /Portrait chapter artwork/.test(message))).toBe(true);
    expect(issues.some(({message}) => /missing its chapter artwork/.test(message))).toBe(true);
    expect(doc.output()).toContain("Creating a Sustainable Dating");
    expect(doc.output()).toContain("and Parenting Schedule");
  });
});

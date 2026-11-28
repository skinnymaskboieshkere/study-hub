/**
 * Fetches the official subtitles of lessons as compact text, to write their digests from.
 * Sources: cdn.cs50.net (CS50x) and ocw.mit.edu (MIT). Output stays outside the repository.
 *
 *   npx tsx scripts/captions.ts <out folder> <youtubeId>...
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compactTranscript, parseCaptions } from "../src/shared/captions";

const LICENSE = "CC BY-NC-SA 4.0";
const OCW = "https://ocw.mit.edu";
const MIT_COURSES: Record<string, string> = {
  "mit-18-06": "18-06sc-linear-algebra-fall-2011",
  "mit-8-01sc": "8-01sc-classical-mechanics-fall-2016",
};
/** CS50x: lesson of the catalog → the official video the subtitles and timecodes belong to. */
const CS50: Record<string, { original: string; kind: "lectures" | "sections"; week: number }> = {
  h62Jot9rv0g: { original: "SlqjA04_dpk", kind: "lectures", week: 1 },
  "8N5ZpIh9gzM": { original: "8N5ZpIh9gzM", kind: "sections", week: 1 },
  cajuhSwho9E: { original: "h5Gc1n8ZuU8", kind: "lectures", week: 2 },
};

interface Found {
  courseSlug: string;
  captions: string;
  source: { label: string; url: string; license: string; videoId?: string };
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { "user-agent": "study-hub" } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.text();
}

interface OcwResource {
  title?: string;
  video_metadata?: { youtube_id?: string };
  video_files?: { video_captions_resources?: { file?: string }[] };
}

/** youtube id → caption file of every video page of an OCW course. */
async function ocwIndex(courseSlug: string, course: string): Promise<Map<string, Found>> {
  const sitemap = await fetchText(`${OCW}/courses/${course}/sitemap.xml`);
  const pages = [...sitemap.matchAll(/<loc>([^<]*\/resources\/[^<]*)<\/loc>/g)].map(
    (match) => match[1] ?? "",
  );
  const found = new Map<string, Found>();
  const queue = [...pages];
  const worker = async () => {
    for (let page = queue.pop(); page; page = queue.pop()) {
      const resource = await fetchText(`${page}data.json`)
        .then((text) => JSON.parse(text) as OcwResource)
        .catch(() => undefined);
      const id = resource?.video_metadata?.youtube_id;
      const file = resource?.video_files?.video_captions_resources?.find((item) =>
        item.file?.endsWith(".vtt"),
      )?.file;
      if (!id || !file) continue;
      found.set(id, {
        courseSlug,
        captions: new URL(file, OCW).href,
        source: {
          label: `MIT OpenCourseWare — ${resource.title ?? id}`,
          url: page,
          license: LICENSE,
        },
      });
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return found;
}

function cs50(videoId: string): Found | undefined {
  const entry = CS50[videoId];
  if (!entry) return undefined;
  const { kind, week, original } = entry;
  const name = kind === "lectures" ? "lecture" : "section";
  return {
    courseSlug: "cs50x",
    captions: `https://cdn.cs50.net/2025/fall/${kind}/${week}/lang/en/${name}${week}.srt`,
    source: {
      label: `CS50x 2025, Harvard — ${name === "lecture" ? "Lecture" : "Section"} ${week}`,
      url: `https://cs50.harvard.edu/x/weeks/${week}/`,
      license: LICENSE,
      ...(original === videoId ? {} : { videoId: original }),
    },
  };
}

const [out, ...ids] = process.argv.slice(2);
if (!out || ids.length === 0) {
  console.error("usage: npx tsx scripts/captions.ts <out folder> <youtubeId>...");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

/** Courses of the requested videos, from the committed catalog. */
const courseOf = new Map<string, string>();
for (const file of readdirSync("seed/courses")) {
  const course = JSON.parse(readFileSync(path.join("seed/courses", file), "utf8")) as {
    slug: string;
    units: { videos: { youtubeId: string }[] }[];
  };
  for (const video of course.units.flatMap((unit) => unit.videos)) {
    if (!courseOf.has(video.youtubeId)) courseOf.set(video.youtubeId, course.slug);
  }
}

const index = new Map<string, Found>();
for (const [slug, course] of Object.entries(MIT_COURSES)) {
  if (!ids.some((id) => courseOf.get(id) === slug)) continue;
  const cache = path.join(out, `${slug}.index.json`);
  const entries: [string, Found][] = existsSync(cache)
    ? (JSON.parse(readFileSync(cache, "utf8")) as [string, Found][])
    : [...(await ocwIndex(slug, course))];
  writeFileSync(cache, JSON.stringify(entries));
  for (const [id, found] of entries) index.set(id, found);
}

for (const id of ids) {
  const found = cs50(id) ?? index.get(id);
  if (!found) {
    console.log(`${id}\tNO CAPTIONS`);
    continue;
  }
  try {
    const cues = parseCaptions(await fetchText(found.captions));
    const text = compactTranscript(cues);
    writeFileSync(path.join(out, `${id}.txt`), text);
    writeFileSync(
      path.join(out, `${id}.source.json`),
      JSON.stringify({ videoId: id, courseSlug: found.courseSlug, source: found.source }, null, 2),
    );
    console.log(`${id}\t${found.courseSlug}\t${cues.at(-1)?.t ?? 0}s\t${text.length} chars`);
  } catch (error) {
    console.log(`${id}\tFAILED ${error instanceof Error ? error.message : String(error)}`);
  }
}

const hashtagPattern = /#([\p{L}\p{N}_]+)/gu;

export function extractTikTokHashtags(description: string) {
  const hashtags = new Set<string>();
  for (const match of description.matchAll(hashtagPattern)) {
    const tag = match[1]?.normalize("NFC").toLocaleLowerCase("sv-SE");
    if (tag) hashtags.add(tag);
  }
  return [...hashtags].slice(0, 12);
}

export function getTikTokPublishingWindow(publishedAt: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    weekday: "long",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(publishedAt));
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "okänd dag";
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const start = Math.floor(hour / 4) * 4;
  const end = start + 4;
  const formatHour = (value: number) => String(value).padStart(2, "0");
  return {
    weekday,
    hour,
    label: `${weekday}, ${formatHour(start)}–${formatHour(end)}`,
  };
}

/**
 * Parse energetic time from various formats to HH:MM-HH:MM format
 * Supports formats like: "06:00-10:00", "9AM-10AM", "06:00", "before 9AM"
 */
export function parseEnergeticTime(timeString: string | null): {
  from: string;
  to: string;
} | null {
  if (!timeString || typeof timeString !== "string") {
    return null;
  }

  const normalized = timeString.trim().toLowerCase();

  // Format: HH:MM-HH:MM (already in correct format)
  if (/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(normalized)) {
    const [from, to] = normalized.split("-");
    return { from, to };
  }

  // Format: before/around/after TIME (e.g., "before 9am", "around 6:30am")
  const timePatterns = [
    {
      pattern:
        /^(?:before|early|around|after)?\s*(\d{1,2}):?(\d{2})?\s*(am|pm)?\s*(?:to|-)\s*(\d{1,2}):?(\d{2})?\s*(am|pm)?$/,
      handler: (match: RegExpMatchArray) => {
        const fromHour = parseInt(match[1], 10);
        const fromMin = match[2] ? parseInt(match[2], 10) : 0;
        const fromPeriod = match[3] || "am";
        const toHour = parseInt(match[4], 10);
        const toMin = match[5] ? parseInt(match[5], 10) : 0;
        const toPeriod = match[6] || "am";

        const from = formatToken24(
          resolveHour24(fromHour, fromPeriod.toUpperCase() as "AM" | "PM"),
          fromMin,
        );
        const to = formatToken24(
          resolveHour24(toHour, toPeriod.toUpperCase() as "AM" | "PM"),
          toMin,
        );
        return { from, to };
      },
    },
    {
      pattern: /^(?:before|early|around)\s*(\d{1,2}):?(\d{2})?\s*(am|pm)?$/,
      handler: (match: RegExpMatchArray) => {
        const hour = parseInt(match[1], 10);
        const min = match[2] ? parseInt(match[2], 10) : 0;
        const period = match[3] || "am";

        // Assume 3-4 hour window before the time
        const to = formatToken24(
          resolveHour24(hour, period.toUpperCase() as "AM" | "PM"),
          min,
        );
        const fromHour = Math.max(0, hour - 3);
        const from = formatToken24(resolveHour24(fromHour, "AM"), 0);
        return { from, to };
      },
    },
  ];

  for (const { pattern, handler } of timePatterns) {
    const match = normalized.match(pattern);
    if (match) {
      return handler(match);
    }
  }

  return null;
}

/**
 * Convert hours to minutes for storage
 */
export function hoursToMinutes(hours: number | string): number {
  const h = typeof hours === "string" ? parseFloat(hours) : hours;
  return Math.round(h * 60);
}

/**
 * Convert minutes to hours for display
 */
export function minutesToHours(minutes: number | string): string {
  const m = typeof minutes === "string" ? parseInt(minutes, 10) : minutes;
  const hours = m / 60;
  return hours % 1 === 0 ? hours.toString() : hours.toFixed(1);
}

/**
 * Convert HH:MM time format to minutes
 */
export function timeFormatToMinutes(timeString: string): number | null {
  if (!timeString || typeof timeString !== "string") {
    return null;
  }

  const match = timeString.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    return null;
  }

  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

/**
 * Convert minutes to HH:MM time format
 */
export function minutesToTimeFormat(minutes: number | string): string {
  const m = typeof minutes === "string" ? parseInt(minutes, 10) : minutes;
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

interface ParsedTimeToken {
  hour: number;
  minute: number;
  period?: "AM" | "PM";
}

function parseTimeToken(raw: string): ParsedTimeToken | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/([ap])\.?\s*m\.?(?=\s|$|[-–—])/g, "$1m");

  if (cleaned === "noon") return { hour: 12, minute: 0, period: "PM" };
  if (cleaned === "midnight") return { hour: 0, minute: 0, period: "AM" };

  // Compact 4-digit 24-hour time like "0700" or "1930"
  const compactMatch = cleaned.match(/^(\d{2})(\d{2})$/);
  if (compactMatch) {
    const hour = parseInt(compactMatch[1], 10);
    const minute = parseInt(compactMatch[2], 10);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return { hour, minute };
    }
    return null;
  }

  // Standard 12h or 24h with optional minutes (":" or ".") and optional am/pm
  const match = cleaned.match(
    /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/,
  );
  if (!match) return null;

  const hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const period = match[3] ? (match[3].toUpperCase() as "AM" | "PM") : undefined;

  if (minute < 0 || minute > 59) return null;
  if (period) {
    if (hour < 1 || hour > 12) return null;
  } else {
    if (hour < 0 || hour > 23) return null;
  }

  return { hour, minute, period };
}

function resolveHour24(hour: number, period?: "AM" | "PM"): number {
  if (!period) return hour;
  if (period === "PM" && hour !== 12) return hour + 12;
  if (period === "AM" && hour === 12) return 0;
  return hour;
}

function formatToken24(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * Convert a single time string in any common format to 24-hour "HH:MM".
 * Supports: "7:00 AM", "7am", "7.30 pm", "7:00 p.m.", "0700", "19:30", "7:00".
 */
export function convertTo24Hour(time: string): string | null {
  try {
    const token = parseTimeToken(time);
    if (!token) return null;
    const hour24 = resolveHour24(token.hour, token.period);
    return formatToken24(hour24, token.minute);
  } catch (error) {
    console.error("[convertTo24Hour] Error:", error);
    return null;
  }
}

/**
 * Parse a time range string in any common format and return start/end in minutes from midnight.
 * Supports: "7:00 AM - 8:00 AM", "7am-8am", "7 to 8 PM", "7.30am – 8.30am", "0700-0800", "07:00-08:00".
 */
export function parseTimeRange(
  timeRange: string,
): { startMinutes: number; endMinutes: number } | null {
  try {
    if (!timeRange || typeof timeRange !== "string") return null;

    const cleaned = timeRange
      .trim()
      .replace(/^(?:from|between|at)\s+/i, "")
      .replace(/\s+/g, " ");

    const parts = cleaned.split(/\s*(?:[-–—]|\bto\b|\btill\b|\buntil\b|\band\b)\s*/i);
    if (parts.length !== 2) return null;

    const startToken = parseTimeToken(parts[0]);
    const endToken = parseTimeToken(parts[1]);
    if (!startToken || !endToken) return null;

    let startPeriod = startToken.period;
    let endPeriod = endToken.period;

    // Infer missing AM/PM from the other side of the range when unambiguous
    if (!startPeriod && endPeriod && startToken.hour >= 1 && startToken.hour <= 12) {
      const samePeriodStart = resolveHour24(startToken.hour, endPeriod) * 60 + startToken.minute;
      const endMin = resolveHour24(endToken.hour, endPeriod) * 60 + endToken.minute;
      if (samePeriodStart < endMin) {
        startPeriod = endPeriod;
      } else if (endPeriod === "PM") {
        startPeriod = "AM";
      }
    } else if (startPeriod && !endPeriod && endToken.hour >= 1 && endToken.hour <= 12) {
      const startMin = resolveHour24(startToken.hour, startPeriod) * 60 + startToken.minute;
      const samePeriodEnd = resolveHour24(endToken.hour, startPeriod) * 60 + endToken.minute;
      if (samePeriodEnd > startMin) {
        endPeriod = startPeriod;
      } else if (startPeriod === "AM") {
        endPeriod = "PM";
      }
    }

    const startHour24 = resolveHour24(startToken.hour, startPeriod);
    const endHour24 = resolveHour24(endToken.hour, endPeriod);

    const startMinutes = startHour24 * 60 + startToken.minute;
    const endMinutes = endHour24 * 60 + endToken.minute;

    return { startMinutes, endMinutes };
  } catch (error) {
    console.error("[parseTimeRange] Error:", error);
    return null;
  }
}

/**
 * Normalize any supported time range string to canonical "HH:MM-HH:MM" (24-hour) format.
 */
export function normalizeTimeRange(timeRange: string): string {
  const parsed = parseTimeRange(timeRange);
  if (!parsed) {
    return timeRange.replace(/\s+/g, " ").replace(/\s*[-–—]\s*/g, "-").trim();
  }
  return `${minutesToTimeFormat(parsed.startMinutes)}-${minutesToTimeFormat(parsed.endMinutes)}`;
}

/**
 * Extract a time range from a free-form chat message and normalize to "HH:MM-HH:MM".
 */
export function extractTimeRangeFromText(message: string): string | null {
  if (!message || typeof message !== "string") return null;
  const trimmed = message.trim();

  // First try parsing the whole message directly
  const direct = parseTimeRange(trimmed);
  if (direct) {
    return `${minutesToTimeFormat(direct.startMinutes)}-${minutesToTimeFormat(direct.endMinutes)}`;
  }

  // Otherwise scan for an embedded time range inside a sentence
  const timeAtom =
    "(?:\\d{1,2}(?:[:.]\\d{2})?\\s*(?:a\\.?\\s*m\\.?|p\\.?\\s*m\\.?|am|pm)?|\\d{4}|noon|midnight)";
  const rangePattern = new RegExp(
    `(${timeAtom})\\s*(?:[-–—]|\\bto\\b|\\btill\\b|\\buntil\\b)\\s*(${timeAtom})`,
    "i",
  );
  const match = trimmed.match(rangePattern);
  if (!match) return null;

  const parsed = parseTimeRange(`${match[1]} - ${match[2]}`);
  if (!parsed) return null;
  return `${minutesToTimeFormat(parsed.startMinutes)}-${minutesToTimeFormat(parsed.endMinutes)}`;
}

/**
 * Check if two time ranges overlap.
 */
export function doTimeRangesOverlap(range1: string, range2: string): boolean {
  try {
    const parsed1 = parseTimeRange(range1);
    const parsed2 = parseTimeRange(range2);

    if (!parsed1 || !parsed2) {
      return false;
    }

    return (
      parsed1.startMinutes < parsed2.endMinutes &&
      parsed2.startMinutes < parsed1.endMinutes
    );
  } catch (error) {
    console.error("[doTimeRangesOverlap] Error:", error);
    return false;
  }
}

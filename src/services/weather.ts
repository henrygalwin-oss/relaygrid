import { z } from "zod";
import { WeatherSchema, type Weather } from "@/schemas/api";

const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=17.385&longitude=78.4867&current=temperature_2m,precipitation,wind_speed_10m";

const OpenMeteoResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number().finite(),
    precipitation: z.number().finite().min(0),
    wind_speed_10m: z.number().finite().min(0),
  }),
});

export function getStaticWeatherFallback(now: Date = new Date()): Weather {
  return WeatherSchema.parse({
    tempC: 27,
    rainfallMmHr: 2.4,
    windKmh: 14,
    source: "FALLBACK",
    fetchedAt: now.toISOString(),
  });
}

export async function getHyderabadWeather(
  now: () => Date = () => new Date()
): Promise<Weather> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(OPEN_METEO_URL, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      return getStaticWeatherFallback(now());
    }
    const raw: unknown = await res.json();
    const parsed = OpenMeteoResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return getStaticWeatherFallback(now());
    }

    const weather = WeatherSchema.safeParse({
      tempC: parsed.data.current.temperature_2m,
      rainfallMmHr: parsed.data.current.precipitation,
      windKmh: parsed.data.current.wind_speed_10m,
      source: "OPEN_METEO",
      fetchedAt: now().toISOString(),
    });

    return weather.success ? weather.data : getStaticWeatherFallback(now());
  } catch {
    return getStaticWeatherFallback(now());
  } finally {
    clearTimeout(timeout);
  }
}

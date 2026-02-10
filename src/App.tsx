import { useCallback, useEffect, useMemo, useState } from 'react'

type WeatherApiResponse = {
  latitude: number
  longitude: number
  timezone: string
  current_units: {
    temperature_2m: string
    wind_speed_10m: string
  }
  current: {
    time: string
    temperature_2m: number
    wind_speed_10m: number
  }
  hourly_units: {
    temperature_2m: string
    relative_humidity_2m: string
    wind_speed_10m: string
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
    relative_humidity_2m: number[]
    wind_speed_10m: number[]
  }
}

const API_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m'

const LOCATION_NAME = 'Berlin, Germany'
const SUN_IMAGE_PATH = '/sun_image.jpeg'
const THEME_STORAGE_KEY = 'weather-app-theme'
type ThemeMode = 'light' | 'dark'

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (savedTheme === 'light' || savedTheme === 'dark') {
    return savedTheme
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function formatHour(isoDate: string) {
  return new Date(isoDate).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDate(isoDate: string) {
  return new Date(isoDate).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getTemperatureLabel(temperature: number) {
  if (temperature >= 32) return 'Scorching heat'
  if (temperature >= 25) return 'Warm and bright'
  if (temperature >= 16) return 'Comfortably mild'
  if (temperature >= 7) return 'Cool and crisp'
  return 'Cold conditions'
}

function getWindLabel(windSpeed: number) {
  if (windSpeed >= 40) return 'Very windy'
  if (windSpeed >= 25) return 'Breezy'
  if (windSpeed >= 12) return 'Light wind'
  return 'Calm air'
}

function getHumidityLabel(humidity: number) {
  if (humidity >= 85) return 'Very humid'
  if (humidity >= 65) return 'Balanced moisture'
  if (humidity >= 40) return 'Comfortable dry air'
  return 'Dry atmosphere'
}

function App() {
  const [weather, setWeather] = useState<WeatherApiResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)

  const fetchWeather = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    try {
      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }
      setError(null)

      const response = await fetch(API_URL)
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const data = (await response.json()) as WeatherApiResponse
      setWeather(data)
      setLastSyncedAt(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch weather data')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchWeather('initial')
  }, [fetchWeather])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  const currentHourIndex = useMemo(() => {
    if (!weather) return 0
    const hourPrefix = weather.current.time.slice(0, 13)
    const index = weather.hourly.time.findIndex((hour) => hour.startsWith(hourPrefix))
    return index >= 0 ? index : 0
  }, [weather])

  const nextHours = useMemo(() => {
    if (!weather) return []
    return weather.hourly.time.slice(currentHourIndex, currentHourIndex + 6).map((time, idx) => {
      const dataIndex = currentHourIndex + idx
      return {
        time,
        temp: weather.hourly.temperature_2m[dataIndex],
        humidity: weather.hourly.relative_humidity_2m[dataIndex],
        wind: weather.hourly.wind_speed_10m[dataIndex],
      }
    })
  }, [weather, currentHourIndex])

  const humidityValue =
    weather?.hourly.relative_humidity_2m[currentHourIndex] ??
    weather?.hourly.relative_humidity_2m[0] ??
    0
  const windValue = weather?.current.wind_speed_10m ?? 0
  const temperatureValue = weather?.current.temperature_2m ?? 0

  const temperatureLabel = weather ? getTemperatureLabel(temperatureValue) : 'Waiting for data'
  const windLabel = weather ? getWindLabel(windValue) : 'Waiting for data'
  const humidityLabel = weather ? getHumidityLabel(humidityValue) : 'Waiting for data'

  const isBusy = isLoading || isRefreshing
  const isDarkTheme = theme === 'dark'
  const toggleTheme = () => setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))
  const themeToggleLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <main className="relative min-h-screen overflow-hidden bg-(--app-bg) text-(--text-primary) transition-colors duration-300">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'var(--app-glow)' }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: 'var(--app-overlay)' }} />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <header
          className={`relative rounded-3xl border border-(--card-border) bg-(--card-bg) p-6 shadow-2xl shadow-black/15 backdrop-blur-xl ${
            isDarkTheme ? 'ring-1 ring-cyan-200/10 shadow-cyan-950/35' : ''
          }`}
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-(--text-accent)">Atmosphere Console</p>
              <h1 className="font-display mt-2 text-3xl leading-tight text-(--text-primary) sm:text-4xl">
                Premium weather pulse for {LOCATION_NAME}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[var(--text-secondary)]">
                Real-time snapshot from Open-Meteo with hourly trend intelligence and comfort-focused
                highlights.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 sm:items-end">
              <p className="rounded-full border border-[var(--chip-border)] bg-[var(--chip-bg)] px-3 py-1 text-xs text-[var(--chip-text)]">
                {weather ? `Latest reading ${formatDate(weather.current.time)}` : 'Awaiting first sync'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className={`inline-flex items-center justify-center rounded-xl border border-[var(--control-border)] bg-[var(--control-bg)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--control-hover-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                    isDarkTheme ? 'shadow-lg shadow-cyan-950/30' : ''
                  }`}
                  aria-label={themeToggleLabel}
                  aria-pressed={theme === 'dark'}
                >
                  {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </button>
                <button
                  type="button"
                  onClick={() => fetchWeather('refresh')}
                  className="inline-flex min-w-32 items-center justify-center rounded-xl bg-linear-to-r from-cyan-300 via-sky-400 to-indigo-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={isBusy}
                  aria-label="Refresh weather data"
                >
                  {isBusy ? 'Syncing...' : 'Refresh Data'}
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {lastSyncedAt ? `Last synced ${lastSyncedAt.toLocaleTimeString()}` : 'Not synced yet'}
              </p>
            </div>
          </div>
        </header>

        {error && (
          <section className="rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] p-4 text-sm text-[var(--error-text)]">
            <p className="font-medium">Weather feed unavailable.</p>
            <p className="mt-1">Reason: {error}. Please try refreshing in a moment.</p>
          </section>
        )}

        <section className="grid gap-6 lg:grid-cols-3">
          <article
            className={`relative overflow-hidden rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 shadow-xl shadow-black/15 backdrop-blur-xl lg:col-span-2 ${
              isDarkTheme ? 'ring-1 ring-cyan-200/8' : ''
            }`}
          >
            <div className="absolute -right-14 -top-16 h-40 w-40 rounded-full bg-[var(--ambient-cyan)] blur-3xl" />
            <div className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-[var(--ambient-indigo)] blur-3xl" />

            <div className="relative">
              <p className="text-sm uppercase tracking-[0.2em] text-[var(--text-secondary)]">Current Conditions</p>
              <h2 className="font-display mt-2 text-4xl text-[var(--text-primary)] sm:text-5xl">
                {isLoading ? '--' : `${temperatureValue}${weather?.current_units.temperature_2m}`}
              </h2>
              <p className="mt-2 text-base text-[var(--text-accent)]">{temperatureLabel}</p>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Wind</p>
                  <p className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
                    {isLoading
                      ? '--'
                      : `${windValue} ${weather?.current_units.wind_speed_10m ?? 'km/h'}`}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{windLabel}</p>
                </div>
                <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Humidity</p>
                  <p className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
                    {isLoading
                      ? '--'
                      : `${humidityValue}${weather?.hourly_units.relative_humidity_2m ?? '%'}`}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{humidityLabel}</p>
                </div>
                <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Timezone</p>
                  <p className="mt-2 text-xl font-semibold text-[var(--text-primary)]">{weather?.timezone ?? '--'}</p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">Coordinates live in UTC context</p>
                </div>
              </div>
            </div>
          </article>

          <aside
            className={`rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 shadow-xl shadow-black/15 backdrop-blur-xl ${
              isDarkTheme ? 'ring-1 ring-cyan-200/8' : ''
            }`}
          >
            <p className="text-sm uppercase tracking-[0.2em] text-[var(--text-secondary)]">Geo Snapshot</p>
            <div className="mt-5 space-y-4">
              <figure className="group relative overflow-hidden rounded-2xl border border-[var(--subtle-border)]">
                <img
                  src={SUN_IMAGE_PATH}
                  alt="Sky and sunlight reflecting on calm water"
                  className="h-44 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  loading="lazy"
                />
                <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-slate-950/70 via-slate-900/25 to-transparent" />
                <figcaption className="absolute bottom-3 left-3 right-3 text-xs leading-relaxed text-white/95">
                  Atmospheric moment: sunlight and cloud cover, mirroring the app's live climate view.
                </figcaption>
              </figure>

              <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Location</p>
                <p className="font-display mt-2 text-2xl text-[var(--text-accent)]">{LOCATION_NAME}</p>
              </div>
              <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Latitude</p>
                <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                  {weather ? weather.latitude.toFixed(2) : '--'}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Longitude</p>
                <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                  {weather ? weather.longitude.toFixed(2) : '--'}
                </p>
              </div>
            </div>
          </aside>
        </section>

        <section
          className={`rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 shadow-xl shadow-black/15 backdrop-blur-xl ${
            isDarkTheme ? 'ring-1 ring-cyan-200/8' : ''
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <h3 className="font-display text-2xl text-[var(--text-primary)]">Next 6 Hours</h3>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">Hourly trend board</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            {nextHours.map((item) => (
              <article
                key={item.time}
                className={`group rounded-2xl border border-[var(--subtle-border)] bg-[var(--subtle-bg)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--chip-border)] hover:bg-[var(--card-hover-bg)] ${
                  isDarkTheme ? 'shadow-lg shadow-slate-950/30' : ''
                }`}
              >
                <p className="text-sm text-[var(--text-secondary)]">{formatHour(item.time)}</p>
                <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                  {item.temp}
                  {weather?.hourly_units.temperature_2m}
                </p>
                <p className="mt-2 text-xs uppercase tracking-widest text-[var(--text-secondary)]">
                  Humidity {item.humidity}
                  {weather?.hourly_units.relative_humidity_2m}
                </p>
                <p className="mt-1 text-xs uppercase tracking-widest text-[var(--text-secondary)]">
                  Wind {item.wind} {weather?.hourly_units.wind_speed_10m}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

export default App

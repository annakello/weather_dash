import React, { useEffect, useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { motion } from "framer-motion";

const OWM_BASE = "https://api.openweathermap.org/data/2.5";
const ICON_URL = "http://openweathermap.org/img/wn/";
const API_KEY = import.meta.env.VITE_OWM_API_KEY || "REPLACE_WITH_YOUR_KEY";

function unixToTime(ts) {
  const d = new Date(ts * 1000);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/* reduce 3-hour forecast into daily summary (used for the 5-day list) */
function dailySummaryFromForecast(list) {
  const map = {};
  list.forEach((item) => {
    const date = new Date(item.dt * 1000).toISOString().slice(0, 10);
    if (!map[date]) map[date] = [];
    map[date].push(item);
  });
  const days = Object.keys(map)
    .slice(0, 6)
    .map((date) => {
      const items = map[date];
      // choose item closest to midday as representative
      let best = items[0];
      const target = 12;
      items.forEach((it) => {
        const hour = new Date(it.dt * 1000).getHours();
        if (
          Math.abs(hour - target) <
          Math.abs(new Date(best.dt * 1000).getHours() - target)
        ) {
          best = it;
        }
      });
      const temps = items.map((i) => i.main.temp);
      const min = Math.min(...temps);
      const max = Math.max(...temps);
      return {
        date,
        temp: best.main.temp,
        min,
        max,
        weather: best.weather[0],
      };
    });
  return days;
}

export default function WeatherDash() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Accra");
  const [current, setCurrent] = useState(null); // << consistent name
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* vibes dictionary (randomized selection) */
  const vibes = {
    Clear: [
      "☀️ Perfect day for sunglasses and iced coffee 😎☕",
      "🌞 Great weather for a picnic in the park 🧺🌳",
      "😌 Chill vibes — take a relaxing walk outside 🚶‍♂️",
    ],
    Rain: [
      "☔ Stay cozy with tea and a good book 📖🍵",
      "🎶 Rainy days call for lo-fi beats and blankets 🎧🛋️",
      "🌧️ Don’t forget your umbrella — puddle-jumping optional 😉",
    ],
    Snow: [
      "❄️ Bundle up, it’s a movie-and-blanket kind of day 🎥🧣",
      "⛄ Perfect time for snowball fights and hot chocolate 🍫☕",
      "🧤 Cozy winter vibes — gloves recommended!",
    ],
    Clouds: [
      "⛅ Soft skies, great for a reflective walk 🚶‍♀️",
      "🌤️ Perfect day for journaling or sketching ✍️🎨",
      "😌 Calm weather — just breathe and enjoy the moment 🌬️",
    ],
    Thunderstorm: [
      "🌩️ Stay safe indoors — maybe some gaming time 🎮⚡",
      "⚡ Dramatic skies! Watch the storm with a warm drink ☕",
      "🌪️ Not the best day for travel, good day for Netflix 📺",
    ],
  };

  const getVibe = (condition) => {
    const vibeOptions = vibes[condition] || ["🌍 Enjoy the day your way!"];
    return vibeOptions[Math.floor(Math.random() * vibeOptions.length)];
  };

  const fetchWeatherByCity = async (q) => {
    if (!API_KEY || API_KEY === "REPLACE_WITH_YOUR_KEY") {
      setError("No API key set. Put VITE_OWM_API_KEY in your .env file.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const cw = await fetch(
        `${OWM_BASE}/weather?q=${encodeURIComponent(q)}&units=metric&appid=${API_KEY}`
      ).then((r) => r.json());
      if (cw.cod && cw.cod !== 200) throw new Error(cw.message || "Failed to fetch current weather");
      setCurrent(cw);

      const fc = await fetch(
        `${OWM_BASE}/forecast?q=${encodeURIComponent(q)}&units=metric&appid=${API_KEY}`
      ).then((r) => r.json());
      if (fc.cod && fc.cod !== "200") throw new Error(fc.message || "Failed to fetch forecast");
      setForecast(fc.list || []);
      setCity(`${cw.name}, ${cw.sys?.country ?? ""}`);
    } catch (err) {
      setError(err.message || "Error fetching weather");
      setCurrent(null);
      setForecast([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchWeatherByCoords = async (lat, lon) => {
    if (!API_KEY || API_KEY === "REPLACE_WITH_YOUR_KEY") {
      setError("No API key set. Put VITE_OWM_API_KEY in your .env file.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const cw = await fetch(
        `${OWM_BASE}/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`
      ).then((r) => r.json());
      if (cw.cod && cw.cod !== 200) throw new Error(cw.message || "Failed to fetch current weather");
      setCurrent(cw);

      const fc = await fetch(
        `${OWM_BASE}/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`
      ).then((r) => r.json());
      if (fc.cod && fc.cod !== "200") throw new Error(fc.message || "Failed to fetch forecast");
      setForecast(fc.list || []);
      setCity(`${cw.name}, ${cw.sys?.country ?? ""}`);
    } catch (err) {
      setError(err.message || "Error fetching weather");
      setCurrent(null);
      setForecast([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeatherByCity(city.split(",")[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!query) return;
    fetchWeatherByCity(query);
    setQuery("");
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => setError(err.message || "Failed to get location")
    );
  };

  const daily = useMemo(() => (forecast.length ? dailySummaryFromForecast(forecast) : []), [forecast]);

  const chartData = useMemo(
    () => forecast.slice(0, 12).map((f) => ({ time: unixToTime(f.dt), temp: Number(f.main.temp) })),
    [forecast]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-white p-6">
      <div className="max-w-5xl mx-auto">
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800">WeatherDash</h1>
          <div className="flex items-center gap-2">
            <button onClick={handleGeolocate} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-sm hover:opacity-90">Use my location</button>
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search city (e.g. London)" className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm" />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-sm">Search</button>
            </form>
          </div>
        </motion.header>

        <main className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left column - current */}
          <section className="col-span-2 bg-white rounded-2xl p-6 shadow-md">
            {loading && <div className="text-sm text-slate-500">Loading...</div>}
            {error && <div className="text-sm text-red-600 mt-1">{error}</div>}

            <div className="flex items-start gap-6">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-slate-500">Current</div>
                    <h2 className="text-2xl font-bold text-slate-800">{city}</h2>
                  </div>

                  <div className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {current && current.weather[0]?.icon && (
                        <img src={`${ICON_URL}${current.weather[0].icon}@2x.png`} alt={current.weather[0].description} className="w-12 h-12" />
                      )}
                      <div className="text-5xl font-extrabold text-slate-900">{current ? Math.round(current.main.temp) : "--"}°C</div>
                    </div>
                    <div className="text-sm text-slate-500">Feels like {current ? Math.round(current.main.feels_like) : "--"}°C</div>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-slate-50">
                    <div className="text-xs text-slate-500">Conditions</div>
                    <div className="text-sm font-medium capitalize">{current ? current.weather[0].description : "--"}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50">
                    <div className="text-xs text-slate-500">Humidity</div>
                    <div className="text-sm font-medium">{current ? `${current.main.humidity}%` : "--"}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50">
                    <div className="text-xs text-slate-500">Wind</div>
                    <div className="text-sm font-medium">{current ? `${current.wind.speed} m/s` : "--"}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50">
                    <div className="text-xs text-slate-500">Pressure</div>
                    <div className="text-sm font-medium">{current ? `${current.main.pressure} hPa` : "--"}</div>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="text-xs text-slate-500">Next 36 hours (temp)</div>
                  <div className="h-40 mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <XAxis
                          dataKey="time"
                          tickFormatter={(timeStr) => {
                            const [hour] = timeStr.split(":"); 
                            return hour + "hr";
                          }}
                        />
                        <YAxis
                          hide={false}
                          domain={[0, "dataMax + 5"]}
                          tickFormatter={(temp) => Math.round(temp)}
                        />
                        <Tooltip
                          formatter={(value) => `${Math.round(value)}°C`}
                          labelFormatter={(label) => {
                            const [hour] = label.split(":");
                            return `${hour}hr`;
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="temp"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ r: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="w-40 flex-shrink-0">
                <div className="bg-gradient-to-b from-white to-sky-50 rounded-xl p-4 text-center shadow-inner">
                  <div className="text-sm text-slate-500">Sunrise</div>
                  <div className="mt-1 font-medium text-slate-700">{current ? unixToTime(current.sys.sunrise) : "--"}</div>
                  <div className="text-xs text-slate-400 mt-3">Sunset</div>
                  <div className="mt-1 font-medium text-slate-700">{current ? unixToTime(current.sys.sunset) : "--"}</div>
                </div>
              </div>
            </div>
          </section>

          {/* Right column - forecast + vibe */}
          <aside className="col-span-1">
            <div className="bg-white rounded-2xl p-4 shadow-md">
              <h3 className="text-sm text-slate-500">5-day forecast</h3>
              <div className="mt-4 space-y-3">
                {daily.length === 0 && <div className="text-sm text-slate-400">No forecast available</div>}
                {daily.slice(0, 5).map((d) => (
                  <div key={d.date} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {d.weather?.icon && <img src={`${ICON_URL}${d.weather.icon}@2x.png`} alt={d.weather.description} className="w-8 h-8" />}
                      <div>
                        <div className="text-sm font-medium">{new Date(d.date).toLocaleDateString()}</div>
                        <div className="text-xs text-slate-400 capitalize">{d.weather.description}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold">{Math.round(d.min)}° / {Math.round(d.max)}°</div>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <button onClick={() => fetchWeatherByCity(city.split(",")[0])} className="w-full px-3 py-2 rounded-lg bg-sky-500 text-white">Refresh</button>
              </div>
            </div>

            <div className="mt-4 bg-white rounded-2xl p-4 shadow-md">
              <h3 className="text-sm text-slate-500">✨ Weather Vibe</h3>
              <div className="mt-3 text-sm text-slate-600">
                {current ? (
                  <div className="flex items-center gap-3">
                    <div className="text-2xl">{getVibe(current.weather[0].main).split(" ")[0]}</div>
                    <div>{getVibe(current.weather[0].main)}</div>
                  </div>
                ) : (
                  <div>Search a city or use your location to get a vibe suggestion.</div>
                )}
              </div>
            </div>
          </aside>
        </main>

        <footer className="mt-8 text-center text-sm text-slate-500">Built with @Annakello</footer>
      </div>
    </div>
  );
}

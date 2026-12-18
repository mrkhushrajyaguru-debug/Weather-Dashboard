/** Sample responses in the exact shape returned by OpenWeatherMap. */

export const sampleCurrent = {
  coord: { lon: -0.1257, lat: 51.5085 },
  weather: [{ id: 500, main: 'Rain', description: 'light rain', icon: '10d' }],
  base: 'stations',
  main: { temp: 8.4, feels_like: 5.9, temp_min: 7.2, temp_max: 9.5, pressure: 1012, humidity: 81 },
  visibility: 10000,
  wind: { speed: 4.6, deg: 230 },
  clouds: { all: 75 },
  dt: 1797508800,
  sys: { country: 'GB', sunrise: 1797494400, sunset: 1797522600 },
  timezone: 0,
  id: 2643743,
  name: 'London',
  cod: 200,
};

const start = 1797508800; // 2026-12-17 12:00 UTC
export const sampleForecast = {
  cod: '200',
  cnt: 40,
  list: Array.from({ length: 40 }, (_, i) => ({
    dt: start + i * 10800,
    main: { temp: 6 + Math.sin(i / 2), temp_min: 5 + Math.sin(i / 2), temp_max: 7 + Math.sin(i / 2), humidity: 70 + (i % 10) },
    weather: [{ id: i % 3 ? 803 : 500, main: 'Clouds', description: i % 3 ? 'broken clouds' : 'light rain', icon: i % 3 ? '04d' : '10d' }],
    wind: { speed: 3 + (i % 4) },
    pop: (i % 5) / 5,
  })),
  city: { name: 'London', country: 'GB', timezone: 0 },
};

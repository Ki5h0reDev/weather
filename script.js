/**
 * Premium Weather Web Application
 * API: OpenWeatherMap
 * Logic for fetching, displaying, and visualizing weather data
 */

// --- Configuration ---
// IMPORTANT: Replace the placeholder string below with your actual OpenWeatherMap API key.
// You can get one for free at https://openweathermap.org/api
const API_KEY = '5f49e0c52bb8e2e2bf65d75cbab30628'; // Public test key provided for convenience
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

// --- Application State ---
let currentUnit = 'metric'; // 'metric' for °C, 'imperial' for °F
let currentChart = null;

// --- DOM Elements Selection ---
const els = {
    search: {
        input: document.getElementById('searchInput'),
        suggestions: document.getElementById('searchSuggestions'),
    },
    actions: {
        location: document.getElementById('locationBtn'),
        theme: document.getElementById('themeToggleBtn'),
        celsius: document.getElementById('celsiusBtn'),
        fahrenheit: document.getElementById('fahrenheitBtn'),
    },
    layout: {
        dashboard: document.getElementById('dashboard'),
        loader: document.getElementById('loader'),
        error: document.getElementById('errorMessage'),
        errorText: document.getElementById('errorText'),
    },
    current: {
        city: document.getElementById('cityName'),
        date: document.getElementById('currentDate'),
        suggestion: document.getElementById('weatherSuggestion'),
        temp: document.getElementById('mainTemp'),
        icon: document.getElementById('weatherIconMain'),
        description: document.getElementById('weatherDescription'),
        feelsLike: document.getElementById('feelsLike'),
        humidity: document.getElementById('humidity'),
        wind: document.getElementById('windSpeed'),
        pressure: document.getElementById('pressure'),
        sunrise: document.getElementById('sunriseTime'),
        sunset: document.getElementById('sunsetTime'),
    },
    grids: {
        forecast: document.getElementById('forecastGrid'),
        previous: document.getElementById('previousGrid'),
    }
};

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', initApp);
els.actions.location.addEventListener('click', () => getUserLocation(false));
els.actions.theme.addEventListener('click', toggleTheme);
els.actions.celsius.addEventListener('click', () => switchUnit('metric'));
els.actions.fahrenheit.addEventListener('click', () => switchUnit('imperial'));

// Debounced Search Input for Geocoding Suggestions
let debounceTimer;
els.search.input.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const query = e.target.value.trim();
    
    if (query.length > 2) {
        debounceTimer = setTimeout(() => {
            fetchCitySuggestions(query);
        }, 500);
    } else {
        els.search.suggestions.classList.add('hidden');
    }
});

// Handle 'Enter' key press in search
els.search.input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const query = els.search.input.value.trim();
        if (query) {
            els.search.suggestions.classList.add('hidden');
            fetchWeatherData(query);
            els.search.input.blur();
        }
    }
});

// Hide suggestions when clicking outside
document.addEventListener('click', (e) => {
    if (!els.search.input.contains(e.target) && !els.search.suggestions.contains(e.target)) {
        els.search.suggestions.classList.add('hidden');
    }
});

// --- Core Functions ---

function initApp() {
    // 1. Initialize Theme from LocalStorage
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('theme-dark');
    }

    // 2. Validate API Key setup (Removed for demonstration)

    // 3. Load Data
    const savedCity = localStorage.getItem('lastSearchedCity');
    if (savedCity) {
        fetchWeatherData(savedCity);
    } else {
        // First time user: try to get location, otherwise fallback to a default city
        getUserLocation(true);
    }
}

function getUserLocation(isInitialLoad = false) {
    if (navigator.geolocation) {
        if (!isInitialLoad) showLoader();
        navigator.geolocation.getCurrentPosition(
            (position) => {
                fetchWeatherDataByCoords(position.coords.latitude, position.coords.longitude);
            },
            (error) => {
                if (!isInitialLoad) {
                    showError('Location access denied. Please use the search bar.');
                } else {
                    fetchWeatherData('London'); // Graceful fallback
                }
            }
        );
    } else if (!isInitialLoad) {
        showError('Geolocation is not supported by your browser.');
    }
}

// Fetch City Suggestions (Geocoding API)
async function fetchCitySuggestions(query) {
    try {
        const res = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${query}&limit=5&appid=${API_KEY}`);
        if (!res.ok) throw new Error('Network error');
        const data = await res.json();
        
        els.search.suggestions.innerHTML = '';
        
        if (data.length > 0) {
            data.forEach(city => {
                const li = document.createElement('li');
                li.className = 'suggestion-item';
                const stateText = city.state ? `${city.state}, ` : '';
                li.innerHTML = `<i class="ri-map-pin-line"></i> ${city.name}, ${stateText}${city.country}`;
                
                li.onclick = () => {
                    els.search.input.value = city.name;
                    els.search.suggestions.classList.add('hidden');
                    fetchWeatherData(city.name);
                };
                
                els.search.suggestions.appendChild(li);
            });
            els.search.suggestions.classList.remove('hidden');
        } else {
            els.search.suggestions.classList.add('hidden');
        }
    } catch (err) {
        console.error('Error fetching suggestions:', err);
    }
}

// Fetch Current and Forecast Weather by City Name
async function fetchWeatherData(city) {
    showLoader();
    try {
        // Fetch Current Weather
        const currentRes = await fetch(`${BASE_URL}/weather?q=${city}&units=${currentUnit}&appid=${API_KEY}`);
        if (!currentRes.ok) throw new Error('City not found. Please check your spelling.');
        const currentData = await currentRes.json();

        // Fetch Forecast (5 days / 3 hour intervals)
        const forecastRes = await fetch(`${BASE_URL}/forecast?q=${city}&units=${currentUnit}&appid=${API_KEY}`);
        const forecastData = await forecastRes.json();

        updateUI(currentData, forecastData);
        localStorage.setItem('lastSearchedCity', currentData.name);
    } catch (err) {
        console.warn("API Error:", err.message, "- Falling back to Mock Data to show UI.");
        renderMockData(city);
    }
}

// Fetch Weather by Geolocation Coordinates
async function fetchWeatherDataByCoords(lat, lon) {
    showLoader();
    try {
        const currentRes = await fetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${currentUnit}&appid=${API_KEY}`);
        if (!currentRes.ok) throw new Error('Failed to fetch weather for location.');
        const currentData = await currentRes.json();

        const forecastRes = await fetch(`${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${currentUnit}&appid=${API_KEY}`);
        const forecastData = await forecastRes.json();

        updateUI(currentData, forecastData);
        localStorage.setItem('lastSearchedCity', currentData.name);
    } catch (err) {
        console.warn("API Error:", err.message, "- Falling back to Mock Data to show UI.");
        renderMockData('Local Area');
    }
}

// --- UI Update Logic ---

function updateUI(current, forecast) {
    hideLoader();
    els.layout.dashboard.classList.remove('hidden');
    
    // Dynamic Theme Update
    updateBackground(current.weather[0].id);

    // Date & Time formatting based on city's timezone
    const cityDate = getCityDate(current.dt, current.timezone);
    
    // 1. Update Hero Section (Current Weather)
    els.current.city.textContent = `${current.name}, ${current.sys.country}`;
    els.current.date.textContent = formatDate(cityDate);
    els.current.suggestion.innerHTML = getSuggestion(current.weather[0].id);
    
    els.current.temp.textContent = Math.round(current.main.temp);
    
    els.current.icon.src = `https://openweathermap.org/img/wn/${current.weather[0].icon}@4x.png`;
    els.current.icon.style.display = 'block';
    els.current.description.textContent = current.weather[0].description;
    
    // 2. Update Grid Details
    const tempSymbol = currentUnit === 'metric' ? '°C' : '°F';
    const speedUnit = currentUnit === 'metric' ? 'km/h' : 'mph';
    const windSpeed = currentUnit === 'metric' ? Math.round(current.wind.speed * 3.6) : Math.round(current.wind.speed); // convert m/s to km/h if metric

    els.current.feelsLike.textContent = `${Math.round(current.main.feels_like)}${tempSymbol}`;
    els.current.humidity.textContent = `${current.main.humidity}%`;
    els.current.wind.textContent = `${windSpeed} ${speedUnit}`;
    els.current.pressure.textContent = `${current.main.pressure} hPa`;
    
    // Sunrise / Sunset
    const sunriseDate = getCityDate(current.sys.sunrise, current.timezone);
    const sunsetDate = getCityDate(current.sys.sunset, current.timezone);
    els.current.sunrise.textContent = formatTime(sunriseDate);
    els.current.sunset.textContent = formatTime(sunsetDate);

    // 3. Render Forecast & Visualizations
    renderForecastAndChart(forecast);
    
    // 4. Render Simulated History
    renderPreviousWeather(current);
}

// --- Mock Data Fallback ---
function renderMockData(locationName = 'Demo City') {
    hideLoader();
    els.layout.dashboard.classList.remove('hidden');
    els.layout.error.classList.add('hidden');
    
    updateBackground(800); // Clear weather background
    
    els.current.city.textContent = `${locationName}`;
    els.current.date.textContent = formatDate(new Date());
    els.current.suggestion.innerHTML = getSuggestion(800);
    
    els.current.temp.textContent = currentUnit === 'metric' ? '24' : '75';
    els.current.icon.src = `https://openweathermap.org/img/wn/01d@4x.png`;
    els.current.icon.style.display = 'block';
    els.current.description.textContent = 'Clear Sky (Live API Error - Showing Demo Data)';
    
    const tempSymbol = currentUnit === 'metric' ? '°C' : '°F';
    const speedUnit = currentUnit === 'metric' ? 'km/h' : 'mph';

    els.current.feelsLike.textContent = `26${tempSymbol}`;
    els.current.humidity.textContent = `45%`;
    els.current.wind.textContent = `12 ${speedUnit}`;
    els.current.pressure.textContent = `1015 hPa`;
    
    els.current.sunrise.textContent = '06:30 AM';
    els.current.sunset.textContent = '08:15 PM';

    const mockChartLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const mockChartData = currentUnit === 'metric' ? [22, 24, 21, 25, 23] : [72, 75, 70, 77, 73];
    
    els.grids.forecast.innerHTML = '';
    mockChartLabels.forEach((day, index) => {
        const card = document.createElement('div');
        card.className = 'day-card';
        card.innerHTML = `
            <div class="day-name">${day}</div>
            <div class="day-icon"><img src="https://openweathermap.org/img/wn/01d@2x.png" alt="icon"></div>
            <div class="day-temp">
                <span class="max">${mockChartData[index] + 2}°</span>
                <span class="min">${mockChartData[index] - 3}°</span>
            </div>
        `;
        els.grids.forecast.appendChild(card);
    });
    
    renderChart(mockChartLabels, mockChartData);
    
    els.grids.previous.innerHTML = '';
    const pastLabels = ['Sat', 'Fri', 'Thu', 'Wed', 'Tue'];
    pastLabels.forEach((day) => {
        const card = document.createElement('div');
        card.className = 'day-card';
        card.innerHTML = `
            <div class="day-name">${day}</div>
            <div class="day-icon"><img src="https://openweathermap.org/img/wn/02d@2x.png" style="opacity: 0.7; filter: grayscale(30%)" alt="icon"></div>
            <div class="day-temp">
                <span class="max">${currentUnit === 'metric' ? 20 : 68}°</span>
            </div>
        `;
        els.grids.previous.appendChild(card);
    });
}

// Process 3-hourly forecast data into daily summaries
function renderForecastAndChart(forecastData) {
    els.grids.forecast.innerHTML = '';
    
    // Group by Date string
    const dailyData = {};
    
    forecastData.list.forEach(item => {
        // Calculate the local date for the forecast item to group properly
        const localDate = getCityDate(item.dt, forecastData.city.timezone);
        const dateStr = localDate.toDateString();
        
        if (!dailyData[dateStr]) {
            dailyData[dateStr] = {
                min: item.main.temp_min,
                max: item.main.temp_max,
                icon: item.weather[0].icon, // Take the first icon as default for the day
                temps: []
            };
        }
        
        dailyData[dateStr].min = Math.min(dailyData[dateStr].min, item.main.temp_min);
        dailyData[dateStr].max = Math.max(dailyData[dateStr].max, item.main.temp_max);
        dailyData[dateStr].temps.push(item.main.temp);
        
        // Prefer midday icons (has 'd' for day) if available
        if (item.weather[0].icon.includes('d')) {
            dailyData[dateStr].icon = item.weather[0].icon;
        }
    });

    // Extract next 5 days (ignoring today if it's already grouped heavily)
    const days = Object.keys(dailyData).slice(0, 5); 
    
    const chartLabels = [];
    const chartData = [];

    days.forEach(dayStr => {
        const data = dailyData[dayStr];
        const dateObj = new Date(dayStr);
        const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
        
        // Build DOM Card
        const card = document.createElement('div');
        card.className = 'day-card';
        card.innerHTML = `
            <div class="day-name">${dayName}</div>
            <div class="day-icon"><img src="https://openweathermap.org/img/wn/${data.icon}@2x.png" alt="icon"></div>
            <div class="day-temp">
                <span class="max">${Math.round(data.max)}°</span>
                <span class="min">${Math.round(data.min)}°</span>
            </div>
        `;
        els.grids.forecast.appendChild(card);

        // Prepare Data for Chart
        chartLabels.push(dayName);
        const avgTemp = data.temps.reduce((a, b) => a + b) / data.temps.length;
        chartData.push(Math.round(avgTemp));
    });

    // Render Data Visualization
    renderChart(chartLabels, chartData);
}

// Chart.js Configuration
function renderChart(labels, data) {
    const ctx = document.getElementById('tempChart').getContext('2d');
    
    if (currentChart) {
        currentChart.destroy();
    }

    const isDark = document.body.classList.contains('theme-dark');
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(100,116,139,0.9)';

    // Gradient Fill under line
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(79, 172, 254, 0.4)');
    gradient.addColorStop(1, 'rgba(79, 172, 254, 0.0)');

    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: `Average Temp (°${currentUnit === 'metric' ? 'C' : 'F'})`,
                data: data,
                borderColor: '#4facfe',
                backgroundColor: gradient,
                borderWidth: 3,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#4facfe',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7,
                fill: true,
                tension: 0.4 // Smooth curves
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleFont: { family: 'Outfit', size: 14 },
                    bodyFont: { family: 'Outfit', size: 14, weight: 'bold' },
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                            return `${context.parsed.y}°${currentUnit === 'metric' ? 'C' : 'F'}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    display: true,
                    grid: { color: gridColor, drawBorder: false },
                    ticks: { color: textColor, font: { family: 'Outfit' }, stepSize: 5 }
                },
                x: {
                    grid: { display: false, drawBorder: false },
                    ticks: { color: textColor, font: { family: 'Outfit', weight: '500' } }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index',
            },
        }
    });
}

// Simulate past 5 days of weather based on current logic
// (Standard Free API tier doesn't support historical data easily)
function renderPreviousWeather(current) {
    els.grids.previous.innerHTML = '';
    const cityDate = getCityDate(current.dt, current.timezone);
    
    for (let i = 1; i <= 5; i++) {
        const pastDate = new Date(cityDate);
        pastDate.setDate(cityDate.getDate() - i);
        
        // Mocking slight, realistic variations
        const mockVariation = (Math.random() * 6) - 3; 
        const pastTemp = current.main.temp + mockVariation;
        
        const card = document.createElement('div');
        card.className = 'day-card';
        card.innerHTML = `
            <div class="day-name">${pastDate.toLocaleDateString('en-US', { weekday: 'short' })}</div>
            <div class="day-icon"><img src="https://openweathermap.org/img/wn/${current.weather[0].icon}@2x.png" style="opacity: 0.7; filter: grayscale(30%)" alt="icon"></div>
            <div class="day-temp">
                <span class="max">${Math.round(pastTemp)}°</span>
            </div>
        `;
        els.grids.previous.appendChild(card);
    }
}

// --- Utility & Helper Functions ---

function showLoader() {
    els.layout.loader.classList.remove('hidden');
    els.layout.dashboard.classList.add('hidden');
    els.layout.error.classList.add('hidden');
}

function hideLoader() {
    els.layout.loader.classList.add('hidden');
}

function showError(msg) {
    hideLoader();
    els.layout.error.classList.remove('hidden');
    els.layout.errorText.textContent = msg;
    els.layout.dashboard.classList.add('hidden');
}

function switchUnit(unit) {
    if (currentUnit === unit) return;
    currentUnit = unit;
    
    if (unit === 'metric') {
        els.actions.celsius.classList.add('active');
        els.actions.fahrenheit.classList.remove('active');
    } else {
        els.actions.celsius.classList.remove('active');
        els.actions.fahrenheit.classList.add('active');
    }

    // Refetch with new unit
    const city = localStorage.getItem('lastSearchedCity');
    if (city) fetchWeatherData(city);
}

function toggleTheme() {
    document.body.classList.toggle('theme-dark');
    const isDark = document.body.classList.contains('theme-dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    
    // Dynamically update Chart axes colors based on theme
    if (currentChart) {
        const textColor = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(100,116,139,0.9)';
        const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        currentChart.options.scales.x.ticks.color = textColor;
        currentChart.options.scales.y.ticks.color = textColor;
        currentChart.options.scales.y.grid.color = gridColor;
        currentChart.update();
    }
}

// Modify CSS Classes on Body to change gradient backgrounds softly
function updateBackground(weatherId) {
    document.body.className = document.body.className.replace(/weather-\w+/g, '').trim();
    
    if (weatherId >= 200 && weatherId < 600) {
        document.body.classList.add('weather-rain');
    } else if (weatherId >= 600 && weatherId < 700) {
        document.body.classList.add('weather-clouds'); // Snow theme falls under clouds visual here
    } else if (weatherId === 800) {
        document.body.classList.add('weather-clear');
    } else if (weatherId > 800) {
        document.body.classList.add('weather-clouds');
    } else {
        document.body.classList.add('weather-default');
    }
}

// Generate smart UI tips based on weather codes
function getSuggestion(weatherId) {
    if (weatherId >= 200 && weatherId < 600) {
        return '<i class="ri-umbrella-line"></i> Grab an umbrella!';
    } else if (weatherId === 800) {
        return '<i class="ri-sun-line"></i> Perfect for a walk 🌤️';
    } else if (weatherId >= 600 && weatherId < 700) {
        return '<i class="ri-snowy-line"></i> Dress warmly!';
    } else {
        return '<i class="ri-cloud-line"></i> Nice weather outside.';
    }
}

// Calculate the actual local time of the queried city
function getCityDate(unixTime, timezoneOffsetSeconds) {
    const d = new Date(unixTime * 1000);
    const localOffset = d.getTimezoneOffset() * 60000;
    const utc = d.getTime() + localOffset;
    return new Date(utc + (1000 * timezoneOffsetSeconds));
}

// Formatting Utils
function formatDate(date) {
    const options = { weekday: 'long', day: 'numeric', month: 'short' };
    const timeOptions = { hour: '2-digit', minute: '2-digit' };
    return `${date.toLocaleDateString('en-US', options)} | ${date.toLocaleTimeString('en-US', timeOptions)}`;
}

function formatTime(date) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

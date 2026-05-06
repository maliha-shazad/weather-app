// API Configuration
const API_KEY = '93df17e734e3b2542593ee82a8fc1388';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

// Global variables
let currentUnit = 'metric';
let currentCity = '';
let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
let searchHistory = JSON.parse(localStorage.getItem('searchHistory')) || [];

// Weather icon to emoji mapping
const iconToEmoji = {
    '01d': '☀️', '01n': '🌙',
    '02d': '⛅', '02n': '☁️',
    '03d': '☁️', '03n': '☁️',
    '04d': '☁️', '04n': '☁️',
    '09d': '🌧️', '09n': '🌧️',
    '10d': '🌦️', '10n': '🌧️',
    '11d': '⛈️', '11n': '⛈️',
    '13d': '❄️', '13n': '❄️',
    '50d': '🌫️', '50n': '🌫️'
};

// DOM Elements
const appContainer = document.getElementById('appContainer');
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locationBtn = document.getElementById('locationBtn');
const unitToggle = document.getElementById('unitToggle');
const errorMessage = document.getElementById('errorMessage');
const loadingSpinner = document.getElementById('loadingSpinner');
const mainContent = document.getElementById('mainContent');
const favoriteBtn = document.getElementById('favoriteBtn');
const favoritesContainer = document.getElementById('favoritesContainer');
const favoritesList = document.getElementById('favoritesList');
const searchHistoryDropdown = document.getElementById('searchHistoryDropdown');

// Weather Facts
const weatherFacts = [
    "🌍 Hottest place on Earth: Death Valley, California (56.7°C)",
    "💧 A single thunderstorm can hold 2,000 Olympic pools of water!",
    "🌀 Lightning strikes Earth 100 times every second!",
    "❄️ Fastest wind: 407 km/h in Australia!",
    "🌈 Rainbows are actually full circles!",
    "☁️ A cloud can weigh over 1 million tons!",
    "⚡ Lightning is 5 times hotter than the sun!",
    "🌊 90% of natural disasters are weather-related"
];

// Helper Functions
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    setTimeout(() => {
        errorMessage.style.display = 'none';
    }, 4000);
}

function showLoading() {
    loadingSpinner.style.display = 'block';
    mainContent.style.display = 'none';
    errorMessage.style.display = 'none';
}

function hideLoading() {
    loadingSpinner.style.display = 'none';
    mainContent.style.display = 'block';
    errorMessage.style.display = 'none';
}

function getBackgroundClass(condition) {
    if (!condition) return 'default-bg';
    const c = condition.toLowerCase();
    if (c.includes('clear') || c.includes('sunny')) return 'sunny-bg';
    if (c.includes('cloud')) return 'cloudy-bg';
    if (c.includes('rain') || c.includes('drizzle')) return 'rainy-bg';
    if (c.includes('snow')) return 'snowy-bg';
    if (c.includes('thunder')) return 'stormy-bg';
    if (c.includes('mist') || c.includes('fog')) return 'misty-bg';
    return 'default-bg';
}

function updateBackground(condition) {
    appContainer.className = `app-container ${getBackgroundClass(condition)}`;
}

function getWindDirection(deg) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return directions[Math.round(deg / 45) % 8];
}

function convertTemp(temp) {
    if (currentUnit === 'metric') return `${Math.round(temp)}°C`;
    return `${Math.round((temp * 9/5) + 32)}°F`;
}

function getWeatherEmoji(icon) {
    return iconToEmoji[icon] || '🌡️';
}

function updateUnitToggle() {
    unitToggle.textContent = currentUnit === 'metric' ? '🌡️ Switch to °F' : '🌡️ Switch to °C';
}

// Format time from timestamp - FIXED VERSION
function formatTime(timestamp, timezoneOffset) {
    // Create date from UTC timestamp
    const date = new Date(timestamp * 1000);
    // Adjust by timezone offset (convert seconds to milliseconds)
    const localTime = new Date(date.getTime() + (timezoneOffset * 1000));
    return localTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

// Get UV Index level and color
function getUVLevel(uvIndex) {
    if (uvIndex <= 2) return { level: 'Low', color: '#4caf50', class: 'uv-low' };
    if (uvIndex <= 5) return { level: 'Moderate', color: '#ffc107', class: 'uv-moderate' };
    if (uvIndex <= 7) return { level: 'High', color: '#ff9800', class: 'uv-high' };
    if (uvIndex <= 10) return { level: 'Very High', color: '#f44336', class: 'uv-very-high' };
    return { level: 'Extreme', color: '#9c27b0', class: 'uv-extreme' };
}

// Search History
function addToSearchHistory(city) {
    if (!city) return;
    city = city.toLowerCase();
    if (!searchHistory.includes(city)) {
        searchHistory = [city, ...searchHistory].slice(0, 5);
        localStorage.setItem('searchHistory', JSON.stringify(searchHistory));
    }
}

function showSearchHistory() {
    if (searchHistory.length === 0) {
        searchHistoryDropdown.style.display = 'none';
        return;
    }
    
    searchHistoryDropdown.innerHTML = `
        <div class="history-header">🔍 Recent Searches</div>
        ${searchHistory.map(city => `
            <div class="history-item" data-city="${city}">
                📍 ${city.charAt(0).toUpperCase() + city.slice(1)}
            </div>
        `).join('')}
    `;
    searchHistoryDropdown.style.display = 'block';
    
    document.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => {
            const city = item.dataset.city;
            cityInput.value = city;
            searchHistoryDropdown.style.display = 'none';
            fetchWeatherData(city);
        });
    });
}

// Favorites
function updateFavoritesUI() {
    if (favorites.length > 0) {
        favoritesContainer.style.display = 'block';
        favoritesList.innerHTML = favorites.map(city => `
            <div class="favorite-item">
                <button class="favorite-city-btn" data-city="${city}">📍 ${city}</button>
                <button class="remove-favorite-btn" data-city="${city}">✖</button>
            </div>
        `).join('');
        
        document.querySelectorAll('.favorite-city-btn').forEach(btn => {
            btn.addEventListener('click', () => fetchWeatherData(btn.dataset.city));
        });
        document.querySelectorAll('.remove-favorite-btn').forEach(btn => {
            btn.addEventListener('click', () => removeFromFavorites(btn.dataset.city));
        });
    } else {
        favoritesContainer.style.display = 'none';
    }
    
    if (currentCity && favorites.includes(currentCity)) {
        favoriteBtn.textContent = '⭐ Added to Favorites';
        favoriteBtn.classList.add('active');
        favoriteBtn.disabled = true;
    } else {
        favoriteBtn.textContent = '☆ Add to Favorites';
        favoriteBtn.classList.remove('active');
        favoriteBtn.disabled = false;
    }
}

function addToFavorites() {
    if (currentCity && !favorites.includes(currentCity)) {
        favorites.push(currentCity);
        localStorage.setItem('favorites', JSON.stringify(favorites));
        updateFavoritesUI();
        showError(`✅ ${currentCity} added to favorites!`);
    }
}

function removeFromFavorites(city) {
    favorites = favorites.filter(fav => fav !== city);
    localStorage.setItem('favorites', JSON.stringify(favorites));
    updateFavoritesUI();
    showError(`🗑️ ${city} removed from favorites`);
}

// Weather Tip
function showWeatherTip(condition, temp) {
    let tipElement = document.querySelector('.weather-tip');
    if (!tipElement) {
        tipElement = document.createElement('div');
        tipElement.className = 'weather-tip fade-in';
        const weatherCard = document.querySelector('.weather-card');
        if (weatherCard) weatherCard.insertAdjacentElement('afterend', tipElement);
    }
    
    let tip = '', icon = '';
    const c = condition.toLowerCase();
    
    if (c.includes('rain')) { icon = '☔'; tip = 'Don\'t forget your umbrella!'; }
    else if (c.includes('clear') || c.includes('sunny')) {
        if (temp > 30) { icon = '🕶️'; tip = 'Hot and sunny! Wear sunscreen.'; }
        else if (temp < 15) { icon = '🧥'; tip = 'Cool but sunny. Grab a jacket!'; }
        else { icon = '😎'; tip = 'Perfect weather for outdoor fun!'; }
    }
    else if (c.includes('cloud')) { icon = '☁️'; tip = 'Great day for a walk!'; }
    else if (c.includes('snow')) { icon = '⛄'; tip = 'Snow day! Drive carefully.'; }
    else if (c.includes('thunder')) { icon = '⚡'; tip = 'Stay safe indoors!'; }
    else { icon = '💡'; tip = 'Check forecast before heading out!'; }
    
    tipElement.innerHTML = `<div class="tip-icon">${icon}</div><div class="tip-text">${tip}</div>`;
}

function updateLastUpdated() {
    let timeElement = document.querySelector('.last-updated');
    if (!timeElement) {
        timeElement = document.createElement('div');
        timeElement.className = 'last-updated';
        const weatherCard = document.querySelector('.weather-card');
        if (weatherCard) weatherCard.insertAdjacentElement('beforeend', timeElement);
    }
    const now = new Date();
    timeElement.innerHTML = `🕐 Updated: ${now.toLocaleTimeString()}`;
}

function showTempRange(minT, maxT) {
    let rangeElement = document.querySelector('.temp-range');
    if (!rangeElement) {
        rangeElement = document.createElement('div');
        rangeElement.className = 'temp-range glass-card';
        const tempSection = document.querySelector('.temperature-section');
        if (tempSection) tempSection.insertAdjacentElement('afterend', rangeElement);
    }
    
    const min = Math.round(minT), max = Math.round(maxT), avg = Math.round((min+max)/2);
    if (max > 0) {
        rangeElement.innerHTML = `
            <div class="range-title">📈 Temperature Range</div>
            <div class="range-bar"><span class="range-label">Min</span><div class="bar-container"><div class="bar-fill min-bar" style="width: ${(min/max)*100}%">${min}°</div></div></div>
            <div class="range-bar"><span class="range-label">Avg</span><div class="bar-container"><div class="bar-fill avg-bar" style="width: ${(avg/max)*100}%">${avg}°</div></div></div>
            <div class="range-bar"><span class="range-label">Max</span><div class="bar-container"><div class="bar-fill max-bar" style="width: 100%">${max}°</div></div></div>
        `;
    }
}

function showWeatherFact() {
    let factElement = document.querySelector('.weather-fact');
    if (!factElement) {
        factElement = document.createElement('div');
        factElement.className = 'weather-fact glass-card fade-in';
        const forecastSection = document.querySelector('.forecast-section');
        if (forecastSection) forecastSection.insertAdjacentElement('afterend', factElement);
    }
    const randomFact = weatherFacts[Math.floor(Math.random() * weatherFacts.length)];
    factElement.innerHTML = `<div class="fact-icon">📖</div><div class="fact-text">${randomFact}</div><button class="fact-refresh" onclick="showWeatherFact()">🔄 New Fact</button>`;
}

// Update Weather UI with Sunrise/Sunset/UV
function updateWeatherUI(data, uvData = null) {
    document.getElementById('cityName').textContent = `${data.name}, ${data.sys.country}`;
    document.getElementById('weatherDesc').textContent = data.weather[0].description;
    document.getElementById('weatherIcon').textContent = getWeatherEmoji(data.weather[0].icon);
    document.getElementById('mainTemp').textContent = convertTemp(data.main.temp);
    document.getElementById('feelsLike').textContent = `Feels like ${convertTemp(data.main.feels_like)}`;
    document.getElementById('humidity').textContent = `${data.main.humidity}%`;
    document.getElementById('windSpeed').textContent = `${Math.round(data.wind.speed)} ${currentUnit === 'metric' ? 'km/h' : 'mph'}`;
    document.getElementById('windDir').textContent = getWindDirection(data.wind.deg);
    document.getElementById('pressure').textContent = `${data.main.pressure} hPa`;
    
    // Sunrise & Sunset - FIXED: use timezone offset
    const timezoneOffset = data.timezone; // This is seconds offset from UTC
    document.getElementById('sunrise').textContent = formatTime(data.sys.sunrise, timezoneOffset);
    document.getElementById('sunset').textContent = formatTime(data.sys.sunset, timezoneOffset);
    
    // Visibility (convert to km)
    const visibilityKm = (data.visibility / 1000).toFixed(1);
    document.getElementById('visibility').textContent = `${visibilityKm} km`;
    
    // UV Index
    if (uvData && uvData.value) {
        const uvValue = uvData.value;
        const uvInfo = getUVLevel(uvValue);
        document.getElementById('uvIndex').innerHTML = `${uvValue} <span style="font-size:0.8rem">(${uvInfo.level})</span>`;
        document.getElementById('uvIndex').style.color = uvInfo.color;
    } else {
        document.getElementById('uvIndex').textContent = 'N/A';
    }
    
    showWeatherTip(data.weather[0].main, data.main.temp);
    updateLastUpdated();
    showTempRange(data.main.temp_min, data.main.temp_max);
    showWeatherFact();
    updateFavoritesUI();
}

// Update Hourly Forecast
function updateHourlyUI(forecastData) {
    const hourlyGrid = document.getElementById('hourlyGrid');
    if (!hourlyGrid) return;
    
    // Get next 24 hours (8 items of 3-hour intervals)
    const hourlyList = forecastData.list.slice(0, 8);
    
    hourlyGrid.innerHTML = hourlyList.map(item => {
        const date = new Date(item.dt * 1000);
        const hour = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        const temp = convertTemp(item.main.temp);
        const emoji = getWeatherEmoji(item.weather[0].icon);
        const rain = item.pop ? `${Math.round(item.pop * 100)}%` : '0%';
        
        return `
            <div class="hourly-card">
                <div class="hourly-time">${hour}</div>
                <div class="hourly-icon">${emoji}</div>
                <div class="hourly-temp">${temp}</div>
                <div class="hourly-rain">💧 ${rain}</div>
            </div>
        `;
    }).join('');
}

// Update Forecast UI
function updateForecastUI(data) {
    const forecastGrid = document.getElementById('forecastGrid');
    if (!forecastGrid) return;
    
    const daily = {};
    data.list.forEach(item => {
        const date = new Date(item.dt * 1000);
        const day = date.toLocaleDateString('en-US', { weekday: 'short' });
        const key = date.toDateString();
        if (!daily[key] || date.getHours() === 12) {
            daily[key] = { day, temp: item.main.temp, icon: item.weather[0].icon, desc: item.weather[0].description, humidity: item.main.humidity, wind: item.wind.speed };
        }
    });
    
    forecastGrid.innerHTML = Object.values(daily).slice(0, 5).map(d => `
        <div class="forecast-card">
            <div class="forecast-day">${d.day}</div>
            <div class="forecast-icon-emoji">${getWeatherEmoji(d.icon)}</div>
            <div class="forecast-temp">${convertTemp(d.temp)}</div>
            <div class="forecast-desc">${d.desc}</div>
            <div class="forecast-details"><span>💧 ${d.humidity}%</span><span>🌬️ ${Math.round(d.wind)} ${currentUnit === 'metric' ? 'km/h' : 'mph'}</span></div>
        </div>
    `).join('');
}

// Update Air Quality UI
function updateAirQualityUI(data) {
    const card = document.getElementById('airQualityCard');
    if (!card) return;
    
    const aqi = data.list[0].main.aqi;
    const levels = ['Good', 'Fair', 'Moderate', 'Poor', 'Very Poor'];
    const colors = ['#4caf50', '#8bc34a', '#ffc107', '#ff9800', '#f44336'];
    const descs = ['Air quality is satisfactory', 'Air quality is acceptable', 'Sensitive groups may experience effects', 'Health effects possible for everyone', 'Health warning: emergency conditions'];
    
    document.getElementById('aqiLevel').textContent = levels[aqi-1];
    document.getElementById('aqiLevel').style.color = colors[aqi-1];
    document.getElementById('aqiNumber').textContent = `AQI: ${aqi}`;
    document.getElementById('aqiDesc').textContent = descs[aqi-1];
    
    const components = data.list[0].components;
    const names = { pm2_5: 'PM2.5', pm10: 'PM10', o3: 'Ozone', no2: 'NO₂', so2: 'SO₂', co: 'CO' };
    document.getElementById('pollutantsGrid').innerHTML = Object.entries(components).slice(0,5).map(([k,v]) => `
        <div class="pollutant-card"><div class="pollutant-name">${names[k]||k}</div><div class="pollutant-value">${v.toFixed(1)} µg/m³</div></div>
    `).join('');
    
    card.style.display = 'block';
}

// Fetch UV Index
async function fetchUVIndex(lat, lon) {
    try {
        const url = `https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('UV data not available');
        const data = await response.json();
        return { value: data.value };
    } catch (error) {
        console.log('UV Index not available:', error);
        return null;
    }
}

// Main Fetch Function
async function fetchWeatherData(query, isCoord = false) {
    showLoading();
    
    try {
        let url;
        if (isCoord) {
            url = `${BASE_URL}/weather?lat=${query.lat}&lon=${query.lon}&appid=${API_KEY}&units=${currentUnit}`;
        } else {
            url = `${BASE_URL}/weather?q=${encodeURIComponent(query)}&appid=${API_KEY}&units=${currentUnit}`;
        }
        
        const response = await fetch(url);
        if (!response.ok) throw new Error('City not found');
        const data = await response.json();
        
        if (!isCoord && query) {
            addToSearchHistory(query);
            currentCity = data.name;
        } else if (isCoord) {
            currentCity = data.name;
        }
        
        // Fetch UV Index
        const uvData = await fetchUVIndex(data.coord.lat, data.coord.lon);
        
        updateWeatherUI(data, uvData);
        updateBackground(data.weather[0].main);
        
        // Forecast
        const forecastUrl = isCoord ? `${BASE_URL}/forecast?lat=${query.lat}&lon=${query.lon}&appid=${API_KEY}&units=${currentUnit}` : `${BASE_URL}/forecast?q=${encodeURIComponent(query)}&appid=${API_KEY}&units=${currentUnit}`;
        const forecastRes = await fetch(forecastUrl);
        const forecastData = await forecastRes.json();
        updateHourlyUI(forecastData);
        updateForecastUI(forecastData);
        
        // Air Quality (optional - if fails, just skip)
        try {
            const airUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${data.coord.lat}&lon=${data.coord.lon}&appid=${API_KEY}`;
            const airRes = await fetch(airUrl);
            const airData = await airRes.json();
            updateAirQualityUI(airData);
        } catch (airError) {
            console.log('Air quality not available');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error:', error);
        hideLoading();
        showError('City not found. Try "London,UK" or "Paris,FR"');
        mainContent.style.display = 'none';
    }
}

// Geolocation
function getMyLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation not supported');
        return;
    }
    showLoading();
    navigator.geolocation.getCurrentPosition(
        (pos) => fetchWeatherData({ lat: pos.coords.latitude, lon: pos.coords.longitude }, true),
        () => { hideLoading(); showError('Unable to get location'); }
    );
}

// Make functions global
window.showWeatherFact = showWeatherFact;

// Event Listeners
searchBtn.onclick = () => {
    const city = cityInput.value.trim();
    if (city) { fetchWeatherData(city); cityInput.value = ''; searchHistoryDropdown.style.display = 'none'; }
};
cityInput.onkeypress = (e) => {
    if (e.key === 'Enter') {
        const city = cityInput.value.trim();
        if (city) { fetchWeatherData(city); cityInput.value = ''; searchHistoryDropdown.style.display = 'none'; }
    }
};
cityInput.onfocus = showSearchHistory;
document.onclick = (e) => {
    if (!cityInput.contains(e.target) && !searchHistoryDropdown.contains(e.target)) {
        searchHistoryDropdown.style.display = 'none';
    }
};
locationBtn.onclick = getMyLocation;
unitToggle.onclick = () => {
    currentUnit = currentUnit === 'metric' ? 'imperial' : 'metric';
    updateUnitToggle();
    if (currentCity) fetchWeatherData(currentCity);
};
favoriteBtn.onclick = addToFavorites;

// Initialize
updateUnitToggle();
updateFavoritesUI();
fetchWeatherData('London,UK');
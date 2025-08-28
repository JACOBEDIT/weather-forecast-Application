document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const cityInput = document.getElementById('city-input');
    const searchBtn = document.getElementById('search-btn');
    const currentLocationBtn = document.getElementById('current-location-btn');
    const recentCitiesDropdown = document.getElementById('recent-cities-dropdown');
    const currentWeatherContainer = document.getElementById('current-weather-container');
    const forecastContainer = document.getElementById('forecast-container');
    const errorModal = document.getElementById('error-modal');
    const errorMessage = document.getElementById('error-message');
    const closeBtn = document.querySelector('.close-btn');

    // --- API and State Variables ---
    const API_KEY = 'a4c123c7dca8c7181544ee3f47750110'; // <-- IMPORTANT: Replace with your OpenWeatherMap API key
    let currentUnit = 'metric'; // 'metric' for Celsius, 'imperial' for Fahrenheit
    let recentCities = JSON.parse(localStorage.getItem('recentCities')) || [];

    // --- Functions ---

    // Function to show custom error messages
    const showError = (message) => {
        errorMessage.textContent = message;
        errorModal.style.display = 'flex';
    };

    // Function to get weather data
    const getWeatherData = async (url) => {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'City not found.');
            }
            return await response.json();
        } catch (error) {
            showError(error.message);
            return null;
        }
    };
    
    // Function to update the UI with fetched data
    const updateUI = (weatherData, forecastData) => {
        updateCurrentWeather(weatherData);
        updateForecast(forecastData);
        setDynamicBackground(weatherData.weather[0].main);
        checkExtremeTemp(weatherData.main.temp);
    };

    // Update current weather section
    const updateCurrentWeather = (data) => {
        const temp = Math.round(data.main.temp);
        const unitSymbol = currentUnit === 'metric' ? '°C' : '°F';
        
        currentWeatherContainer.innerHTML = `
            <div class="current-header">
                <h2>${data.name} (${new Date().toLocaleDateString()})</h2>
            </div>
            <div class="current-body">
                <img src="https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png" alt="${data.weather[0].description}">
                <div class="current-temp">${temp}<span class="temp-toggle">${unitSymbol}</span></div>
                <p class="current-desc">${data.weather[0].description}</p>
            </div>
            <div class="current-footer">
                <div class="details">
                    <div class="param"><i class="fa-solid fa-droplet"></i> Humidity</div>
                    <div class="value">${data.main.humidity}%</div>
                </div>
                <div class="details">
                    <div class="param"><i class="fa-solid fa-wind"></i> Wind Speed</div>
                    <div class="value">${data.wind.speed} ${currentUnit === 'metric' ? 'm/s' : 'mph'}</div>
                </div>
            </div>
        `;
        // Add event listener to the new temp toggle element
        document.querySelector('.temp-toggle').addEventListener('click', toggleTemperatureUnit);
    };

    // Update 5-day forecast section
    const updateForecast = (data) => {
        forecastContainer.innerHTML = '';
        // Filter the forecast list to get one entry per day (e.g., at noon)
        const dailyForecasts = data.list.filter(item => item.dt_txt.includes("12:00:00"));
        
        dailyForecasts.forEach(forecast => {
            const date = new Date(forecast.dt * 1000);
            const card = document.createElement('div');
            card.classList.add('forecast-card');
            card.innerHTML = `
                <div class="date">${date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                <img src="https://openweathermap.org/img/wn/${forecast.weather[0].icon}.png" alt="weather icon">
                <div class="temp">${Math.round(forecast.main.temp)}${currentUnit === 'metric' ? '°C' : '°F'}</div>
                <div class="info"><i class="fa-solid fa-wind"></i> ${forecast.wind.speed} ${currentUnit === 'metric' ? 'm/s' : 'mph'}</div>
                <div class="info"><i class="fa-solid fa-droplet"></i> ${forecast.main.humidity}%</div>
            `;
            forecastContainer.appendChild(card);
        });
    };
    
    // Fetch weather by city name
    const fetchWeatherByCity = async (city) => {
        const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=${currentUnit}`;
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${API_KEY}&units=${currentUnit}`;

        const weatherData = await getWeatherData(weatherUrl);
        if (weatherData) {
            const forecastData = await getWeatherData(forecastUrl);
            if (forecastData) {
                updateUI(weatherData, forecastData);
                addCityToRecent(city);
            }
        }
    };
    
    // Fetch weather by coordinates
    const fetchWeatherByCoords = async (lat, lon) => {
        const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${currentUnit}`;
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${currentUnit}`;
        
        const weatherData = await getWeatherData(weatherUrl);
        if (weatherData) {
            const forecastData = await getWeatherData(forecastUrl);
            if (forecastData) {
                updateUI(weatherData, forecastData);
                addCityToRecent(weatherData.name);
            }
        }
    };
    
    // Get user's current location
    const getUserLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                position => fetchWeatherByCoords(position.coords.latitude, position.coords.longitude),
                () => showError('Unable to retrieve your location. Please allow location access or search for a city.')
            );
        } else {
            showError('Geolocation is not supported by this browser.');
        }
    };

    // Temperature unit toggle
    const toggleTemperatureUnit = () => {
        currentUnit = currentUnit === 'metric' ? 'imperial' : 'metric';
        // Re-fetch data for the last searched city with the new unit
        const lastCity = document.querySelector('.current-header h2')?.textContent.split(' (')[0];
        if(lastCity) fetchWeatherByCity(lastCity);
    };

    // Manage recent cities
    const addCityToRecent = (city) => {
        const cityName = city.trim().toLowerCase();
        if (!recentCities.includes(cityName)) {
            recentCities.unshift(cityName); // Add to the beginning
            recentCities = recentCities.slice(0, 5); // Keep only the last 5
            localStorage.setItem('recentCities', JSON.stringify(recentCities));
            updateRecentCitiesDropdown();
        }
    };

    const updateRecentCitiesDropdown = () => {
        if (recentCities.length > 0) {
            recentCitiesDropdown.style.display = 'block';
            recentCitiesDropdown.innerHTML = '<option value="" disabled selected>Recent Searches</option>';
            recentCities.forEach(city => {
                const option = document.createElement('option');
                option.value = city;
                // Capitalize first letter of each word
                option.textContent = city.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                recentCitiesDropdown.appendChild(option);
            });
        }
    };
    
    // Set dynamic background based on weather
    const setDynamicBackground = (weatherMain) => {
        document.body.className = ''; // Reset classes
        const condition = weatherMain.toLowerCase();
        if (condition.includes('rain') || condition.includes('drizzle')) {
            document.body.classList.add('rainy-bg');
        } 
        // Add more conditions like 'clear', 'clouds', 'snow', etc.
    };
    
    // Custom weather alerts for extreme temperatures
    const checkExtremeTemp = (temp) => {
        const tempInCelsius = (currentUnit === 'imperial') ? (temp - 32) * 5/9 : temp;
        if (tempInCelsius > 40) {
            // Using a timeout to ensure it appears after the main UI update
            setTimeout(() => showError('Extreme Heat Alert! Temperature is above 40°C. Stay hydrated and avoid direct sunlight.'), 500);
        }
    };

    // --- Event Listeners ---
    searchBtn.addEventListener('click', () => {
        const city = cityInput.value.trim();
        if (city) {
            fetchWeatherByCity(city);
            cityInput.value = '';
        } else {
            showError('Please enter a city name.');
        }
    });

    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchBtn.click();
        }
    });

    currentLocationBtn.addEventListener('click', getUserLocation);

    recentCitiesDropdown.addEventListener('change', (e) => {
        fetchWeatherByCity(e.target.value);
    });

    closeBtn.addEventListener('click', () => {
        errorModal.style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        if (e.target === errorModal) {
            errorModal.style.display = 'none';
        }
    });
    
    // --- Initial Load ---
    updateRecentCitiesDropdown();
});
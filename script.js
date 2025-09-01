// Configuration
const CONFIG = {
    API_KEY: 'AAPK2744c6af7d1644909db94ae6f1e74313mCLYD9GMQ8L18zALxFQpXGr9lSTYYL_YtRt4cF-7-VoeaZxxD43ZAZV3Gg0stckS',
    GEOCODE_BASE_URL: 'https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer',
    ROUTING_BASE_URL: 'https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World',
    DEFAULT_MATCHING_RADIUS: 10, // km
    DEFAULT_TIMEOUT: 15, // seconds
    UPDATE_INTERVAL: 10000, // 10 seconds for driver location updates
    PRICING: {
        Standard: { baseRate: 2.5, perKm: 1.2, perMin: 0.3 },
        Comfort: { baseRate: 3.5, perKm: 1.8, perMin: 0.4 },
        XL: { baseRate: 4.5, perKm: 2.2, perMin: 0.5 }
    }
};

// Mock Driver Data with updated names and pricing
const MOCK_DRIVERS = [
    {
        id: 'driver_001',
        name: 'Christian Kizito',
        vehicleType: 'Standard',
        status: 'Available',
        location: { lat: 50.8503, lng: 4.3517 }, // Brussels center
        rating: 4.8,
        acceptanceRate: 0.92,
        idleTime: 5, // minutes
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.Standard
    },
    {
        id: 'driver_002',
        name: 'Ashraf Ayman',
        vehicleType: 'Comfort',
        status: 'Available',
        location: { lat: 50.8467, lng: 4.3525 }, // Near Brussels
        rating: 4.7,
        acceptanceRate: 0.89,
        idleTime: 12,
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.Comfort
    },
    {
        id: 'driver_003',
        name: 'Amirul',
        vehicleType: 'XL',
        status: 'Busy',
        location: { lat: 50.8476, lng: 4.3572 },
        rating: 4.9,
        acceptanceRate: 0.95,
        idleTime: 0,
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.XL
    },
    {
        id: 'driver_004',
        name: 'Bellerue 1',
        vehicleType: 'Standard',
        status: 'Available',
        location: { lat: 50.8441, lng: 4.3466 },
        rating: 4.6,
        acceptanceRate: 0.87,
        idleTime: 8,
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.Standard
    },
    {
        id: 'driver_005',
        name: 'Bellerue 2',
        vehicleType: 'Comfort',
        status: 'Offline',
        location: { lat: 50.8533, lng: 4.3659 },
        rating: 4.5,
        acceptanceRate: 0.84,
        idleTime: 0,
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.Comfort
    },
    {
        id: 'driver_006',
        name: 'Bellerue 3',
        vehicleType: 'Standard',
        status: 'Available',
        location: { lat: 50.8429, lng: 4.3490 },
        rating: 4.7,
        acceptanceRate: 0.90,
        idleTime: 15,
        lastUpdate: new Date(),
        pricing: CONFIG.PRICING.Standard
    }
];

// Global State
let drivers = [...MOCK_DRIVERS];
let passengerLocation = null;
let dropoffLocation = null;
let currentMatchingRequest = null;
let currentDriverProfile = null;
let driverNotificationTimeout = null;
let systemSettings = {
    matchingRadius: CONFIG.DEFAULT_MATCHING_RADIUS,
    driverTimeout: CONFIG.DEFAULT_TIMEOUT
};

// DOM Elements
const pickupAddressInput = document.getElementById('pickupAddress');
const dropoffAddressInput = document.getElementById('dropoffAddress');
const pickupSuggestions = document.getElementById('pickupSuggestions');
const dropoffSuggestions = document.getElementById('dropoffSuggestions');
const passengerNicknameInput = document.getElementById('passengerNickname');
const findDriverBtn = document.getElementById('findDriverBtn');
const driversList = document.getElementById('driversList');
const matchingResults = document.getElementById('matchingResults');
const systemLogs = document.getElementById('systemLogs');
const driverLogs = document.getElementById('driverLogs');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    setupEventListeners();
    renderDriversList();
    setupDriverLocationUpdates();
    populateDriverSelector();
    logMessage('System initialized successfully', 'info');
}

function setupEventListeners() {
    // View toggle
    document.getElementById('passengerViewBtn').addEventListener('click', () => switchView('passenger'));
    document.getElementById('driverViewBtn').addEventListener('click', () => switchView('driver'));

    // Address suggestions for pickup
    let pickupSuggestionTimeout;
    pickupAddressInput.addEventListener('input', function(e) {
        clearTimeout(pickupSuggestionTimeout);
        pickupSuggestionTimeout = setTimeout(() => {
            if (e.target.value.length > 2) {
                getAddressSuggestions(e.target.value, 'pickup');
            } else {
                hideSuggestions('pickup');
            }
        }, 300);
    });

    // Address suggestions for dropoff
    let dropoffSuggestionTimeout;
    dropoffAddressInput.addEventListener('input', function(e) {
        clearTimeout(dropoffSuggestionTimeout);
        dropoffSuggestionTimeout = setTimeout(() => {
            if (e.target.value.length > 2) {
                getAddressSuggestions(e.target.value, 'dropoff');
            } else {
                hideSuggestions('dropoff');
            }
        }, 300);
    });

    // Hide suggestions when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.address-input-container')) {
            hideSuggestions('pickup');
            hideSuggestions('dropoff');
        }
    });

    // Form validation
    [pickupAddressInput, dropoffAddressInput, passengerNicknameInput].forEach(input => {
        input.addEventListener('input', validatePassengerForm);
    });

    // Find driver button
    findDriverBtn.addEventListener('click', initiateDriverMatching);

    // Driver interface
    document.getElementById('driverSelect').addEventListener('change', function(e) {
        const driverId = e.target.value;
        if (driverId) {
            document.getElementById('goOnlineBtn').disabled = false;
        } else {
            document.getElementById('goOnlineBtn').disabled = true;
        }
    });

    document.getElementById('goOnlineBtn').addEventListener('click', goOnline);
    document.getElementById('goOfflineBtn').addEventListener('click', goOffline);
    document.getElementById('acceptRideBtn').addEventListener('click', acceptRide);
    document.getElementById('rejectRideBtn').addEventListener('click', rejectRide);

    // Other controls
    document.getElementById('refreshDriversBtn').addEventListener('click', refreshDriverLocations);
    document.getElementById('statusFilter').addEventListener('change', function(e) {
        renderDriversList(e.target.value);
    });

    // Settings
    const matchingRadiusSlider = document.getElementById('matchingRadius');
    const driverTimeoutSlider = document.getElementById('driverTimeout');

    matchingRadiusSlider.addEventListener('input', function(e) {
        systemSettings.matchingRadius = parseInt(e.target.value);
        document.getElementById('radiusValue').textContent = `${e.target.value} km`;
        logMessage(`Matching radius updated to ${e.target.value} km`, 'info');
    });

    driverTimeoutSlider.addEventListener('input', function(e) {
        systemSettings.driverTimeout = parseInt(e.target.value);
        document.getElementById('timeoutValue').textContent = `${e.target.value} seconds`;
        logMessage(`Driver timeout updated to ${e.target.value} seconds`, 'info');
    });

    // Clear logs
    document.getElementById('clearLogsBtn').addEventListener('click', function() {
        systemLogs.innerHTML = '';
    });

    document.getElementById('clearDriverLogsBtn').addEventListener('click', function() {
        driverLogs.innerHTML = '';
    });

    // Cancel matching
    document.getElementById('cancelMatchBtn')?.addEventListener('click', cancelMatching);
}

// View Management
function switchView(viewType) {
    const passengerView = document.getElementById('passengerView');
    const driverView = document.getElementById('driverView');
    const passengerBtn = document.getElementById('passengerViewBtn');
    const driverBtn = document.getElementById('driverViewBtn');

    if (viewType === 'passenger') {
        passengerView.classList.remove('hidden');
        driverView.classList.add('hidden');
        passengerBtn.classList.add('active');
        driverBtn.classList.remove('active');
    } else {
        passengerView.classList.add('hidden');
        driverView.classList.remove('hidden');
        passengerBtn.classList.remove('active');
        driverBtn.classList.add('active');
    }
}

// Address Suggestions Functions
async function getAddressSuggestions(query, type) {
    try {
        const suggestUrl = `${CONFIG.GEOCODE_BASE_URL}/suggest?text=${encodeURIComponent(query)}&f=json&token=${CONFIG.API_KEY}&maxSuggestions=5`;
        
        const response = await fetch(suggestUrl);
        const data = await response.json();

        if (data.suggestions && data.suggestions.length > 0) {
            showSuggestions(data.suggestions, type);
        } else {
            hideSuggestions(type);
        }
    } catch (error) {
        console.error('Error fetching suggestions:', error);
        logMessage(`Error fetching address suggestions: ${error.message}`, 'error');
    }
}

function showSuggestions(suggestions, type) {
    const suggestionsContainer = type === 'pickup' ? pickupSuggestions : dropoffSuggestions;
    suggestionsContainer.innerHTML = '';
    
    suggestions.forEach(suggestion => {
        const suggestionDiv = document.createElement('div');
        suggestionDiv.className = 'suggestion-item';
        suggestionDiv.innerHTML = `
            <div class="suggestion-address">${suggestion.text}</div>
        `;
        
        suggestionDiv.addEventListener('click', () => selectAddress(suggestion, type));
        suggestionsContainer.appendChild(suggestionDiv);
    });
    
    suggestionsContainer.classList.add('show');
}

function hideSuggestions(type) {
    const suggestionsContainer = type === 'pickup' ? pickupSuggestions : dropoffSuggestions;
    suggestionsContainer.classList.remove('show');
}

async function selectAddress(suggestion, type) {
    try {
        const inputElement = type === 'pickup' ? pickupAddressInput : dropoffAddressInput;
        inputElement.value = suggestion.text;
        hideSuggestions(type);
        
        // Get coordinates for the selected address
        const location = await getLocationFromMagicKey(suggestion.magicKey);
        if (location) {
            const locationData = {
                lat: location.y,
                lng: location.x,
                address: suggestion.text
            };
            
            if (type === 'pickup') {
                passengerLocation = locationData;
                logMessage(`Pickup address selected: ${suggestion.text} (${location.y.toFixed(4)}, ${location.x.toFixed(4)})`, 'info');
            } else {
                dropoffLocation = locationData;
                logMessage(`Drop-off address selected: ${suggestion.text} (${location.y.toFixed(4)}, ${location.x.toFixed(4)})`, 'info');
            }
            
            validatePassengerForm();
            
            // Calculate trip estimate if both addresses are selected
            if (passengerLocation && dropoffLocation) {
                calculateTripEstimate();
            }
        }
    } catch (error) {
        console.error('Error selecting address:', error);
        logMessage(`Error selecting address: ${error.message}`, 'error');
    }
}

async function getLocationFromMagicKey(magicKey) {
    try {
        const geocodeUrl = `${CONFIG.GEOCODE_BASE_URL}/findAddressCandidates?magicKey=${encodeURIComponent(magicKey)}&f=json&outFields=location&token=${CONFIG.API_KEY}`;
        
        const response = await fetch(geocodeUrl);
        const data = await response.json();
        
        if (data.candidates && data.candidates.length > 0) {
            return data.candidates[0].location;
        }
        return null;
    } catch (error) {
        console.error('Error getting location:', error);
        return null;
    }
}

// Form Validation
function validatePassengerForm() {
    const nickname = passengerNicknameInput.value.trim();
    const hasPickup = passengerLocation !== null;
    const hasDropoff = dropoffLocation !== null;
    
    findDriverBtn.disabled = !(nickname && hasPickup && hasDropoff);
}

// Trip Estimation
async function calculateTripEstimate() {
    if (!passengerLocation || !dropoffLocation) return;
    
    try {
        const distance = calculateHaversineDistance(
            passengerLocation.lat, passengerLocation.lng,
            dropoffLocation.lat, dropoffLocation.lng
        );
        
        // Estimate duration (assuming average urban speed of 30 km/h)
        const estimatedDuration = (distance / 30) * 60; // minutes
        
        // Calculate average price across all vehicle types
        const avgPrice = calculateAveragePrice(distance, estimatedDuration);
        
        // Show trip estimate
        document.getElementById('estimatedDistance').textContent = `${distance.toFixed(1)} km`;
        document.getElementById('estimatedDuration').textContent = `${estimatedDuration.toFixed(0)} min`;
        document.getElementById('estimatedPrice').textContent = `€${avgPrice.toFixed(2)}`;
        
        document.getElementById('tripEstimate').classList.remove('hidden');
        
        logMessage(`Trip estimate calculated: ${distance.toFixed(1)}km, ${estimatedDuration.toFixed(0)}min, €${avgPrice.toFixed(2)}`, 'info');
        
    } catch (error) {
        console.error('Error calculating trip estimate:', error);
        logMessage(`Error calculating trip estimate: ${error.message}`, 'error');
    }
}

function calculateAveragePrice(distance, duration) {
    const prices = Object.values(CONFIG.PRICING).map(pricing => 
        pricing.baseRate + (distance * pricing.perKm) + (duration * pricing.perMin)
    );
    return prices.reduce((sum, price) => sum + price, 0) / prices.length;
}

function calculateDriverPrice(driver, distance, duration) {
    const pricing = driver.pricing;
    return pricing.baseRate + (distance * pricing.perKm) + (duration * pricing.perMin);
}

// Driver Management Functions
function renderDriversList(statusFilter = 'all') {
    const filteredDrivers = statusFilter === 'all' 
        ? drivers 
        : drivers.filter(driver => driver.status === statusFilter);

    driversList.innerHTML = '';
    
    if (filteredDrivers.length === 0) {
        driversList.innerHTML = '<p class="text-center">No drivers found with the selected filter.</p>';
        return;
    }

    filteredDrivers.forEach(driver => {
        const driverCard = createDriverCard(driver);
        driversList.appendChild(driverCard);
    });
}

function createDriverCard(driver) {
    const card = document.createElement('div');
    card.className = `driver-card ${driver.status.toLowerCase()}`;
    card.dataset.driverId = driver.id;
    
    const statusClass = `status-${driver.status.toLowerCase()}`;
    const lastUpdateTime = formatTime(driver.lastUpdate);
    
    // Calculate estimated price if trip data is available
    let pricingHTML = '';
    if (passengerLocation && dropoffLocation) {
        const distance = calculateHaversineDistance(
            passengerLocation.lat, passengerLocation.lng,
            driver.location.lat, driver.location.lng
        );
        const duration = (distance / 30) * 60; // Estimated duration
        const tripDistance = calculateHaversineDistance(
            passengerLocation.lat, passengerLocation.lng,
            dropoffLocation.lat, dropoffLocation.lng
        );
        const tripDuration = (tripDistance / 30) * 60;
        const price = calculateDriverPrice(driver, tripDistance, tripDuration);
        
        pricingHTML = `
            <div class="driver-pricing">
                <div class="pricing-title">💰 Proposed Price</div>
                <div class="pricing-details">
                    <div class="pricing-item">
                        <span class="pricing-label">Base Rate:</span>
                        <span class="pricing-value">€${driver.pricing.baseRate.toFixed(2)}</span>
                    </div>
                    <div class="pricing-item">
                        <span class="pricing-label">Per KM:</span>
                        <span class="pricing-value">€${driver.pricing.perKm.toFixed(2)}</span>
                    </div>
                    <div class="pricing-item">
                        <span class="pricing-label">Per Min:</span>
                        <span class="pricing-value">€${driver.pricing.perMin.toFixed(2)}</span>
                    </div>
                    <div class="pricing-item">
                        <span class="pricing-label"><strong>Total:</strong></span>
                        <span class="pricing-value estimated"><strong>€${price.toFixed(2)}</strong></span>
                    </div>
                </div>
            </div>
        `;
    } else {
        pricingHTML = `
            <div class="driver-pricing">
                <div class="pricing-title">💰 Pricing Structure</div>
                <div class="pricing-details">
                    <div class="pricing-item">
                        <span class="pricing-label">Base Rate:</span>
                        <span class="pricing-value">€${driver.pricing.baseRate.toFixed(2)}</span>
                    </div>
                    <div class="pricing-item">
                        <span class="pricing-label">Per KM:</span>
                        <span class="pricing-value">€${driver.pricing.perKm.toFixed(2)}</span>
                    </div>
                    <div class="pricing-item">
                        <span class="pricing-label">Per Min:</span>
                        <span class="pricing-value">€${driver.pricing.perMin.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        `;
    }
    
    card.innerHTML = `
        <div class="driver-header">
            <div class="driver-name">${driver.name}</div>
            <div class="driver-status ${statusClass}">${driver.status}</div>
        </div>
        <div class="driver-details">
            <div class="detail-item">
                <span class="detail-label">Vehicle:</span>
                <span class="detail-value">${driver.vehicleType}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Rating:</span>
                <span class="detail-value">${driver.rating} ⭐</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Acceptance:</span>
                <span class="detail-value">${(driver.acceptanceRate * 100).toFixed(0)}%</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Idle:</span>
                <span class="detail-value">${driver.idleTime} min</span>
            </div>
        </div>
        ${pricingHTML}
        <div class="driver-location">
            📍 ${driver.location.lat.toFixed(4)}, ${driver.location.lng.toFixed(4)} 
            • Last update: ${lastUpdateTime}
        </div>
    `;
    
    return card;
}

function refreshDriverLocations() {
    // Simulate driver location updates
    drivers.forEach(driver => {
        if (driver.status === 'Available' || driver.status === 'Busy') {
            // Small random movement (±0.01 degrees ≈ ±1km)
            driver.location.lat += (Math.random() - 0.5) * 0.02;
            driver.location.lng += (Math.random() - 0.5) * 0.02;
            driver.lastUpdate = new Date();
            
            // Randomly update idle time for available drivers
            if (driver.status === 'Available') {
                driver.idleTime = Math.floor(Math.random() * 30);
            }
        }
    });
    
    renderDriversList();
    logMessage('Driver locations refreshed', 'info');
}

function setupDriverLocationUpdates() {
    setInterval(() => {
        // Simulate random status changes
        if (Math.random() < 0.2) { // 20% chance
            const availableDrivers = drivers.filter(d => d.id !== currentDriverProfile?.id);
            if (availableDrivers.length > 0) {
                const randomDriver = availableDrivers[Math.floor(Math.random() * availableDrivers.length)];
                const statuses = ['Available', 'Busy', 'Offline'];
                const currentStatus = randomDriver.status;
                const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
                
                if (currentStatus !== newStatus) {
                    randomDriver.status = newStatus;
                    randomDriver.lastUpdate = new Date();
                    logMessage(`Driver ${randomDriver.name} status changed to ${newStatus}`, 'info');
                    renderDriversList(document.getElementById('statusFilter').value);
                }
            }
        }
        
        refreshDriverLocations();
    }, CONFIG.UPDATE_INTERVAL);
}

// Driver Interface Functions
function populateDriverSelector() {
    const driverSelect = document.getElementById('driverSelect');
    driverSelect.innerHTML = '<option value="">Choose your profile...</option>';
    
    drivers.forEach(driver => {
        const option = document.createElement('option');
        option.value = driver.id;
        option.textContent = `${driver.name} (${driver.vehicleType})`;
        driverSelect.appendChild(option);
    });
}

function goOnline() {
    const driverId = document.getElementById('driverSelect').value;
    const driver = drivers.find(d => d.id === driverId);
    
    if (driver) {
        currentDriverProfile = driver;
        driver.status = 'Available';
        driver.lastUpdate = new Date();
        
        updateDriverStatusDisplay();
        document.getElementById('goOnlineBtn').classList.add('hidden');
        document.getElementById('goOfflineBtn').classList.remove('hidden');
        document.getElementById('driverStatusCard').classList.remove('hidden');
        
        logDriverMessage(`${driver.name} went online`, 'success');
        renderDriversList(document.getElementById('statusFilter').value);
    }
}

function goOffline() {
    if (currentDriverProfile) {
        currentDriverProfile.status = 'Offline';
        currentDriverProfile.lastUpdate = new Date();
        
        logDriverMessage(`${currentDriverProfile.name} went offline`, 'warning');
        
        currentDriverProfile = null;
        document.getElementById('goOnlineBtn').classList.remove('hidden');
        document.getElementById('goOfflineBtn').classList.add('hidden');
        document.getElementById('driverStatusCard').classList.add('hidden');
        document.getElementById('rideNotification').classList.add('hidden');
        
        renderDriversList(document.getElementById('statusFilter').value);
    }
}

function updateDriverStatusDisplay() {
    if (!currentDriverProfile) return;
    
    document.getElementById('currentDriverName').textContent = currentDriverProfile.name;
    document.getElementById('currentDriverStatus').textContent = currentDriverProfile.status;
    document.getElementById('currentDriverStatus').className = `status-value status-badge status-${currentDriverProfile.status.toLowerCase()}`;
    document.getElementById('currentDriverVehicle').textContent = currentDriverProfile.vehicleType;
    document.getElementById('currentDriverRating').textContent = `${currentDriverProfile.rating} ⭐`;
    document.getElementById('currentDriverLocation').textContent = 
        `${currentDriverProfile.location.lat.toFixed(4)}, ${currentDriverProfile.location.lng.toFixed(4)}`;
}

// Matching Algorithm Functions
async function initiateDriverMatching() {
    if (!passengerLocation || !dropoffLocation) {
        alert('Please select both pickup and drop-off addresses.');
        return;
    }

    const nickname = passengerNicknameInput.value.trim();
    if (!nickname) {
        alert('Please enter your name.');
        return;
    }

    const vehicleType = document.getElementById('vehicleType').value;
    const requestTime = document.getElementById('requestTime').value;
    
    findDriverBtn.classList.add('loading');
    findDriverBtn.disabled = true;
    
    logMessage(`Starting driver matching for ${nickname} - pickup at ${passengerLocation.address}`, 'info');
    
    try {
        // Step 1: Filter available drivers
        const availableDrivers = filterAvailableDrivers(vehicleType);
        logMessage(`Found ${availableDrivers.length} available drivers`, 'info');
        
        if (availableDrivers.length === 0) {
            throw new Error('No available drivers found');
        }
        
        // Step 2: Calculate distances and ETAs
        const driversWithDistance = await calculateDistancesAndETAs(availableDrivers);
        
        // Step 3: Apply matching radius filter
        const driversInRadius = driversWithDistance.filter(d => d.distance <= systemSettings.matchingRadius);
        logMessage(`${driversInRadius.length} drivers within ${systemSettings.matchingRadius}km radius`, 'info');
        
        if (driversInRadius.length === 0) {
            throw new Error(`No drivers found within ${systemSettings.matchingRadius}km radius`);
        }
        
        // Step 4: Rank drivers
        const rankedDrivers = rankDrivers(driversInRadius);
        
        // Step 5: Select best match
        const bestMatch = rankedDrivers[0];
        logMessage(`Best match: ${bestMatch.name} (ETA: ${bestMatch.eta.toFixed(1)} min, Distance: ${bestMatch.distance.toFixed(1)} km)`, 'success');
        
        // Step 6: Show matching results and send notification to driver
        showMatchingResults(bestMatch, nickname, requestTime);
        sendDriverNotification(bestMatch, nickname, requestTime);
        
    } catch (error) {
        logMessage(`Driver matching failed: ${error.message}`, 'error');
        alert(error.message);
    } finally {
        findDriverBtn.classList.remove('loading');
        findDriverBtn.disabled = false;
    }
}

function filterAvailableDrivers(vehicleTypeFilter) {
    return drivers.filter(driver => {
        // Must be available
        if (driver.status !== 'Available') return false;
        
        // Vehicle type filter
        if (vehicleTypeFilter !== 'any' && driver.vehicleType !== vehicleTypeFilter) return false;
        
        // Must have recent location update (within 60 seconds)
        const timeSinceUpdate = (new Date() - driver.lastUpdate) / 1000;
        if (timeSinceUpdate > 60) return false;
        
        return true;
    });
}

async function calculateDistancesAndETAs(drivers) {
    return drivers.map(driver => {
        const distance = calculateHaversineDistance(
            passengerLocation.lat, passengerLocation.lng,
            driver.location.lat, driver.location.lng
        );
        
        // Simple ETA calculation: base time + distance factor + traffic factor
        const baseTime = 2; // 2 minutes base time
        const speedKmPerMin = 0.8; // Approximate urban speed: 48 km/h
        const trafficMultiplier = 1 + (Math.random() * 0.5); // Random traffic factor
        const eta = baseTime + (distance / speedKmPerMin) * trafficMultiplier;
        
        return {
            ...driver,
            distance: distance,
            eta: eta
        };
    });
}

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function rankDrivers(drivers) {
    return drivers.sort((a, b) => {
        // Primary: ETA (lower is better)
        if (Math.abs(a.eta - b.eta) > 0.5) {
            return a.eta - b.eta;
        }
        
        // Secondary: Distance (lower is better)
        if (Math.abs(a.distance - b.distance) > 0.1) {
            return a.distance - b.distance;
        }
        
        // Tertiary: Driver score (higher is better)
        const scoreA = calculateDriverScore(a);
        const scoreB = calculateDriverScore(b);
        return scoreB - scoreA;
    });
}

function calculateDriverScore(driver) {
    // Weighted scoring: rating (40%), acceptance rate (30%), idle time penalty (30%)
    const ratingScore = (driver.rating / 5) * 0.4;
    const acceptanceScore = driver.acceptanceRate * 0.3;
    const idleScore = Math.max(0, (30 - driver.idleTime) / 30) * 0.3; // Less idle time is better
    
    return ratingScore + acceptanceScore + idleScore;
}

// Matching Results Functions
function showMatchingResults(matchedDriver, passengerNickname, requestTime) {
    const matchedDriverCard = document.getElementById('matchedDriver');
    const matchingStatus = document.getElementById('matchingStatus');
    
    // Calculate trip details
    const tripDistance = calculateHaversineDistance(
        passengerLocation.lat, passengerLocation.lng,
        dropoffLocation.lat, dropoffLocation.lng
    );
    const tripDuration = (tripDistance / 30) * 60;
    const tripPrice = calculateDriverPrice(matchedDriver, tripDistance, tripDuration);
    
    matchedDriverCard.innerHTML = `
        <div class="driver-header">
            <div class="driver-name">${matchedDriver.name}</div>
            <div class="driver-status status-available">Matched</div>
        </div>
        <div class="driver-details">
            <div class="detail-item">
                <span class="detail-label">Distance to you:</span>
                <span class="detail-value">${matchedDriver.distance.toFixed(1)} km</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">ETA:</span>
                <span class="detail-value">${matchedDriver.eta.toFixed(1)} min</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Vehicle:</span>
                <span class="detail-value">${matchedDriver.vehicleType}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Trip Price:</span>
                <span class="detail-value">€${tripPrice.toFixed(2)}</span>
            </div>
        </div>
    `;
    
    matchingStatus.innerHTML = `
        <div class="status-waiting">
            Waiting for driver response... (${systemSettings.driverTimeout}s timeout)
        </div>
    `;
    
    matchingResults.classList.remove('hidden');
    
    // Highlight the matched driver in the drivers list
    document.querySelectorAll('.driver-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    const matchedDriverElement = document.querySelector(`[data-driver-id="${matchedDriver.id}"]`);
    if (matchedDriverElement) {
        matchedDriverElement.classList.add('selected');
        matchedDriverElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    
    currentMatchingRequest = {
        driver: matchedDriver,
        passenger: passengerNickname,
        pickup: passengerLocation,
        dropoff: dropoffLocation,
        requestTime: requestTime,
        tripDistance: tripDistance,
        tripDuration: tripDuration,
        tripPrice: tripPrice,
        timestamp: new Date(),
        status: 'waiting'
    };
}

// Driver Notification Functions
function sendDriverNotification(driver, passengerNickname, requestTime) {
    // Only show notification if this driver is currently online
    if (currentDriverProfile && currentDriverProfile.id === driver.id) {
        showDriverNotification(currentMatchingRequest);
    }
    
    // Simulate driver response
    simulateDriverResponse(driver);
}

function showDriverNotification(request) {
    const notification = document.getElementById('rideNotification');
    
    document.getElementById('notificationPassengerName').textContent = request.passenger;
    document.getElementById('notificationPickup').textContent = request.pickup.address;
    document.getElementById('notificationDropoff').textContent = request.dropoff.address;
    document.getElementById('notificationDistance').textContent = 
        `${request.tripDistance.toFixed(1)} km • ${request.tripDuration.toFixed(0)} min`;
    document.getElementById('notificationPrice').textContent = `€${request.tripPrice.toFixed(2)}`;
    document.getElementById('notificationTiming').textContent = 
        request.requestTime === 'immediate' ? 'Immediate pickup' : 'Pickup in 30 minutes';
    
    notification.classList.remove('hidden');
    notification.classList.add('urgent');
    
    // Start countdown timer
    startResponseTimer();
    
    logDriverMessage(`New ride request from ${request.passenger}`, 'info');
}

function startResponseTimer() {
    let timeLeft = systemSettings.driverTimeout;
    const timerElement = document.getElementById('responseTimer');
    const progressElement = document.getElementById('timerProgress');
    
    const updateTimer = () => {
        timerElement.textContent = timeLeft;
        const progressPercent = (timeLeft / systemSettings.driverTimeout) * 100;
        progressElement.style.width = `${progressPercent}%`;
        
        if (timeLeft <= 0) {
            clearInterval(driverNotificationTimeout);
            handleDriverTimeout();
            return;
        }
        
        timeLeft--;
    };
    
    updateTimer();
    driverNotificationTimeout = setInterval(updateTimer, 1000);
}

function acceptRide() {
    if (driverNotificationTimeout) {
        clearInterval(driverNotificationTimeout);
    }
    
    document.getElementById('rideNotification').classList.add('hidden');
    
    if (currentMatchingRequest) {
        handleDriverAcceptance(currentMatchingRequest.driver);
        logDriverMessage(`Accepted ride request from ${currentMatchingRequest.passenger}`, 'success');
        
        // Update driver status
        if (currentDriverProfile) {
            currentDriverProfile.status = 'Busy';
            updateDriverStatusDisplay();
            renderDriversList(document.getElementById('statusFilter').value);
        }
    }
}

function rejectRide() {
    if (driverNotificationTimeout) {
        clearInterval(driverNotificationTimeout);
    }
    
    document.getElementById('rideNotification').classList.add('hidden');
    
    if (currentMatchingRequest) {
        handleDriverRejection(currentMatchingRequest.driver);
        logDriverMessage(`Rejected ride request from ${currentMatchingRequest.passenger}`, 'warning');
    }
}

function simulateDriverResponse(driver) {
    // If this is not the current driver profile, simulate automatic response
    if (!currentDriverProfile || currentDriverProfile.id !== driver.id) {
        const responseTime = Math.random() * systemSettings.driverTimeout * 1000; // Random response time
        const willAccept = Math.random() < driver.acceptanceRate; // Based on driver's acceptance rate
        
        setTimeout(() => {
            if (currentMatchingRequest && currentMatchingRequest.status === 'waiting') {
                if (willAccept) {
                    handleDriverAcceptance(driver);
                } else {
                    handleDriverRejection(driver);
                }
            }
        }, responseTime);
    }
    
    // Start countdown for passenger view
    const countdownInterval = setInterval(() => {
        if (!currentMatchingRequest || currentMatchingRequest.status !== 'waiting') {
            clearInterval(countdownInterval);
            return;
        }
        
        const elapsed = (new Date() - currentMatchingRequest.timestamp) / 1000;
        const remaining = Math.max(0, systemSettings.driverTimeout - elapsed);
        
        if (remaining <= 0) {
            clearInterval(countdownInterval);
            if (currentMatchingRequest.status === 'waiting') {
                handleDriverTimeout();
            }
            return;
        }
        
        const matchingStatus = document.getElementById('matchingStatus');
        if (matchingStatus) {
            matchingStatus.innerHTML = `
                <div class="status-waiting">
                    Waiting for driver response... (${remaining.toFixed(0)}s remaining)
                </div>
            `;
        }
    }, 1000);
}

function handleDriverAcceptance(driver) {
    const matchingStatus = document.getElementById('matchingStatus');
    matchingStatus.innerHTML = `
        <div class="status-accepted">
            🎉 Driver accepted! ${driver.name} is on the way.
        </div>
    `;
    
    currentMatchingRequest.status = 'accepted';
    
    // Update driver status
    const driverIndex = drivers.findIndex(d => d.id === driver.id);
    if (driverIndex !== -1) {
        drivers[driverIndex].status = 'Busy';
        drivers[driverIndex].lastUpdate = new Date();
        renderDriversList(document.getElementById('statusFilter').value);
    }
    
    logMessage(`Driver ${driver.name} accepted the ride request`, 'success');
    
    // Auto-hide results after 5 seconds
    setTimeout(() => {
        if (currentMatchingRequest && currentMatchingRequest.status === 'accepted') {
            resetMatchingState();
        }
    }, 5000);
}

function handleDriverRejection(driver) {
    const matchingStatus = document.getElementById('matchingStatus');
    matchingStatus.innerHTML = `
        <div class="status-rejected">
            ❌ Driver declined. Searching for alternative...
        </div>
    `;
    
    currentMatchingRequest.status = 'rejected';
    logMessage(`Driver ${driver.name} rejected the ride request`, 'warning');
    
    // Try to find alternative driver after 2 seconds
    setTimeout(() => {
        findAlternativeDriver();
    }, 2000);
}

function handleDriverTimeout() {
    const matchingStatus = document.getElementById('matchingStatus');
    if (matchingStatus) {
        matchingStatus.innerHTML = `
            <div class="status-timeout">
                ⏱️ Driver did not respond in time. Searching for alternative...
            </div>
        `;
    }
    
    if (currentMatchingRequest) {
        currentMatchingRequest.status = 'timeout';
        logMessage(`Driver response timeout. Searching for alternative driver.`, 'warning');
        
        // Hide driver notification
        document.getElementById('rideNotification').classList.add('hidden');
        
        // Try to find alternative driver after 2 seconds
        setTimeout(() => {
            findAlternativeDriver();
        }, 2000);
    }
}

function findAlternativeDriver() {
    // This would implement logic to find the next best driver
    // For now, just reset after a delay
    setTimeout(() => {
        const matchingStatus = document.getElementById('matchingStatus');
        if (matchingStatus) {
            matchingStatus.innerHTML = `
                <div class="status-timeout">
                    No alternative drivers available at this time. Please try again.
                </div>
            `;
        }
        
        setTimeout(() => {
            resetMatchingState();
        }, 3000);
    }, 1000);
}

function cancelMatching() {
    if (currentMatchingRequest) {
        logMessage('Ride request cancelled by passenger', 'warning');
        
        // Clear driver notification if active
        if (driverNotificationTimeout) {
            clearInterval(driverNotificationTimeout);
        }
        document.getElementById('rideNotification').classList.add('hidden');
        
        resetMatchingState();
    }
}

function resetMatchingState() {
    currentMatchingRequest = null;
    matchingResults.classList.add('hidden');
    
    // Remove selection from driver cards
    document.querySelectorAll('.driver-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // Re-enable find driver button
    findDriverBtn.disabled = false;
    validatePassengerForm();
}

// Utility Functions
function formatTime(date) {
    return date.toLocaleTimeString('en-US', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
    });
}

function logMessage(message, type = 'info') {
    const timestamp = formatTime(new Date());
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry log-${type}`;
    logEntry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span> ${message}`;
    
    systemLogs.appendChild(logEntry);
    systemLogs.scrollTop = systemLogs.scrollHeight;
    
    // Keep only last 100 log entries
    const logEntries = systemLogs.querySelectorAll('.log-entry');
    if (logEntries.length > 100) {
        logEntries[0].remove();
    }
}

function logDriverMessage(message, type = 'info') {
    const timestamp = formatTime(new Date());
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry log-${type}`;
    logEntry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span> ${message}`;
    
    driverLogs.appendChild(logEntry);
    driverLogs.scrollTop = driverLogs.scrollHeight;
    
    // Keep only last 50 log entries
    const logEntries = driverLogs.querySelectorAll('.log-entry');
    if (logEntries.length > 50) {
        logEntries[0].remove();
    }
}

// Export for debugging (if needed)
window.DriverMatchingSystem = {
    drivers,
    passengerLocation,
    dropoffLocation,
    currentMatchingRequest,
    currentDriverProfile,
    systemSettings,
    calculateHaversineDistance,
    calculateDriverScore,
    logMessage,
    logDriverMessage
};
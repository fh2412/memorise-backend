const { fetchLocationById, insertLocation, updateLocation, fetchAutocompleteFromGoogle, fetchPlaceDetailsFromGoogle } = require('./locationsDataAccess');

const getLocationByIdService = async (locationId) => fetchLocationById(locationId);

const createLocationService = async (locationData) => insertLocation(locationData);

const updateLocationService = async (locationId, locationData) => updateLocation(locationId, locationData);

const getAutocompleteService = async (input) => fetchAutocompleteFromGoogle(input);

const getPlaceDetailsService = async (placeId) => fetchPlaceDetailsFromGoogle(placeId);

module.exports = {
    getLocationByIdService,
    createLocationService,
    updateLocationService,
    getAutocompleteService,
    getPlaceDetailsService
}

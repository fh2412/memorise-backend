const { fetchLocationById, insertLocation, updateLocation, fetchAutocompleteFromGoogle, fetchPlaceDetailsFromGoogle } = require('./locationsDataAccess');

const getLocationByIdService = async (locationId) => {
    try {
        const location = await fetchLocationById(locationId);
        return location;
    } catch (error) {
        throw error;
    }
};

const createLocationService = async (locationData) => {
    try {
        return await insertLocation(locationData);
    } catch (error) {
        throw error;
    }
};

const updateLocationService = async (locationId, locationData) => {
    try {
        const updateResult = await updateLocation(locationId, locationData);
        return updateResult.affectedRows > 0;
    } catch (error) {
        throw error;
    }
};

const getAutocompleteService = async (input) => {
    try {
        const predictions = await fetchAutocompleteFromGoogle(input);
        return predictions;
    } catch (error) {
        throw error;
    }
};

const getPlaceDetailsService = async (placeId) => {
    try {
        const locationDetails = await fetchPlaceDetailsFromGoogle(placeId);
        return locationDetails;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getLocationByIdService,
    createLocationService,
    updateLocationService,
    getAutocompleteService,
    getPlaceDetailsService
}

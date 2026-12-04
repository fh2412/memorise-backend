const express = require('express');
const router = express.Router();
const authenticateFirebaseToken = require('../../middleware/authMiddleware');
const { validateLocationId, validateCreateLocation, validateAutocompleteInput, validatePlaceIdParam } = require('../../middleware/validation/validateLocation');
const handleValidationErrors = require('../../middleware/validationMiddleware');
const { getLocationByIdService, createLocationService, updateLocationService, getAutocompleteService, getPlaceDetailsService } = require('./locationsService');

/**
 * GET location by id
 * @route GET /:locationId
 * @description get a location by its id
 */
router.get('/details/:locationId', authenticateFirebaseToken, validateLocationId, handleValidationErrors, async (req, res, next) => {
    const locId = req.params.locationId;

    try {
        const location = await getLocationByIdService(locId);
        if (location) {
            res.json(location);
        } else {
            res.json({ message: 'No Location with this ID' });
        }
    } catch (error) {
        next(error);
    }
});

/**
* POST create new location
* @route POST /createLocation
* @description creates a new location in the database
*/
router.post('/createLocation', authenticateFirebaseToken, validateCreateLocation, handleValidationErrors, async (req, res, next) => {
    const { country, countryCode, city, latitude, longitude } = req.body;

    try {
        const locationId = await createLocationService({ country, countryCode, city, latitude, longitude });
        res.json({ message: 'Location created successfully', locationId: locationId });
    } catch (error) {
        next(error);
    }
});

/**
* PUT create new location
* @route PUT /updateLocation/:locationId
* @description creates a new location in the database
*/
router.put('/updateLocation/:locationId', authenticateFirebaseToken, validateLocationId, validateCreateLocation, handleValidationErrors, async (req, res, next) => {
    const locationId = req.params.locationId;
    const { country, countryCode, city, latitude, longitude } = req.body;

    try {
        const updateResult = await updateLocationService(locationId, { country, countryCode, city, latitude, longitude });

        if (!updateResult) {
            return res.status(404).json({ message: 'Location not found' });
        }

        res.json({ message: 'Location updated successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * GET place autocomplete predictions
 * @route GET /autocomplete
 * @description Get text-matching place predictions from Google Places
 */
router.get('/autocomplete', authenticateFirebaseToken, validateAutocompleteInput, handleValidationErrors, async (req, res, next) => {
    const input = req.query.input;

    try {
        const predictions = await getAutocompleteService(input);
        res.json(predictions);
    } catch (error) {
        next(error);
    }
});

/**
 * GET place details by placeId
 * @route GET /details/:placeId
 * @description Get specific coordinates and details for a Google Place ID
 */
router.get('/googleplaces/details/:placeId', authenticateFirebaseToken, validatePlaceIdParam, handleValidationErrors, async (req, res, next) => {
    const placeId = req.params.placeId;

    try {
        const details = await getPlaceDetailsService(placeId);
        if (details) {
            res.json(details);
        } else {
            res.status(404).json({ message: 'No details found for this Place ID' });
        }
    } catch (error) {
        next(error);
    }
});

module.exports = router;

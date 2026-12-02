const express = require('express');
const router = express.Router();
const authenticateFirebaseToken = require('../../middleware/authMiddleware');
const { validateMemoryId } = require('../../middleware/validation/validateMemory');
const handleValidationErrors = require('../../middleware/validationMiddleware');
const { getOrCreateInviteLink, getMemoryNameByToken, joinMemoryByInvite } = require('./invitationsService');

router.get('/:memoryId/', authenticateFirebaseToken, validateMemoryId, handleValidationErrors, async (req, res, next) => {
    try {
        const { memoryId } = req.params;

        if (!memoryId) {
            return res.status(400).json({ message: 'memoryId is required' });
        }

        const inviteLink = await getOrCreateInviteLink(memoryId);

        return res.status(200).json({ inviteLink });

    } catch (error) {
        next(error);
    }
});

router.get('/info/:token', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
    try {
        const { token } = req.params;

        const title = await getMemoryNameByToken(token);

        return res.status(200).json({ title });

    } catch (error) {
        next(error);
    }
});

router.post('/join/:token', authenticateFirebaseToken, async (req, res, next) => {
     try {
        const { token } = req.params;
        const { userId } = req.body;

        if (!token || !userId) {
            return res.status(400).json({
                message: 'Token and userId are required'
            });
        }

        const result = await joinMemoryByInvite(userId, token);

        return res.status(200).json(result);

    } catch (error) {
        next(error);
    }
});

module.exports = router;
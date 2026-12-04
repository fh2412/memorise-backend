const { ForbiddenError } = require('../../middleware/errorHandling/customErrors');// Pfad anpassen
const { withTransaction } = require('../memory-uploads/memoryUploadsDatalink');
const { requireMembership } = require('../plan-items/planItemsService');
const { loadDestinations } = require('./planDestinationReader');
const writer = require('./planDestinationWriter');

/**
 * Owner only (decision 1). Always returns the resulting destination.
 * @throws {ForbiddenError} caller is not the plan owner
 */
const withOwner = (userId, memoryId, work) =>
  withTransaction(async (conn) => {
    const membership = await requireMembership(conn, memoryId, userId);
    if (!membership.isCreator) {
      throw new ForbiddenError('Only the plan owner can change the destination', { code: 'DESTINATION_OWNER_ONLY' });
    }
    await work(conn);
    return { destination: (await loadDestinations(conn, [memoryId])).get(memoryId) ?? null };
  });

/**
 * body.location: omitted = keep coordinates, null = name only, object = new pin.
 * Used by the progress-strip dialog, the header and "Pick on map".
 */
const setDestination = (userId, memoryId, { label, location }) =>
  withOwner(userId, memoryId, (conn) =>
    writer.applyDestination(conn, { memoryId, userId, label, location }));

const removeDestination = (userId, memoryId) =>
  withOwner(userId, memoryId, (conn) =>
    writer.clearDestination(conn, { memoryId, userId }));

module.exports = { setDestination, removeDestination };
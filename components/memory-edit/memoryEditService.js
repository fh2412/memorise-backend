const { NotFoundError, ForbiddenError, ValidationError } = require('../../middleware/errorHandling/customErrors');// Pfad anpassen
const { withTransaction } = require('../../config/transaction'); // oder weiterhin aus memoryUploadsDatalink
const { canUserAccessMemoryDb, lockMemoryDb } = require('../memory-uploads/memoryUploadsDatalink');
const { findExistingUserIdsDb, findPlaceholdersOfMemoryDb } = require('../memory-create/memoryCreateDatalink');
const editDl = require('./memoryEditDatalink');
const { addUserToMemory, createPlaceholderAndAssignToMemory, deletePlaceholderFromMemoryDL } = require('../memories/memoriesDataAccess');
const { insertLocation } = require('../locations/locationsDataAccess');
const planDl = require('../plan-items/planItemsDatalink');

const NO_LOCATION_ID = 1;

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Lockt die Memory-Zeile.
 * @throws {NotFoundError} Memory existiert nicht
 * @throws {ForbiddenError} User ist weder Creator noch Mitglied
 */
const lockAccessibleMemory = async (conn, memoryId, userId) => {
  const memory = await lockMemoryDb(conn, memoryId);
  if (!memory) throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
  if (!(await canUserAccessMemoryDb(conn, memoryId, userId))) {
    throw new ForbiddenError('No permission for this memory');
  }
  return memory;
};

/**
 * Speichert Titel, Beschreibung, Datum, Ort und Crew in EINER Transaktion.
 *
 * - `location` fehlt → unverändert · null → entfernt · Objekt → NEUE Location-Zeile
 *   (nie in-place geändert: Zeilen können mit Activities geteilt sein)
 * - `crew` fehlt → unverändert · Array → die komplette Soll-Crew (der Server berechnet das Diff)
 *
 * @throws {ValidationError} ungültiger Titel / unbekannte Crew-Mitglieder oder Platzhalter
 */
const updateMemoryDetails = (memoryId, userId, input) =>
  withTransaction(async (conn) => {
    const memory = await lockAccessibleMemory(conn, memoryId, userId);

    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title) throw new ValidationError('Title is required', { code: 'INVALID_TITLE' });

    const startDate = input.startDate ?? null;
    const endDate = startDate ? (input.endDate ?? startDate) : null;
    await editDl.updateMemoryFieldsDb(conn, memoryId, {
      title,
      text: input.description ?? '',
      startDate,
      endDate,
    });

    let locationId = memory.locationId;
    if (hasOwn(input, 'location')) {
      locationId = input.location
        ? await insertLocation({
            latitude: input.location.lat,
            longitude: input.location.lng,
            country: input.location.country ?? '',
            city: input.location.city ?? '',
            countryCode: input.location.countryCode ?? '',
          }, conn)
        : NO_LOCATION_ID;
      await editDl.setMemoryLocationDb(conn, memoryId, locationId);
    }

    if (Array.isArray(input.crew)) {
      await syncCrew(conn, memoryId, String(memory.userId), userId, input.crew);
    }

    const placeholders = await findPlaceholdersOfMemoryDb(conn, memoryId);
    return {
      memoryId,
      locationId,
      placeholders: placeholders.map((p) => ({ id: p.id, name: p.name })),
    };
  });

/**
 * Bringt die Crew auf den Soll-Stand.
 * Creator und Requester werden nie entfernt (ein Mitglied kann sich beim Speichern nicht versehentlich rauswerfen).
 * Retries sind sicher: erneut gesendete neue Platzhalter-Namen ersetzen die aus dem ersten Versuch.
 *
 * @throws {ValidationError} unbekannter Platzhalter / unbekanntes Crew-Mitglied / leerer Platzhalter-Name
 */
const syncCrew = async (conn, memoryId, creatorId, requesterId, crew) => {
  const desiredUsers = new Set();
  const keepPlaceholders = new Set();
  const newPlaceholderNames = [];

  for (const entry of crew) {
    if (entry.userId) {
      if (entry.userId !== creatorId) desiredUsers.add(entry.userId);
    } else if (entry.placeholderId) {
      keepPlaceholders.add(entry.placeholderId);
    } else if (entry.placeholderName !== undefined) {
      const name = typeof entry.placeholderName === 'string' ? entry.placeholderName.trim() : '';
      if (!name) {
        throw new ValidationError('Placeholder name must not be empty', { code: 'INVALID_PLACEHOLDER_NAME' });
      }
      newPlaceholderNames.push(name);
    }
  }

  const currentUsers = new Set(await editDl.listMemoryUserIdsDb(conn, memoryId));
  const currentPlaceholders = new Set((await findPlaceholdersOfMemoryDb(conn, memoryId)).map((p) => p.id));

  if ([...keepPlaceholders].some((id) => !currentPlaceholders.has(id))) {
    throw new ValidationError('Unknown placeholder', { code: 'PLACEHOLDER_NOT_FOUND' });
  }

  const toAdd = [...desiredUsers].filter((id) => !currentUsers.has(id));
  const existing = new Set(await findExistingUserIdsDb(conn, toAdd));
  if (toAdd.some((id) => !existing.has(id))) {
    throw new ValidationError('Unknown crew member', { code: 'CREW_USER_NOT_FOUND' });
  }

  const protectedIds = new Set([creatorId, requesterId]);
  const toRemove = [...currentUsers].filter((id) => !desiredUsers.has(id) && !protectedIds.has(id));
  const placeholdersToRemove = [...currentPlaceholders].filter((id) => !keepPlaceholders.has(id));

  for (const id of toAdd) await addUserToMemory(id, memoryId, conn);
  for (const id of toRemove) await editDl.removeUserFromMemoryDb(conn, memoryId, id);
  for (const id of placeholdersToRemove) await deletePlaceholderFromMemoryDL(id, memoryId, conn);
  for (const name of newPlaceholderNames) {
    await createPlaceholderAndAssignToMemory({ name }, memoryId, requesterId, conn);
  }

  return { added: toAdd, removed: toRemove, placeholdersRemoved: placeholdersToRemove, placeholdersAdded: newPlaceholderNames };
};

/** Platzhalter einer Memory (für den Crew-Selector auf der Edit-Seite). */
const listPlaceholders = (memoryId, userId) =>
  withTransaction(async (conn) => {
    await lockAccessibleMemory(conn, memoryId, userId);
    const rows = await findPlaceholdersOfMemoryDb(conn, memoryId);
    return rows.map((p) => ({ id: p.id, name: p.name }));
  });

/**
 * Setzt oder löscht die Daten einer Memory. Nur Owner.
 * Das Setzen der Daten "sperrt" einen Plan; Löschen führt ihn zurück in die Planungsphase.
 *
 * @throws {NotFoundError} Memory existiert nicht oder User ist kein Mitglied (Existenz wird nicht verraten)
 * @throws {ForbiddenError} Mitglied, aber nicht Owner
 */
const updateMemoryDates = (userId, memoryId, { startDate, endDate }) => {
  const start = startDate ?? null;
  const end = start ? (endDate ?? start) : null;

  return withTransaction(async (conn) => {
    const current = await editDl.findMemoryDatesForUpdateDb(conn, memoryId);
    const membership = current ? await planDl.findMembershipDb(conn, memoryId, userId) : null;
    if (!membership) throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
    if (!membership.isCreator) {
      throw new ForbiddenError('Only the plan owner can set the dates', { code: 'DATES_OWNER_ONLY' });
    }

    const changed = current.memory_date !== start || current.memory_end_date !== end;
    if (changed) {
      await editDl.updateMemoryDatesDb(conn, memoryId, start, end);
      await planDl.insertEventDb(conn, {
        memoryId,
        userId,
        action: start ? 'dates_set' : 'dates_cleared',
        itemTitle: start ? `${start}/${end}` : null, // ISO-Intervall, vom Feed formatiert
      });
    }
    return { memoryId, startDate: start, endDate: end, changed };
  });
};

module.exports = { updateMemoryDetails, listPlaceholders, syncCrew, updateMemoryDates };
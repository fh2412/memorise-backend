const { NotFoundError, ForbiddenError, ValidationError } = require('../../middleware/errorHandling/customErrors');// Pfad anpassen
const { withTransaction } = require('../../config/transaction'); // oder weiterhin aus memoryUploadsDatalink
const { canUserAccessMemoryDb, lockMemoryDb } = require('../memory-uploads/memoryUploadsDatalink');
const { findPlaceholdersOfMemoryDb } = require('../memory-create/memoryCreateDatalink');
const editDl = require('./memoryEditDatalink');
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
  });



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

module.exports = { updateMemoryDetails, listPlaceholders, updateMemoryDates };
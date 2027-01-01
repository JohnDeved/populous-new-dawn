// The queue before a school or workshop. People are linked by the numbers in `reservation_next`.
#pragma once
#include "records/objects.h"
#include "records/state.h"

/**
 * Number of who stands behind somebody, or none. It is not always a person who stands there: a trainee whose
 * training deletes him while he is also the last one outside stays in the queue, and a new object gets his record.
 * What that object has at this place can be a number that no object has. The original looks it up all the same, reads
 * behind the end of `object_by_id` and crashes. With improved gameplay the queue ends there.
 */
inline ObjectId next_in_queue(const Object &person) {
  const u16 next = person.as_person.reservation_next;
  const int numbers = has(SessionFlag2::crowd) ? most_in_crowd : most_objects;
  return next >= numbers && has(SessionFlag2::improved) ? ObjectId::none : ObjectId(next);
}

/** The first one who waits, or none. */
inline Object *first_in_queue(const Object &building) { return find_living(building.as_building.queue_head); }
/** Who stands behind somebody, or none. */
inline Object *behind(const Object &person) { return find_living(next_in_queue(person)); }

/**
 * A new object in the place of a deleted trainee can also have the number of somebody before it, or its own. The
 * queue then goes in a circle, and who goes along it never stops, as in the original. With improved gameplay this
 * takes out the way back. Everybody calls it who begins something with a queue, before the first look at it.
 */
void end_queue(Object &building);

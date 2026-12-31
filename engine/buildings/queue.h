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
  return next >= most_objects && has(SessionFlag2::improved) ? ObjectId::none : ObjectId(next);
}

/** Who stands behind somebody, or none. */
inline Object *behind(const Object &person) { return find_living(next_in_queue(person)); }

/**
 * The first one who waits, or none. With improved gameplay the queue comes to an end from here: a new object in the
 * place of a deleted trainee can also have the number of somebody before it, or its own. Whoever goes along the queue
 * would then never stop, as in the original.
 */
Object *first_in_queue(const Object &building);

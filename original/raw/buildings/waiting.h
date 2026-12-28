#pragma once
#include "../original.h"

/* The row of people who wait before a building, linked by the numbers in their records.

   A repair of the original, which can crash here. A trainee inside can also stand in the row outside. If he
   is the last one there when his training deletes him, nobody takes him out (remove_person). Later a new
   object gets his record, and its byte 0x85 counts as the number of the next person. If that is no number of
   an object, the original reads behind the end of object_by_id and leaves its memory. Here the row ends
   there. All other numbers are followed as in the original. */

#define SMALL static inline __attribute__((always_inline))

enum { MOST_OBJECTS = 2000 };  // entries of object_by_id

/* Number of the next one, or 0 */
SMALL ushort next_waiting(void *one)
{
  ushort next = ((T_person *)one)->reservation_next;
  return next < MOST_OBJECTS ? next : 0;
}

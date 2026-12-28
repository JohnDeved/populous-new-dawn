#pragma once
#include "../original.h"

/* The row of people who wait before a building, linked by the numbers in their records.

   A repair of the original, which can crash here. Who dies leaves the row only if somebody waits behind him
   (remove_person), so the last one stays in it. When a new object takes his record, the original goes on from
   the byte 0x85 of that object, as if it were the number of the next person, and leaves its memory. Here
   nobody waits behind something that is no person. Otherwise all is as in the original: what does not belong
   to the row is still in it until prune_building_queue takes it out. */

#define SMALL static inline __attribute__((always_inline))

enum { A_PERSON = 1 };  // class

/* Number of the next one, or 0 */
SMALL ushort next_waiting(void *one)
{
  T_person *person = one;
  return person->class == A_PERSON ? person->reservation_next : 0;
}

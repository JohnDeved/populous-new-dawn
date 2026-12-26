#include "seen.h"

// 004f1280
/* Whether a unit may show in the world view. Enemies do not on cells that nobody has seen, where
   a Spy of theirs guards a tower, or with a Spy on board */
uint can_show_unit_icon(T_person *object, T_cell *cell)
{
  if (player_tribe == object->tribe) return 1;
  if (level_flags & FOG && !(cell->flags & SEEN)) return 0;
  if (1 << (object->tribe & 31) & cell->territory) return 0;
  return !rides_with_spy(object);
}

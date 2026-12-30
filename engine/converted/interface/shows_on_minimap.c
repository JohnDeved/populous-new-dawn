#include "seen.h"

// 004f1370
/* Whether the small map shows a person or building of another tribe: near own towers and
   buildings */
uint shows_on_minimap(T_person *person)
{
  if (person->tribe == player_tribe) return 1;
  T_cell *cell = &game_state.cells[(person->y >> 9) * 128 + (person->x >> 9)];
  if (!(cell->site_and_towers >> 4 & 1 << player_tribe))
    return is_own_territory(&game_state.tribes[player_tribe], (int)cell);
  return !rides_with_spy(person);
}

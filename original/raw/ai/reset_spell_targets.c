#include "../original.h"

// 004d1420
/* Clear a computer tribe's spell target cells and restart the search for them */

ushort * reset_spell_targets(T_tribe *tribe)

{
  tribe->spell_search_index = 0;
  tribe->field_0x53a = 0;
  tribe->spell_target_cells[0] = 0;
  tribe->spell_target_cells[1] = 0;
  tribe->spell_target_cells[2] = 0;
  tribe->spell_target_cells[3] = 0;
  return tribe->spell_target_cells;
}

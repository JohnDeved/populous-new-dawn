#include "tooltips.h"

// 004f1160
/* Text number for a cell without a thing: fog, own plan, reincarnation site, burnt ground */
int cell_name(ushort at, char owner, uint8_t *with_tribe, uint8_t *tribe)
{
  const T_cell *cell = &game_state.cells[(at >> 9) * 128 + (at >> 1 & 127)];
  *with_tribe = 0;
  *tribe = 0xff;
  if (owner == PLACEMENT_OWNER) return placement_problem();
  if (level_flags & 4) return cell->flags & 8 ? 0 : 0x349;
  if (cell->flags & 0x400) {
    const T_object *plan = object_by_id[cell->building & 0x3ff];
    return plan->tribe == player_tribe ? unit_type_array_building[plan->field_0x9e].plan_tooltip : 0;
  }
  if (cell->flags & 0x10000) {
    *tribe = (cell->site_and_towers & 15) - 1;
    *with_tribe = session_flags & 8 || *tribe != player_tribe;
    return session_flags & 8 ? 0x397 : *with_tribe ? 0x396 : 0x385;
  }
  return cell->flags & 0x4000000 ? 0x348 : 0;
}

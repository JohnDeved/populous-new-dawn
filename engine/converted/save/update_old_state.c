#include "../original.h"

// 00428120
/* Bring the cells of a state from before version 107 into their new form */
void update_old_state(int from, uint to)
{
  typedef struct {
    uint32_t flags;
    int16_t height;
    uint16_t first_object;
    uint8_t building, cliff, site_and_towers, category;
    int8_t light;
    uint8_t darkness, object_shadow, territory;
  } T_old_cell;

  if (from >= 0x6b || (int)to <= 0x6a) return;
  for (int i = 0; i < 0x4000; i++) {
    T_cell *cell = &game_state.cells[i];
    T_old_cell old = *(T_old_cell *)cell;
    int light = old.light < 0 ? 0 : old.light > 31 ? 31 : old.light;
    cell->building = old.building | light << 10;
    cell->cliff = old.cliff;
    cell->site_and_towers = old.site_and_towers;
    cell->category = old.category;
  }
  game_state.save_version = to;
}

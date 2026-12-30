#include "../original.h"

// 0042b7f0
/* Clear all tribe totals and set up each tribe in the level */

void init_tribes(void)

{
  T_tribe *tribe;
  int tribe_index;
  int i;
  int task;

  PART(rddata_chunk_data_0089798d,0,4) = 0;
  PART(rddata_chunk_data_0089798d,4,4) = 0;
  DAT_00897995 = 0;
  _DAT_008926c7 = 0;
  _DAT_008926cb = 0;
  for (tribe = game_state.tribes; tribe < game_state.tribes + 4; tribe = tribe + 1) {
    tribe->active = 0;
    tribe->defeat_timer = 0;
    tribe->people_count = 0;
    tribe->building_count = 0;
    tribe->buildings = 0;
    tribe->people = 0;
    *(uint *)&tribe->field_0x945 = 0;
    tribe->mana = 0;
    for (i = 0; i < 9; i = i + 1) {
      tribe->people_by_model[i] = 0;
      tribe->people_near_camera_by_model[i] = 0;
      for (task = 0; task < 6; task = task + 1) {
        tribe->people_by_model_and_task[i][task] = 0;
        tribe->near_camera_by_model_and_task[i][task] = 0;
      }
    }
    for (i = 0; i < 0x2d; i = i + 1) {
      tribe->people_by_state[i] = 0;
    }
    for (i = 0; i < 0x14; i = i + 1) {
      tribe->completed_buildings_by_model[i] = 0;
      tribe->buildings_by_model[i] = 0;
    }
    for (i = 0; i < 5; i = i + 1) {
      tribe->vehicles_by_model[i] = 0;
    }
  }
  for (tribe_index = 0; tribe_index < (int)(uint)game_state.tribe_count; tribe_index = tribe_index + 1) {
    init_tribe((char)tribe_index);
    clear_staged_orders((int)(game_state.tribes + tribe_index));
  }
  return;
}

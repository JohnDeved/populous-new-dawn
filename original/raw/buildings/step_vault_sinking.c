#include "../original.h"

// 00407060
/* Vault state 5: close the door, wait, sink into the ground and disappear. */

void step_vault_sinking(T_building *building)

{
  sbyte sVar1;
  short sVar2;

  sVar1 = building->phase_timer;
  if (building->sprite == 0x9b) {
    if (sVar1 == 0) {
      if ((building->counter & 0x1f) == 0) {
        play_sound(building,0x9f,0);
      }
      sVar2 = building->height + -6;
      building->height = sVar2;
      if (sVar2 < -799) {
        count_guard_posts();
        if ((building->flags3 & 0x40) == 0) {
          release_building(building);
          if (building->attacker != 0xff) {
            add_tribe_statistic(building->attacker,4,1);
          }
        }
        remove_object((T_object *)building);
        return;
      }
    }
    else {
      building->phase_timer = sVar1 + -1;
      if ((char)(sVar1 + -1) < 1) {
        building->phase_timer = 0;
        building->flags3 = building->flags3 | 0x400000;
        guard_post_smoke_interval = 2;
        mark_shape_cells(building,1);
        return;
      }
    }
  }
  else {
    building->phase_timer = sVar1 + -1;
    if ((char)(sVar1 + -1) < 1) {
      building->phase_timer = 0x40;
      set_object_model(&building->sprite,
                       (byte)*(undefined2 *)&unit_type_array_building[building->model].draw_type,
                       0x9b);
    }
  }
  return;
}

#include "../original.h"

// 004c6680
/* Dead code: its trigger, tribe+0x59e, is never set */

void start_requested_defense(T_tribe *param_1)

{
  int iVar1;
  T_object *poVar2;
  int iVar3;

  if (param_1->requested_defense_cell != -1) {
    iVar1 = is_cell_defended(param_1,param_1->requested_defense_cell);
    if (iVar1 == 0) {
      iVar1 = find_free_task(param_1);
      if (iVar1 != -1) {
        poVar2 = tribe_get_shaman(game_state.tribes);
        if (poVar2 == (T_object *)0x0) {
          param_1->requested_defense_cell = -1;
          return;
        }
        iVar3 = can_start_task(param_1,8,0);
        if (iVar3 != 0) {
          set_task(param_1,iVar1,8,(uint)poVar2->id,param_1->requested_defense_cell,0,0);
          summarize_spell_enemies
                    (param_1,param_1->tasks + iVar1,param_1->requested_defense_cell,4,1);
          param_1->requested_defense_cell = -1;
          if (*(short *)&param_1->tasks[iVar1].field_0x22 == 0) {
            free_task(param_1->tasks + iVar1);
            return;
          }
        }
      }
    }
    else {
      param_1->requested_defense_cell = -1;
    }
  }
  return;
}

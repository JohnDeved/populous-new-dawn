#include "../original.h"

// 004a8b00
/* Per-turn visit of a Stone Head */

void step_worship_head(T_object *param_1)

{
  char cVar1;
  byte bVar2;
  int iVar3;
  uint uVar4;
  uint uVar5;
  undefined2 unaff_retaddr;

  if ((param_1->flags2 & 4) != 0) {
    param_1->flags2 = param_1->flags2 & 0xfffffffb;
    if (8 < param_1->reaction_timer) {
      param_1->reaction_timer = 0;
    }
    if (param_1->model == 9) {
      level_cell_ground(param_1);
      queue_terrain_update
                (CONCAT22(unaff_retaddr,CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8))) &
                 0xfffffefe,3,1);
    }
    iVar3 = calc_point_height(param_1->x,param_1->y);
    param_1->height = (short)iVar3;
    param_1->flags4 = param_1->flags4 & 0xfffffbff;
    if ((unit_type_array_scenery[param_1->model].flags & 0x800000) == 0) {
      cVar1 = terrain_supports_person(&param_1->x);
      if ((cVar1 == '\0') && ((param_1->flags2 & 0x100000) == 0)) {
        empty_unit_function(param_1);
        param_1->state = 2;
        init_object_state(param_1);
      }
    }
  }
  if (param_1->model == 9) {
    if ((param_1->reaction_duration != 0) &&
       (bVar2 = param_1->reaction_duration - 1, param_1->reaction_duration = bVar2, bVar2 == 0)) {
      param_1->reaction_timer = 0;
    }
    if ((param_1->draw_type == 4) && (param_1->field_0x97 != '\x01')) {
      iVar3 = is_animation_held(param_1);
      if (iVar3 == 0) {
        iVar3 = (int)param_1->morph;
        uVar5 = (uint)((ulonglong)((ushort)param_1->frame_time >> 2) %
                      (ulonglong)
                      (longlong)
                      (int)(*(ushort *)
                             (iVar3 * 0x170 + 0x87ccae +
                             *(int *)&morph0_mem[iVar3 * 4].field_0x4 * 10) + 1));
        uVar4 = (uint)(ushort)morph0_mem[iVar3 * 4 + 2].obj_index_1;
        if ((uVar5 == uVar4) || ((uVar4 < uVar5 && ((param_1->flags4 & 0x10) == 0)))) {
          play_sound(param_1,0xc1,0);
        }
      }
    }
  }
  return;
}

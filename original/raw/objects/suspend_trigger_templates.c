#include "../original.h"

// 004edf50
/* Take objects linked to triggers out of the world for good; they stay as templates for copies */

void suspend_trigger_templates(void)

{
  ushort *puVar1;
  T_person *object;
  ushort uVar2;
  int iVar3;
  T_terrain_light *ptVar4;
  ushort *puVar5;
  undefined4 local_c;
  T_object *local_8;
  int local_4;

  local_8 = first_object;
  if (first_object < unit_array_ptr_end_1) {
    do {
      if ((local_8->class == 6) && (local_8->model == 6)) {
        local_4 = 10;
        puVar5 = (ushort *)&local_8->field_0x72;
        do {
          if (*puVar5 != 0) {
            object = (T_person *)object_by_id[*puVar5];
            if ((object->flags4 & 0x20000000) != 0) {
              object->flags4 = object->flags4 & 0xdfffffff;
              if ((object->flags2 & 0x20000) != 0) {
                uVar2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
                local_c = (uint)uVar2 << 0x10;
                puVar1 = &object->cell_next;
                if (object->cell_previous == 0) {
                  (&game_state.cells[0].first_object)[((uVar2 & 0xfe) * 2 | uVar2 & 0xfe00) * 2] =
                       *puVar1;
                }
                else {
                  object_by_id[object->cell_previous]->cell_next = *puVar1;
                }
                if (*puVar1 != 0) {
                  object_by_id[*puVar1]->cell_previous = object->cell_previous;
                }
                object->flags2 = object->flags2 & 0xfffdffff;
              }
              if ((object->flags2 & 0x4000000) != 0) {
                iVar3 = 0;
                ptVar4 = game_state.lights;
                do {
                  if ((ptVar4->enabled & ptVar4->object_id == object->id) != 0) {
                    clear_terrain_light(ptVar4);
                    break;
                  }
                  iVar3 = iVar3 + 1;
                  ptVar4 = ptVar4 + 1;
                } while (iVar3 < 0x32);
              }
              if ((object->flags2 & 0x100000) == 0) {
                object->state = 0;
                switch(object->class) {
                case 1:
                  init_person_state(object);
                  break;
                case 2:
                  init_building_state((T_building *)object);
                  break;
                case 3:
                  init_creature_state((T_object *)object);
                  break;
                case 4:
                  init_vehicle_state((T_vehicle *)object);
                  break;
                case 5:
                  init_scenery_state((T_scenery *)object);
                  break;
                case 6:
                  init_general_state((T_object *)object);
                  break;
                case 7:
                  init_effect_state(object);
                  break;
                case 8:
                  init_shot_state(object);
                  break;
                case 9:
                  init_building_plan_state((T_building_plan *)object);
                  break;
                case 10:
                  init_internal_object_state((T_object *)object);
                  break;
                case 0xb:
                  init_spell_state(object);
                }
              }
              if (object->class == 2) {
                release_building((T_building *)object);
              }
              local_c = CONCAT31(((B3 *)((uint8_t *)&(local_c) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe;
              local_c = CONCAT22(PART(local_c,2,2),CONCAT11((char)(object->y >> 8),(undefined1)local_c))
                        & 0xfffffeff;
              refresh_scenery_flags(local_c);
            }
          }
          puVar5 = puVar5 + 1;
          local_4 = local_4 + -1;
        } while (local_4 != 0);
      }
      local_8 = local_8 + 1;
    } while (local_8 < unit_array_ptr_end_1);
  }
  return;
}

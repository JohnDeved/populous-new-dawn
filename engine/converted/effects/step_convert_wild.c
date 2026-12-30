#include "../original.h"

// 00512350
/* Convert Wild: every 8th visit convert the nearest wild person; stop when none is found in time */

void step_convert_wild(T_object *param_1)

{
  int iVar1;
  int iVar2;
  undefined2 uVar3;
  T_person *object;
  undefined2 uVar4;
  uint uVar5;
  char cVar6;
  int iVar7;
  uint uVar8;
  T_object *poVar9;
  int iVar10;
  int iVar11;
  undefined2 local_26;
  char local_24;
  char cStack_23;
  ushort local_22;
  T_person *local_20;
  int local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if (*(short *)&param_1->field_0x6c != 0) {
    *(short *)&param_1->field_0x6c = *(short *)&param_1->field_0x6c + -1;
  }
  if (((int)game_state.tribes[param_1->tribe].people_count < 200) && ((param_1->counter & 7) == 0))
  {
    iVar10 = 2;
    if (game_state.tribes[param_1->tribe].player_type == 1) {
      iVar10 = 3;
    }
    local_22 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8)) & 0xfefe;
    iVar11 = 0xfffffff;
    local_24 = (char)local_22;
    cStack_23 = (char)(local_22 >> 8);
    local_20 = (T_person *)0x0;
    cStack_23 = cStack_23 + (char)iVar10 * -2;
    iVar1 = iVar10 * 2 + 1;
    for (iVar2 = iVar1; local_26 = CONCAT11(cStack_23,local_24 + (char)iVar10 * -2), local_c = iVar1
        , iVar2 != 0; iVar2 = iVar2 + -1) {
      for (; local_c != 0; local_c = local_c + -1) {
        for (object = (T_person *)
                      object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((local_26 & 0xfe) * 2 | local_26 & 0xfe00) * 2]];
            object != (T_person *)0x0; object = (T_person *)object_by_id[object->cell_next]) {
          if ((object->class == 1) && (object->model == 1)) {
            cVar6 = standing_collision(&object->x,'\0');
            if (cVar6 == '\x04') {
              if (object->state != 8) {
                if ((object->flags2 & 0x100000) == 0) {
                  object->previous_state = object->state;
                  empty_unit_function(object);
                  object->state = 8;
                  init_object_state((T_object *)object);
                }
                object->substate = 3;
                object->flags2 = object->flags2 | 0x40000000;
              }
              if (object->substate != 3) {
                object->substate = 3;
                object->flags2 = object->flags2 | 0x40000000;
              }
            }
            else {
              iVar7 = calc_squared_distance_toroidal((T_position *)&param_1->x,(T_position *)&object->x)
              ;
              if (iVar7 < iVar11) {
                iVar11 = iVar7;
                local_20 = object;
              }
            }
          }
        }
        local_26 = CONCAT11(PART(local_26,1,1),(char)local_26 + '\x02');
      }
      cStack_23 = PART(local_26,1,1) + '\x02';
    }
    if (local_20 != (T_person *)0x0) {
      if ((game_state.tribes[param_1->tribe].flags2 & 0x40) == 0) {
        *(undefined2 *)&param_1->field_0x6c = 0x12;
        convert_wild_person(local_20,param_1->tribe,(short *)&local_20->x);
      }
      else {
        *(undefined2 *)&param_1->field_0x6c = 0;
      }
    }
  }
  if (*(short *)&param_1->field_0x6c != 0) {
    iVar10 = 4;
    do {
      frame_8.local_8.height = param_1->height;
      uVar3 = param_1->x;
      uVar4 = param_1->y;
      frame_8.local_8.y = (uVar4 & 0xfe00) + 0x100;
      frame_8.local_8.x = (uVar3 & 0xfe00) + 0x100;
      uVar8 = game_state.random * 0x24a1 + 0x24df;
      uVar5 = uVar8 >> 0xd;
      game_state.random = uVar5 | uVar8 * 0x80000;
      move_by_angle(&frame_8.local_8,(ushort)uVar5 & 0x7ff,0x500);
      poVar9 = create_object(7,0x3c,param_1->tribe,&frame_8.local_8);
      if (poVar9 != (T_object *)0x0) {
        poVar9->height = poVar9->height + -0x18;
        uVar8 = game_state.random * 0x24a1 + 0x24df;
        uVar5 = uVar8 >> 0xd;
        game_state.random = uVar5 | uVar8 * 0x80000;
        *(ushort *)&poVar9->field_0x6c = ((ushort)uVar5 & 3) + 4;
      }
      iVar10 = iVar10 + -1;
    } while (iVar10 != 0);
    return;
  }
  remove_object(param_1);
  return;
}

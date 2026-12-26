#include "../original.h"

// 004514f0
/* Nearest own boat or balloon carrying a wanted person, first those whose driver has no order */

T_object * nearest_crewed_vehicle(int param_1,int param_2,uint param_3,ushort *param_4,char param_5)

{
  T_object *poVar1;
  bool bVar2;
  T_object *poVar3;
  int iVar4;
  ushort *puVar5;
  T_object *poVar6;
  int local_18;
  T_object *local_14;
  struct __attribute__((packed)) { T_position local_c; short local_6; int local_4; } frame_c;

  poVar6 = (T_object *)(param_1 * 0xc65 + 0x89d1c8);
  local_18 = 0;
  local_14 = (T_object *)0x0;
  frame_c.local_c.height = (*param_4 & 0xfe00) + 0x100;
  frame_c.local_6 = (param_4[1] & 0xfe00) + 0x100;
  do {
    if (local_14 != (T_object *)0x0) {
      return local_14;
    }
    frame_c.local_4 = 0xfffffff;
    poVar3 = boats;
    if ((unit_type_array_vehicle[param_2].flags & 1) != 0) {
      poVar3 = balloons;
    }
    for (; poVar3 != (T_object *)0x0; poVar3 = poVar3->next_in_list) {
      if ((poVar3->tribe == param_1) && (poVar3->field_0x9e != '\0')) {
        bVar2 = false;
        if ((poVar3->model == 7) || ((game_state.tribes[param_1].flags & 0x80) == 0)) {
LAB_00451602:
          bVar2 = true;
        }
        else {
          frame_c.local_c.x = (*param_4 & 0xfe00) + 0x100;
          frame_c.local_c.y = (param_4[1] & 0xfe00) + 0x100;
          iVar4 = calc_squared_distance_toroidal((T_position *)&poVar3->x,&frame_c.local_c);
          if (iVar4 < 0x2400000) goto LAB_00451602;
        }
        if (bVar2) {
          bVar2 = true;
          if (local_18 == 0) {
            poVar6 = (T_object *)0x0;
            if (((*(ushort *)&poVar3->field_0x7a != 0) &&
                (poVar1 = object_by_id[*(ushort *)&poVar3->field_0x7a], (poVar1->flags2 & 1) == 0))
               && (poVar1->class != 0)) {
              poVar6 = poVar1;
            }
            if ((poVar6 != (T_object *)0x0) && (poVar6->field_0xa7 != '\0')) {
              bVar2 = false;
            }
          }
          if (bVar2) {
            iVar4 = 0;
            bVar2 = false;
            if (0 < unit_type_array_vehicle[poVar3->model].seats) {
              puVar5 = (ushort *)&poVar3->field_0x7a;
              do {
                if (bVar2) goto LAB_004516d2;
                poVar6 = (T_object *)0x0;
                if (((*puVar5 != 0) && (poVar1 = object_by_id[*puVar5], (poVar1->flags2 & 1) == 0))
                   && (poVar1->class != 0)) {
                  poVar6 = poVar1;
                }
                if (((poVar6 != (T_object *)0x0) && ((poVar6->model == param_3 || (param_3 == 0)))) &&
                   ((param_5 != '\0' ||
                    (((poVar6->flags4 & 0x80) == 0 && ((poVar6->field_0x7a & 0x80) == 0)))))) {
                  bVar2 = true;
                }
                puVar5 = puVar5 + 1;
                iVar4 = iVar4 + 1;
              } while (iVar4 < unit_type_array_vehicle[poVar3->model].seats);
            }
            if (bVar2) {
LAB_004516d2:
              iVar4 = calc_distance_toroidal(&frame_c.local_c.height,(short *)&poVar6->x);
              if (iVar4 < frame_c.local_4) {
                local_14 = poVar3;
                frame_c.local_4 = iVar4;
              }
            }
          }
        }
      }
    }
    local_18 = local_18 + 1;
    if (1 < local_18) {
      return local_14;
    }
  } while( true );
}

#include "../original.h"

// 004ba7a0
/* Remove plans without a building under a new footprint: own ones only, or with the last argument
   those of any tribe on the whole shape; stop their builders */

void cancel_plans_in_way(undefined4 param_1,char param_2,char param_3,undefined4 param_4,
                        char param_5)

{
  T_object *poVar1;
  ushort uVar2;
  int iVar3;
  int *piVar4;
  T_object *poVar5;
  ushort *puVar6;
  undefined4 local_32c;
  undefined4 local_328;
  int local_324;
  int local_320;
  undefined2 local_31c [398];

  iVar3 = (int)objs0_mem[unit_type_array_building[param_2].first_model].shapes[param_3];
  local_328 = param_1;
  PART(local_32c,0,1) = (char)param_1;
  PART(local_32c,1,1) = (char)((uint)param_1 >> 8);
  PART(local_32c,0,2) =
       CONCAT11(PART(local_32c,1,1) - shapes[iVar3].origin_y,(char)local_32c - shapes[iVar3].origin_x);
  if (param_5 == '\0') {
    footprint_cells(iVar3,(undefined2)local_32c,&local_320,&local_324);
  }
  else {
    shape_cells();
  }
  local_32c = 0;
  if (0 < local_324) {
    piVar4 = &local_320;
    do {
      if ((*(byte *)(*piVar4 + 1) & 4) != 0) {
        poVar5 = (T_object *)0x0;
        uVar2 = *(ushort *)(*piVar4 + 8) & 0x3ff;
        if (((uVar2 != 0) && (poVar1 = object_by_id[uVar2], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          poVar5 = poVar1;
        }
        if (((poVar5 != (T_object *)0x0) && ((poVar5->tribe == (sbyte)param_4 || (param_5 != '\0'))))
           && (*(short *)&poVar5->field_0x92 == 0)) {
          puVar6 = (ushort *)&poVar5->field_0x6a;
          iVar3 = 0x14;
          do {
            poVar5 = (T_object *)0x0;
            if (((*puVar6 != 0) && (poVar1 = object_by_id[*puVar6], (poVar1->flags2 & 1) == 0)) &&
               (poVar1->class != 0)) {
              poVar5 = poVar1;
            }
            if ((poVar5 != (T_object *)0x0) && ((poVar5->flags2 & 0x100000) == 0)) {
              poVar5->field_0x7d = poVar5->state;
              empty_unit_function(poVar5);
              poVar5->state = 0x23;
              init_object_state(poVar5);
            }
            puVar6 = puVar6 + 1;
            iVar3 = iVar3 + -1;
          } while (iVar3 != 0);
          local_328 = CONCAT22(PART(local_328,2,2),(short)piVar4[1]);
          apply_plan_to_ground(local_328,0,0,param_4,3);
        }
      }
      piVar4 = piVar4 + 2;
      local_32c = local_32c + 1;
    } while (local_32c < local_324);
  }
  return;
}

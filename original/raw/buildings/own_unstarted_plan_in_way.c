#include "../original.h"

// 004ba6b0
/* Test for an own plan without a building under a new footprint */

byte own_unstarted_plan_in_way(undefined2 param_1,char param_2,char param_3,sbyte param_4)

{
  T_object *poVar1;
  int iVar2;
  char cVar3;
  T_object *poVar4;
  ushort uVar5;
  int *piVar6;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; int local_320[200]; } frame_324;

  cVar3 = '\0';
  iVar2 = (int)objs0_mem[unit_type_array_building[param_2].first_model].shapes[param_3];
  local_326 = (char)param_1;
  cStack_325 = (char)((ushort)param_1 >> 8);
  footprint_cells(iVar2,CONCAT22(frame_324.uStack_324,
                                 CONCAT11(cStack_325 - shapes[iVar2].origin_y,
                                          local_326 - shapes[iVar2].origin_x)),frame_324.local_320,&frame_324.uStack_324
                 );
  iVar2 = 0;
  if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
    piVar6 = frame_324.local_320;
    do {
      if (cVar3 != '\0') break;
      if ((*(byte *)(*piVar6 + 1) & 4) != 0) {
        poVar4 = (T_object *)0x0;
        uVar5 = *(ushort *)(*piVar6 + 8) & 0x3ff;
        if (((uVar5 != 0) && (poVar1 = object_by_id[uVar5], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          poVar4 = poVar1;
        }
        if (((poVar4 != (T_object *)0x0) && (poVar4->tribe == param_4)) &&
           (*(short *)&poVar4->field_0x92 == 0)) {
          cVar3 = '\x01';
        }
      }
      piVar6 = piVar6 + 2;
      iVar2 = iVar2 + 1;
    } while (iVar2 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
  }
  return CONCAT31((int3)((uint)iVar2 >> 8),cVar3);
}

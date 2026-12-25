#include "../original.h"

// 004e0270
/* WARNING: Removing unreachable block (ram,0x004e0542) */
/* WARNING: Removing unreachable block (ram,0x004e054c) */
/* Shaman, every 8 turns: one resting neighbour turns to her. Also used by state 42 with limit 200
    */

uint32_t call_resting_people(T_object *param_1,int param_2)

{
  char cVar1;
  char cVar2;
  sbyte sVar3;
  byte bVar4;
  T_object *object;
  char cVar5;
  char cVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  uint uVar11;
  uint uVar12;
  int iVar13;
  undefined4 local_50;
  int *local_4c;
  int local_48;
  ushort local_44;
  int local_40;
  ushort local_3c;
  int local_38;
  ushort local_34;
  int local_30;
  ushort local_2c;
  int local_28;
  ushort local_24;
  int local_20;
  ushort local_1c;
  int local_18;
  ushort local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  if (((param_1->counter & 7) == 0) && (param_1->model == 7)) {
    PART(local_48,0,2) = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8)) & 0xfefe;
    PART(local_50,0,1) = (char)(ushort)local_48;
    cVar6 = (char)local_50;
    cVar5 = (char)((ushort)local_48 >> 8);
    cVar1 = cVar5 + '\x02';
    PART(local_50,0,2) = CONCAT11(cVar1,(char)local_50 + -2);
    uVar10 = (ushort)local_50;
    local_44 = (ushort)local_50;
    local_3c = CONCAT11(cVar1,cVar6);
    cVar2 = cVar6 + '\x02';
    local_34 = CONCAT11(cVar1,cVar2);
    PART(local_50,0,2) = CONCAT11(cVar5,cVar2);
    uVar7 = (ushort)local_50;
    local_2c = (ushort)local_50;
    cVar1 = cVar5 + -2;
    PART(local_50,0,2) = CONCAT11(cVar1,cVar2);
    uVar8 = (ushort)local_50;
    local_24 = (ushort)local_50;
    local_1c = CONCAT11(cVar1,cVar6);
    local_14 = CONCAT11(cVar1,cVar6 + -2);
    PART(local_50,0,2) = CONCAT11(cVar5,cVar6 + -2);
    uVar9 = (ushort)local_50;
    local_c = (ushort)local_50;
    local_4 = (ushort)local_48;
    local_50 = (uint)(ushort)local_48;
    local_40 = ((local_3c & 0xfe) * 2 | local_3c & 0xfe00) * 4 + 0x8a03e4;
    local_38 = ((local_34 & 0xfe) * 2 | local_34 & 0xfe00) * 4 + 0x8a03e4;
    local_30 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
    local_28 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
    local_20 = ((local_1c & 0xfe) * 2 | local_1c & 0xfe00) * 4 + 0x8a03e4;
    local_18 = ((local_14 & 0xfe) * 2 | local_14 & 0xfe00) * 4 + 0x8a03e4;
    local_10 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
    iVar13 = 0;
    sVar3 = param_1->tribe;
    local_8 = (((ushort)local_48 & 0xfe) * 2 | local_50 & 0xfe00) * 4 + 0x8a03e4;
    local_4c = &local_48;
    local_48 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
    do {
      if (param_2 <= iVar13) {
        return;
      }
      for (object = object_by_id[*(short *)(*local_4c + 6)]; object != (T_object *)0x0;
          object = object_by_id[object->cell_next]) {
        if ((((object->class == 1) && (object->tribe == sVar3)) && (object != param_1)) &&
           ((object->state == 0x13 &&
            (((bVar4 = object->substate, bVar4 == 5 || (bVar4 == 7)) || (bVar4 == 8)))))) {
          object->substate = 9;
          object->flags2 = object->flags2 | 0x40000000;
          uVar12 = (uint)(ushort)(param_1->x - object->x);
          uVar11 = (uint)(ushort)(param_1->y - object->y);
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          if (0x7fff < uVar11) {
            uVar11 = uVar11 - 0x10000;
          }
          iVar13 = iVar13 + 1;
          uVar10 = calc_angle(uVar12,-uVar11);
          release_route(object);
          uVar12 = object->flags2;
          object->flags2 = uVar12 | 0x80;
          object->flags2 = uVar12 | 0x1080;
          object->turn_x = uVar10 & 0x7ff;
          if (param_2 <= iVar13) break;
        }
      }
      local_4c = local_4c + 2;
    } while (local_4c < &stack0x00000000);
  }
  return;
}

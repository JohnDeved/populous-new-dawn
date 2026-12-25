#include "../original.h"

// 004a8ce0
/* Move a point on the cell in front of a door 200 units toward that building. */

void shift_point_to_door(ushort *point)

{
  T_building *building;
  ushort uVar1;
  uint uVar2;
  undefined4 uVar3;
  undefined4 uVar4;
  int iVar5;
  ushort local_8;
  undefined2 local_6;
  undefined4 local_4;

  iVar5 = 0;
  local_8 = CONCAT11((char)(point[1] >> 8),(char)(*point >> 8)) & 0xfefe;
  uVar3 = local_4;
  uVar4 = local_4;
  do {
    local_6 = local_8;
    uVar1 = local_6;
    PART(local_6,0,1) = (char)local_8;
    PART(local_6,1,1) = (char)(local_8 >> 8);
    switch(iVar5) {
    case 0:
      uVar3 = 0;
      uVar4 = 200;
      local_6 = CONCAT11(PART(local_6,1,1) + '\x02',(char)local_6);
      uVar1 = local_6;
      break;
    case 1:
      PART(local_6,0,1) = (char)local_6 + '\x02';
      uVar3 = 200;
      goto LAB_004a8d58;
    case 2:
      uVar3 = 0;
      uVar4 = 0xffffff38;
      local_6 = CONCAT11(PART(local_6,1,1) + -2,(char)local_6);
      uVar1 = local_6;
      break;
    case 3:
      PART(local_6,0,1) = (char)local_6 + -2;
      uVar3 = 0xffffff38;
LAB_004a8d58:
      uVar4 = 0;
      uVar1 = local_6;
    }
    local_6 = uVar1;
    uVar2 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
    if (((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 6) != 0) &&
       (building = (T_building *)object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff],
       building != (T_building *)0x0)) {
      if (building->class == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,(short *)&local_4);
      }
      if ((((*point ^ (ushort)local_4) & 0xfe00) == 0) &&
         (((point[1] ^ PART(local_4,2,2)) & 0xfe00) == 0)) {
        *point = *point + (short)uVar3;
        point[1] = point[1] + (short)uVar4;
        return;
      }
    }
    iVar5 = iVar5 + 1;
    if (3 < iVar5) {
      return;
    }
  } while( true );
}

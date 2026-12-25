#include "../original.h"

// 004db5e0
/* WARNING: Removing unreachable block (ram,0x004db87d) */
/* WARNING: Removing unreachable block (ram,0x004db887) */
/* Everybody of another tribe in the 9 cells around the target goes into panic state 26, not Shamans
   and Angels */

int angel_scare_neighbours(T_object *object,T_object *object2)

{
  char cVar1;
  char cVar2;
  T_object *object_00;
  ulonglong uVar3;
  char cVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  char cVar11;
  ushort uVar12;
  uint uVar13;
  uint uVar14;
  undefined2 local_58;
  ushort local_56;
  int *local_54;
  int local_4c;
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

  local_56 = CONCAT11((char)(object2->y >> 8),(char)(object2->x >> 8)) & 0xfefe;
  PART(local_58,0,1) = (char)local_56;
  cVar4 = (char)local_58;
  PART(local_58,1,1) = (char)(local_56 >> 8);
  cVar11 = PART(local_58,1,1);
  PART(local_58,1,1) = PART(local_58,1,1) + '\x02';
  local_58 = CONCAT11(PART(local_58,1,1),(char)local_58 + -2);
  uVar12 = local_58;
  local_44 = local_58;
  local_58 = CONCAT11(PART(local_58,1,1),cVar4);
  uVar5 = local_58;
  local_3c = local_58;
  cVar1 = cVar4 + '\x02';
  local_58 = CONCAT11(PART(local_58,1,1),cVar1);
  uVar6 = local_58;
  local_34 = local_58;
  local_58 = CONCAT11(cVar11,cVar1);
  uVar7 = local_58;
  local_2c = local_58;
  cVar2 = cVar11 + -2;
  local_58 = CONCAT11(cVar2,cVar1);
  uVar8 = local_58;
  local_24 = local_58;
  local_58 = CONCAT11(cVar2,cVar4);
  uVar9 = local_58;
  local_1c = local_58;
  local_58 = CONCAT11(cVar2,cVar4 + -2);
  uVar10 = local_58;
  local_14 = local_58;
  local_58 = CONCAT11(cVar11,cVar4 + -2);
  local_c = local_58;
  local_4 = local_56;
  local_48 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
  local_40 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
  local_38 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
  local_30 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
  local_28 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
  local_20 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
  local_18 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
  local_10 = ((local_58 & 0xfe) * 2 | local_58 & 0xfe00) * 4 + 0x8a03e4;
  local_4c = 0;
  local_8 = ((local_56 & 0xfe) * 2 | local_56 & 0xfe00) * 4 + 0x8a03e4;
  local_54 = &local_48;
  do {
    for (object_00 = object_by_id[*(short *)(*local_54 + 6)]; object_00 != (T_object *)0x0;
        object_00 = object_by_id[object_00->cell_next]) {
      if (((object_00->class == 1) && (object->tribe != object_00->tribe)) &&
         ((person_types[object_00->model].flags & 0x100) == 0)) {
        uVar14 = (uint)(ushort)(object2->x - object->x);
        uVar13 = (uint)(ushort)(object2->y - object->y);
        if (0x7fff < uVar14) {
          uVar14 = uVar14 - 0x10000;
        }
        if (0x7fff < uVar13) {
          uVar13 = uVar13 - 0x10000;
        }
        uVar12 = calc_angle(uVar14,-uVar13);
        uVar14 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar14 >> 0xd | uVar14 * 0x80000;
        uVar3 = (ulonglong)game_state.random;
        local_4c = local_4c + 1;
        if ((object_00->flags2 & 0x100000) == 0) {
          object_00->field_0x7d = object_00->state;
          empty_unit_function(object_00);
          object_00->state = 0x1a;
          init_object_state(object_00);
        }
        release_route(object_00);
        uVar14 = object_00->flags2;
        object_00->flags2 = uVar14 | 0x80;
        object_00->flags2 = uVar14 | 0x1080;
        object_00->turn_x = (short)(uVar3 % 0x38e) + -0x1c7 + (uVar12 & 0x7ff) & 0x7ff;
      }
    }
    local_54 = local_54 + 2;
  } while (local_54 < &stack0x00000000);
  return local_4c;
}

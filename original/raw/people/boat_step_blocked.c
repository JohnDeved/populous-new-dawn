#include "../original.h"

// 00517b10
/* 0 free, 5 land, 6 another moving boat within 384 units */

char boat_step_blocked(T_object *param_1,ushort *param_2)

{
  char cVar1;
  char cVar2;
  T_object *poVar3;
  char cVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  char cVar12;
  ushort uVar13;
  int iVar14;
  undefined1 uVar15;
  undefined1 uVar16;
  int *piVar17;
  char local_4f;
  undefined2 local_4e;
  undefined8 local_4c;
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

  local_4f = '\0';
  PART(local_4c,0,2) = *param_2;
  PART(local_4c,2,2) = param_2[1];
  uVar15 = (undefined1)((ushort)local_4c >> 8);
  uVar16 = (undefined1)(PART(local_4c,2,2) >> 8);
  PART(local_4c,4,2) = CONCAT11(uVar16,uVar15) & 0xfefe;
  if ((terrain_categories
       [(&game_state.cells[0].category)[((PART(local_4c,4,2) & 0xfe) * 2 | PART(local_4c,4,2) & 0xfe00) * 4]
        & 0xf].kind & 1) == 0) {
    PART(local_4c,4,2) = CONCAT11(uVar16,uVar15) & 0xfefe;
    uVar13 = PART(local_4c,4,2);
    PART(local_4e,0,1) = (char)PART(local_4c,4,2);
    cVar4 = (char)local_4e;
    PART(local_4e,1,1) = (char)(PART(local_4c,4,2) >> 8);
    cVar12 = PART(local_4e,1,1);
    PART(local_4e,1,1) = PART(local_4e,1,1) + '\x02';
    local_4e = CONCAT11(PART(local_4e,1,1),(char)local_4e + -2);
    uVar5 = local_4e;
    local_44 = local_4e;
    local_4e = CONCAT11(PART(local_4e,1,1),cVar4);
    uVar6 = local_4e;
    local_3c = local_4e;
    cVar1 = cVar4 + '\x02';
    local_4e = CONCAT11(PART(local_4e,1,1),cVar1);
    uVar7 = local_4e;
    local_34 = local_4e;
    local_4e = CONCAT11(cVar12,cVar1);
    uVar8 = local_4e;
    local_2c = local_4e;
    cVar2 = cVar12 + -2;
    local_4e = CONCAT11(cVar2,cVar1);
    uVar9 = local_4e;
    local_24 = local_4e;
    local_4e = CONCAT11(cVar2,cVar4);
    uVar10 = local_4e;
    local_1c = local_4e;
    local_4e = CONCAT11(cVar2,cVar4 + -2);
    uVar11 = local_4e;
    local_14 = local_4e;
    local_4e = CONCAT11(cVar12,cVar4 + -2);
    local_c = local_4e;
    local_4 = PART(local_4c,4,2);
    PART(local_4c,4,4) = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
    local_40 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
    local_38 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
    local_30 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
    local_28 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
    local_20 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
    local_18 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
    local_10 = ((local_4e & 0xfe) * 2 | local_4e & 0xfe00) * 4 + 0x8a03e4;
    piVar17 = (int *)((int)&local_4c + 4);
    local_8 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
    do {
      if (local_4f != '\0') {
        return local_4f;
      }
      for (poVar3 = object_by_id[*(short *)(*piVar17 + 6)]; poVar3 != (T_object *)0x0;
          poVar3 = object_by_id[poVar3->cell_next]) {
        if ((((poVar3->class == 4) && (param_1 != poVar3)) && (poVar3->field_0x9f == '\0')) &&
           (((1 < poVar3->speed && ((unit_type_array_vehicle[poVar3->model].flags & 1) == 0)) &&
            (iVar14 = calc_squared_distance_toroidal((T_position *)&local_4c,(T_position *)&poVar3->x),
            iVar14 < 0x24001)))) {
          local_4f = '\x06';
          break;
        }
      }
      piVar17 = piVar17 + 2;
    } while (piVar17 < &stack0x00000000);
  }
  else {
    local_4f = '\x05';
  }
  return local_4f;
}

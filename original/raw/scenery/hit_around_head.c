#include "../original.h"

// 004a9030
/* A Head damages buildings in 3 x 3 cells and, on arrival, removes plans and burns trees */

void hit_around_head(T_object *object,char param_2)

{
  char cVar1;
  char cVar2;
  byte bVar3;
  int iVar4;
  T_building *pbVar5;
  T_object *object_00;
  char cVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  ushort uVar12;
  char cVar13;
  ushort uVar14;
  ushort uVar15;
  T_building *building;
  int *piVar16;
  undefined2 local_4a;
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

  PART(local_48,0,2) = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  uVar14 = (ushort)local_48;
  PART(local_4a,0,1) = (char)(ushort)local_48;
  cVar6 = (char)local_4a;
  PART(local_4a,1,1) = (char)((ushort)local_48 >> 8);
  cVar13 = PART(local_4a,1,1);
  PART(local_4a,1,1) = PART(local_4a,1,1) + '\x02';
  local_4a = CONCAT11(PART(local_4a,1,1),(char)local_4a + -2);
  uVar15 = local_4a;
  local_44 = local_4a;
  local_4a = CONCAT11(PART(local_4a,1,1),cVar6);
  uVar7 = local_4a;
  local_3c = local_4a;
  cVar1 = cVar6 + '\x02';
  local_4a = CONCAT11(PART(local_4a,1,1),cVar1);
  uVar8 = local_4a;
  local_34 = local_4a;
  local_4a = CONCAT11(cVar13,cVar1);
  uVar9 = local_4a;
  local_2c = local_4a;
  cVar2 = cVar13 + -2;
  local_4a = CONCAT11(cVar2,cVar1);
  uVar10 = local_4a;
  local_24 = local_4a;
  local_4a = CONCAT11(cVar2,cVar6);
  uVar11 = local_4a;
  local_1c = local_4a;
  local_4a = CONCAT11(cVar2,cVar6 + -2);
  uVar12 = local_4a;
  local_14 = local_4a;
  local_4a = CONCAT11(cVar13,cVar6 + -2);
  local_c = local_4a;
  local_4 = (ushort)local_48;
  local_48 = ((uVar15 & 0xfe) * 2 | uVar15 & 0xfe00) * 4 + 0x8a03e4;
  local_40 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
  local_38 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
  local_30 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
  local_28 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
  local_20 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
  local_18 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
  piVar16 = &local_48;
  local_10 = ((local_4a & 0xfe) * 2 | local_4a & 0xfe00) * 4 + 0x8a03e4;
  local_8 = ((uVar14 & 0xfe) * 2 | uVar14 & 0xfe00) * 4 + 0x8a03e4;
  do {
    iVar4 = *piVar16;
    uVar15 = *(ushort *)(iVar4 + 8) & 0x3ff;
    if (uVar15 == 0) {
LAB_004a92d4:
      if (param_2 == '\0') {
        for (object_00 = object_by_id[*(short *)(iVar4 + 6)]; object_00 != (T_object *)0x0;
            object_00 = object_by_id[object_00->cell_next]) {
          if ((((object_00->class == 5) && (bVar3 = object_00->model, bVar3 != 0xb)) &&
              ((object_00->field_0x90 & 4) == 0)) &&
             (((unit_type_array_scenery[bVar3].flags & 0x20) != 0 && (object_00->class == 5)))) {
            if (bVar3 == 10) {
              *(undefined2 *)&object_00->field_0x7c = 0;
              object_00->field_0x90 = object_00->field_0x90 | 4;
            }
            else if ((object_00->flags2 & 0x100000) == 0) {
              empty_unit_function(object_00);
              object_00->state = 5;
              init_object_state(object_00);
            }
          }
        }
      }
    }
    else {
      pbVar5 = (T_building *)object_by_id[uVar15];
      building = (T_building *)0x0;
      if (((pbVar5->flags2 & 1) == 0) && (pbVar5->class != 0)) {
        building = pbVar5;
      }
      if (building == (T_building *)0x0) goto LAB_004a92d4;
      if ((*(byte *)(iVar4 + 1) & 2) != 0) {
        uVar15 = unit_type_array_building[building->model].damage_per_log;
        if (param_2 != '\0') {
          uVar15 = (ushort)((int)(uint)uVar15 >> 2);
        }
        damage_building(building,uVar15,-1);
        goto LAB_004a92d4;
      }
      if (param_2 == '\0') {
        remove_building_plan(building);
        goto LAB_004a92d4;
      }
    }
    piVar16 = piVar16 + 2;
    if (&stack0x00000000 <= piVar16) {
      return;
    }
  } while( true );
}

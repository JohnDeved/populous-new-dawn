#include "../original.h"

// 004bbf30
/* WARNING: Removing unreachable block (ram,0x004bc115) */
/* WARNING: Removing unreachable block (ram,0x004bc11f) */
/* Fly a Firewarrior shot after its target; on arrival the damaging one hits */

byte step_firewarrior_shot(T_object *object)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  sbyte sVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar9;
  T_object *poVar7;
  T_building *pbVar8;
  undefined2 uVar10;
  byte bVar11;
  ushort uVar12;
  ushort uVar13;
  byte bVar14;
  uint3 uVar15;
  uint3 uVar16;
  byte bVar17;
  byte bVar18;
  ushort uVar19;
  ushort uVar20;
  int iVar21;
  uint uVar22;
  undefined1 *extraout_EAX;
  T_object *poVar23;
  uint uVar24;
  uint uVar25;
  int *piVar26;
  uint uVar27;
  T_building *object_00;
  undefined4 local_68;
  T_position local_64;
  T_position local_5c;
  int local_54;
  ushort local_50;
  ushort local_4e;
  int local_4c;
  int local_48;
  ushort local_44;
  int local_40;
  ushort local_3c;
  int local_38;
  undefined2 local_34;
  int local_30;
  ushort local_2c;
  int local_28;
  ushort local_24;
  int local_20;
  ushort local_1c;
  int local_18;
  undefined2 local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  uVar5 = object->x;
  uVar9 = object->y;
  poVar23 = (T_object *)0x0;
  local_64.height = object->height;
  local_4c = 0;
  sVar4 = object->tribe;
  local_54 = (int)object->speed;
  if (((*(ushort *)&object->field_0x88 != 0) &&
      (poVar7 = object_by_id[*(ushort *)&object->field_0x88], (poVar7->flags2 & 1) == 0)) &&
     (poVar7->class != 0)) {
    poVar23 = poVar7;
  }
  if (poVar23 == (T_object *)0x0) {
    *(undefined2 *)&object->field_0x88 = 0;
  }
  object_00 = (T_building *)0x0;
  if (((*(ushort *)&object->field_0x8a != 0) &&
      (pbVar8 = (T_building *)object_by_id[*(ushort *)&object->field_0x8a], (pbVar8->flags2 & 1) == 0)
      ) && (pbVar8->class != 0)) {
    object_00 = pbVar8;
  }
  local_64.x = uVar5;
  local_64.y = uVar9;
  if (object_00 == (T_building *)0x0) {
    *(undefined2 *)&object->field_0x8a = 0;
    iVar21 = calc_point_height(*(ushort *)&object->field_0x76,*(ushort *)&object->draw_stage);
    if (*(short *)&object->field_0x7a < (short)iVar21) {
      *(short *)&object->field_0x7a = (short)iVar21;
    }
  }
  else {
    local_4c = 0;
    if (object_00->class == 2) {
      building_inside_point(object_00,(short *)&local_50);
      *(ushort *)&object->field_0x76 = local_50;
      *(ushort *)&object->draw_stage = local_4e;
      *(undefined2 *)&object->field_0x7a = 0;
      iVar21 = calc_point_height(local_50,local_4e);
      *(short *)&object->field_0x7a = (short)iVar21;
    }
    else {
      *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object_00->x;
      *(short *)&object->field_0x7a = object_00->height;
    }
    *(short *)&object->field_0x7a = *(short *)&object->field_0x7a + object_00->support_height + 0x10
    ;
  }
  PART(local_5c,0,4) = *(undefined4 *)&object->field_0x76;
  local_5c.height = *(short *)&object->field_0x7a;
  uVar24 = (int)(short)local_5c.x - (int)(short)local_64.x >> 0x1f;
  if ((((int)(((int)(short)local_5c.x - (int)(short)local_64.x ^ uVar24) - uVar24) < 0x408) &&
      (uVar24 = (int)local_5c.height - (int)local_64.height >> 0x1f,
      (int)(((int)local_5c.height - (int)local_64.height ^ uVar24) - uVar24) < 0x408)) &&
     ((uVar24 = (int)(short)local_5c.y - (int)(short)local_64.y >> 0x1f,
      (int)(((int)(short)local_5c.y - (int)(short)local_64.y ^ uVar24) - uVar24) < 0x408 &&
      (iVar21 = calc_distance_3d(&local_5c,&local_64), iVar21 < local_54)))) {
    local_4c = 1;
    local_54 = (int)(iVar21 * 0xf + (iVar21 * 0xf >> 0x1f & 0xfU)) >> 4;
  }
  create_object(7,3,object->tribe,(T_position *)&object->x);
  uVar24 = (uint)(ushort)(local_5c.x - local_64.x);
  local_48 = ((int)local_5c.height - (int)local_64.height) * 2;
  uVar25 = (uint)(ushort)(local_5c.y - local_64.y);
  if (0x7fff < uVar24) {
    uVar24 = uVar24 - 0x10000;
  }
  if (0x7fff < uVar25) {
    uVar25 = uVar25 - 0x10000;
  }
  uVar27 = uVar24;
  if ((int)uVar24 < 0) {
    uVar27 = -uVar24;
  }
  uVar22 = uVar25;
  if ((int)uVar25 < 0) {
    uVar22 = -uVar25;
  }
  if ((int)uVar27 <= (int)uVar22) {
    uVar27 = uVar22;
  }
  uVar19 = calc_angle(uVar24,-uVar25);
  uVar20 = calc_angle(uVar27,-local_48);
  move_by_heading_and_pitch(&local_64,uVar19 & 0x7ff,uVar20 & 0x7ff,local_54);
  iVar21 = calc_point_height(local_64.x,local_64.y);
  if (local_64.height < (short)iVar21) {
    local_64.height = (short)iVar21;
  }
  move_object(object,&local_64);
  bVar17 = (byte)(object->x >> 8);
  bVar18 = (byte)(object->y >> 8);
  PART(local_68,0,1) = bVar17 & 0xfe;
  bVar11 = (byte)local_68;
  PART(local_68,1,1) = bVar18 & 0xfe;
  bVar14 = PART(local_68,1,1);
  bVar1 = PART(local_68,1,1) + 2;
  PART(local_68,0,2) = CONCAT11(bVar1,(byte)local_68 - 2);
  uVar19 = (ushort)local_68;
  local_44 = (ushort)local_68;
  ((B3 *)((uint8_t *)&(local_68) + 1))->v = (uint3)bVar1;
  uVar15 = ((B3 *)((uint8_t *)&(local_68) + 1))->v;
  PART(local_68,0,2) = CONCAT11(bVar1,bVar17) & 0xfffe;
  local_3c = (ushort)local_68;
  bVar2 = bVar11 + 2;
  local_34 = CONCAT11(bVar1,bVar2);
  PART(local_68,0,2) = CONCAT11(bVar18,bVar2) & 0xfeff;
  uVar20 = (ushort)local_68;
  local_2c = (ushort)local_68;
  bVar1 = bVar14 - 2;
  PART(local_68,0,2) = CONCAT11(bVar1,bVar2);
  uVar12 = (ushort)local_68;
  local_24 = (ushort)local_68;
  ((B3 *)((uint8_t *)&(local_68) + 1))->v = (uint3)bVar1;
  uVar16 = ((B3 *)((uint8_t *)&(local_68) + 1))->v;
  PART(local_68,0,2) = CONCAT11(bVar1,bVar17) & 0xfffe;
  local_1c = (ushort)local_68;
  bVar3 = bVar11 - 2;
  local_14 = CONCAT11(bVar1,bVar3);
  PART(local_68,0,2) = CONCAT11(bVar18,bVar3) & 0xfeff;
  uVar13 = (ushort)local_68;
  local_c = (ushort)local_68;
  PART(local_68,0,2) = CONCAT11(bVar18,bVar17) & 0xfefe;
  local_4 = (ushort)local_68;
  local_48 = ((uVar19 & 0xfe) * 2 | uVar19 & 0xfe00) * 4 + 0x8a03e4;
  local_40 = ((uint)bVar11 * 2 | (uint)uVar15 << 8) * 4 + 0x8a03e4;
  local_38 = ((uint)bVar2 * 2 | (uint)uVar15 << 8) * 4 + 0x8a03e4;
  local_30 = ((uVar20 & 0xfe) * 2 | uVar20 & 0xfe00) * 4 + 0x8a03e4;
  local_28 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
  local_20 = ((uint)bVar11 * 2 | (uint)uVar16 << 8) * 4 + 0x8a03e4;
  local_18 = ((uint)bVar3 * 2 | (uint)uVar16 << 8) * 4 + 0x8a03e4;
  local_10 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
  local_8 = ((uint)bVar11 * 2 | (uint)bVar14 << 8) * 4 + 0x8a03e4;
  piVar26 = &local_48;
  do {
    for (poVar23 = object_by_id[*(short *)(*piVar26 + 6)]; poVar23 != (T_object *)0x0;
        poVar23 = object_by_id[poVar23->cell_next]) {
      if (((((poVar23->class == 1) && (poVar23->tribe == sVar4)) && (poVar23->state != 0x29)) &&
          (((person_types[poVar23->model].flags & 0x80) != 0 && ((poVar23->flags4 & 0x400) == 0))))
         && (((poVar23->flags2 & 0x80000) == 0 && (poVar23->speed == 0)))) {
        poVar23->flags4 = poVar23->flags4 | 0x400000;
      }
    }
    piVar26 = piVar26 + 2;
  } while (piVar26 < &stack0x00000000);
  if (local_4c != 0) {
    iVar21 = 0;
    if (object->field_0x7c == '\x01') {
      if (object_00 != (T_building *)0x0) {
        uVar6 = object_00->x;
        uVar10 = object_00->y;
        local_64.height = object_00->height + object_00->support_height + 0x10;
        local_64.x = uVar6;
        local_64.y = uVar10;
        move_object(object,&local_64);
      }
      iVar21 = play_sound(object,0xb2,0);
      apply_firewarrior_hit(object);
    }
    else if (object->field_0x7c == '\x02') {
      iVar21 = play_sound(object,0xb2,0);
    }
    if (iVar21 != 0) {
      *(undefined2 *)(iVar21 + 0xc) = 0;
    }
    remove_object(object);
    register0x00000010 = (BADSPACEBASE *)extraout_EAX;
  }
  return (byte)register0x00000010;
}

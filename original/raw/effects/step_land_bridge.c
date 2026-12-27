#include "../original.h"

// 0050ee00
/* Land Bridge: work out direction and slope first, then move the ground every turn */

void step_land_bridge(T_object *object)

{
  int iVar1;
  undefined4 uVar2;
  int iVar3;
  short sVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  sbyte across_x;
  ushort local_4;

  sVar4 = *(short *)&object->field_0x6c + 1;
  *(short *)&object->field_0x6c = sVar4;
  if (sVar4 == 1) {
    PART(uVar2,0,2) = object->x;
    PART(uVar2,2,2) = object->y;
    *(undefined4 *)&object->field_0x72 = uVar2;
    *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object->turn_to_x;
    local_4 = CONCAT11((char)(object->y >> 8),(char)((ushort)(undefined2)uVar2 >> 8)) & 0xfefe;
    *(ushort *)&object->field_0x8a = local_4;
    local_4 = CONCAT11((char)(object->turn_to_y >> 8),(char)(object->turn_to_x >> 8)) & 0xfefe;
    *(ushort *)&object->field_0x8c = local_4;
    uVar5 = (uint)(byte)object->field_0x8c - (uint)(byte)object->field_0x8a;
    if (0x80 < (int)uVar5) {
      uVar5 = uVar5 - 0x100;
    }
    if ((int)uVar5 < -0x80) {
      uVar5 = uVar5 + 0x100;
    }
    uVar6 = (uint)(byte)object->field_0x8d - (uint)(byte)object->field_0x8b;
    if (0x80 < (int)uVar6) {
      uVar6 = uVar6 - 0x100;
    }
    if ((int)uVar6 < -0x80) {
      uVar6 = uVar6 + 0x100;
    }
    if ((int)((uVar6 ^ (int)uVar6 >> 0x1f) - ((int)uVar6 >> 0x1f)) <
        (int)((uVar5 ^ (int)uVar5 >> 0x1f) - ((int)uVar5 >> 0x1f))) {
      *(undefined4 *)&object->field_0x86 = 0;
      iVar7 = (int)*(short *)&object->draw_stage - (int)*(short *)&object->field_0x74;
      uVar6 = uVar5;
    }
    else {
      *(undefined4 *)&object->field_0x86 = 1;
      iVar7 = (int)*(short *)&object->field_0x76 - (int)*(short *)&object->field_0x72;
    }
    if (0x8000 < iVar7) {
      iVar7 = iVar7 + -0x10000;
    }
    if (iVar7 < -0x8000) {
      iVar7 = iVar7 + 0x10000;
    }
    uVar5 = (int)uVar6 >> 0x1f;
    if (uVar6 != 0) {
      iVar7 = iVar7 / (int)(((int)uVar6 >> 1 ^ uVar5) - uVar5);
    }
    iVar1 = ((int)uVar6 >> 1 ^ uVar5) - uVar5;
    if ((int)uVar6 < 1) {
      uVar2 = 0xfffffffe;
      if (-1 < (int)uVar6) {
        uVar2 = 0;
      }
    }
    else {
      uVar2 = 2;
    }
    *(undefined4 *)&object->field_0x7a = uVar2;
    *(int *)&object->field_0x82 = iVar7;
    iVar7 = calc_point_height(*(ushort *)&object->field_0x76,*(ushort *)&object->draw_stage);
    iVar3 = calc_point_height(*(ushort *)&object->field_0x72,*(ushort *)&object->field_0x74);
    iVar7 = (int)(short)iVar7 - (int)(short)iVar3;
    *(int *)&object->field_0x7e = iVar7;
    if (iVar1 != 0) {
      *(int *)&object->field_0x7e = iVar7 / iVar1;
    }
    object->field_0x8e = 1;
    return;
  }
  if (*(int *)&object->field_0x86 == 0) {
    iVar7 = 2;
    across_x = 0;
  }
  else {
    iVar7 = 0;
    across_x = 2;
  }
  shape_land_bridge(object,*(ushort *)&object->field_0x8a,*(ushort *)&object->field_0x8c,across_x,
                    iVar7);
  if (*(short *)&object->field_0x6c - land_bridge_turns == -1) {
    remove_object(object);
  }
  return;
}

#include "../original.h"

// 00443d30
/* WARNING: Removing unreachable block (ram,0x00443fb1) */
/* WARNING: Removing unreachable block (ram,0x00443e02) */
/* WARNING: Removing unreachable block (ram,0x00443e0c) */
/* WARNING: Removing unreachable block (ram,0x00443fbb) */
/* Start, move or end a selection box of at most 10240 units per side */

void step_box_drag(T_tribe *param_1,byte *param_2)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  ushort uVar4;
  ushort uVar5;
  uint uVar6;
  int iVar7;
  uint uVar8;
  short length;
  uint uVar9;
  short length_00;
  uint uVar10;
  uint local_20;

  bVar1 = param_1->index;
  bVar2 = *param_2;
  if (bVar2 == 0x6a) {
    param_1->field_0x8b1 = 0;
    bVar1 = param_2[7];
    bVar2 = param_2[8];
    bVar3 = param_2[9];
    param_1->field_0x8b3 = param_2[6];
    param_1->field_0x8b4 = bVar1;
    param_1->field_0x8b5 = bVar2;
    param_1->field_0x8b6 = bVar3;
    bVar1 = param_2[7];
    bVar2 = param_2[8];
    bVar3 = param_2[9];
    param_1->field_0x8b7 = param_2[6];
    param_1->field_0x8b8 = bVar1;
    param_1->field_0x8b9 = bVar2;
    param_1->field_0x8ba = bVar3;
    bVar1 = param_2[7];
    bVar2 = param_2[8];
    bVar3 = param_2[9];
    param_1->field_0x8bb = param_2[6];
    param_1->field_0x8bc = bVar1;
    param_1->field_0x8bd = bVar2;
    param_1->field_0x8be = bVar3;
    if (*(int *)(param_2 + 2) != 0) {
      param_1->field_0x8b1 = 1;
    }
    set_pointer_tool(9,param_1);
    return;
  }
  if (bVar2 < 0x6b) {
    return;
  }
  if (0x6c < bVar2) {
    return;
  }
  iVar7 = *(int *)(param_2 + 6);
  *(int *)&param_1->field_0x8b7 = iVar7;
  if (iVar7 == -1) {
    *(undefined4 *)&param_1->field_0x8b7 = *(undefined4 *)&param_1->field_0x8bb;
    goto LAB_00443f55;
  }
  uVar5 = game_state.tribes[player_tribe].camera_angle;
  uVar9 = (uint)(ushort)(*(short *)&param_1->field_0x8b7 - *(short *)&param_1->field_0x8b3);
  uVar6 = (uint)(ushort)(*(short *)&param_1->field_0x8b9 - *(short *)&param_1->field_0x8b5);
  if (0x7fff < uVar9) {
    uVar9 = uVar9 - 0x10000;
  }
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  uVar4 = calc_angle(uVar9,-uVar6);
  iVar7 = calc_distance_toroidal((short *)&param_1->field_0x8b3,(short *)&param_1->field_0x8b7);
  uVar9 = ((uVar4 & 0x7ff) - (int)(short)uVar5) - 0x200 & 0x7ff;
  uVar6 = (uint)((longlong)iVar7 * (longlong)*(int *)(cosine_table + uVar9 * 4)) >> 0x10 |
          (int)((ulonglong)((longlong)iVar7 * (longlong)*(int *)(cosine_table + uVar9 * 4)) >> 0x20) <<
          0x10;
  uVar8 = (uint)((longlong)iVar7 * (longlong)*(int *)(sine_table + uVar9 * 4)) >> 0x10 |
          (int)((ulonglong)((longlong)iVar7 * (longlong)*(int *)(sine_table + uVar9 * 4)) >> 0x20) <<
          0x10;
  uVar9 = uVar6;
  if ((int)uVar6 < 0) {
    uVar9 = -uVar6;
  }
  uVar10 = uVar8;
  if ((int)uVar8 < 0) {
    uVar10 = -uVar8;
  }
  if ((int)uVar9 < 0x2801) {
    if ((int)uVar10 < 0x2801) goto LAB_00443f55;
    if (0x2800 < (int)uVar9) goto LAB_00443ee6;
  }
  else {
LAB_00443ee6:
    uVar9 = 0x2800;
  }
  length = (short)uVar9;
  if (0x2800 < (int)uVar10) {
    uVar10 = 0x2800;
  }
  length_00 = (short)uVar10;
  if ((int)uVar6 < 1) {
    length = -length;
  }
  if ((int)uVar8 < 1) {
    length_00 = -length_00;
  }
  *(undefined4 *)&param_1->field_0x8b7 = *(undefined4 *)&param_1->field_0x8b3;
  move_by_angle((T_position *)&param_1->field_0x8b7,uVar5 + 0x200 & 0x7ff,length);
  move_by_angle((T_position *)&param_1->field_0x8b7,uVar5 + 0x400 & 0x7ff,length_00);
LAB_00443f55:
  *(undefined4 *)&param_1->field_0x8bb = *(undefined4 *)&param_1->field_0x8b7;
  if (*param_2 == 0x6c) {
    if (*(int *)(param_2 + 2) != 0) {
      param_1->field_0x8b1 = param_1->field_0x8b1 | 1;
    }
    bVar2 = param_1->field_0x8b1;
    uVar9 = (uint)(ushort)(*(short *)&param_1->field_0x8b7 - *(short *)&param_1->field_0x8b3);
    uVar6 = (uint)(ushort)(*(short *)&param_1->field_0x8b9 - *(short *)&param_1->field_0x8b5);
    if (0x7fff < uVar9) {
      uVar9 = uVar9 - 0x10000;
    }
    if (0x7fff < uVar6) {
      uVar6 = uVar6 - 0x10000;
    }
    iVar7 = calc_distance_toroidal((short *)&param_1->field_0x8b3,(short *)&param_1->field_0x8b7);
    uVar5 = calc_angle(uVar9,-uVar6);
    uVar9 = local_20 ^
            ((int)((short)game_state.tribes[player_tribe].camera_angle / 2) ^ local_20) & 0x3ff;
    set_tribe_command(bVar1,(-(ushort)((bVar2 & 1) == 0) & 0xfff4) + 0x79,
                      *(uint *)&param_1->field_0x8b3,
                      (uVar9 ^ ((uVar5 & 0x7ff) / 2 << 10 ^ uVar9) & 0xffc00) & 0xfffff ^
                      ((int)(iVar7 + (iVar7 >> 0x1f & 7U)) >> 3) << 0x14);
  }
  return;
}

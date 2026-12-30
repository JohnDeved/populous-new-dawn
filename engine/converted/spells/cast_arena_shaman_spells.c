#include "../original.h"

// 00478610
/* Every 32 to 63 turns one Shaman casts at the Shaman of the smallest tribe */

void cast_arena_shaman_spells(int param_1)

{
  char cVar1;
  short sVar2;
  uint uVar3;
  uint uVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  int local_2c;
  int local_28;
  struct __attribute__((packed)) { int local_20[4]; int aiStack_10[4]; } frame_20;

  local_2c = -1;
  local_28 = -1;
  sVar2 = *(short *)(param_1 + 0x76) + -1;
  *(short *)(param_1 + 0x76) = sVar2;
  if (sVar2 < 1) {
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    uVar4 = uVar3 >> 0xd;
    game_state.random = uVar4 | uVar3 * 0x80000;
    iVar6 = 0;
    iVar8 = 0x89d1c8;
    iVar7 = 0;
    *(ushort *)(param_1 + 0x76) = ((ushort)uVar4 & 0x1f) + 0x20;
    if (game_state.tribe_count != 0) {
      iVar5 = 0;
      do {
        cVar1 = is_tribe_out(iVar6);
        iVar9 = iVar5;
        if ((cVar1 == '\0') && (*(int *)(iVar8 + 0x89d) != 0)) {
          *(int *)((int)frame_20.local_20 + iVar5) = *(int *)(iVar8 + 0x89d);
          iVar9 = iVar5 + 4;
          iVar7 = iVar7 + 1;
          *(undefined4 *)((int)frame_20.aiStack_10 + iVar5) = *(undefined4 *)(iVar8 + 0x91d);
        }
        iVar6 = iVar6 + 1;
        iVar8 = iVar8 + 0xc65;
        iVar5 = iVar9;
      } while (iVar6 < (int)(uint)game_state.tribe_count);
    }
    if (1 < iVar7) {
      if (0 < iVar7) {
        iVar8 = 0;
        iVar6 = iVar7;
        do {
          iVar5 = *(int *)((int)frame_20.local_20 + iVar8);
          if (*(int *)((int)frame_20.aiStack_10 + iVar8) < 2) {
            *(undefined1 *)(iVar5 + 0xa5) = 0;
          }
          else {
            *(undefined1 *)(iVar5 + 0xa5) = 100;
          }
          iVar5 = *(int *)((int)frame_20.local_20 + iVar8);
          if (*(char *)(iVar5 + 0xa5) == '\0') {
            if ((*(byte *)(iVar5 + 0x15) & 0x80) != 0) {
              *(undefined2 *)(iVar5 + 0x6e) = 1;
            }
            if (*(char *)(iVar5 + 0xa5) != '\0') goto LAB_0047872e;
            uVar4 = *(uint *)(iVar5 + 0x14);
            *(uint *)(iVar5 + 0x14) = uVar4 & 0xfffdffff;
            uVar4 = uVar4 & 0xfffd7fff;
          }
          else {
LAB_0047872e:
            uVar4 = *(uint *)(iVar5 + 0x14);
            *(uint *)(iVar5 + 0x14) = uVar4 | 0x20000;
            uVar4 = uVar4 | 0x28000;
          }
          iVar8 = iVar8 + 4;
          *(uint *)(iVar5 + 0x14) = uVar4;
          iVar6 = iVar6 + -1;
        } while (iVar6 != 0);
      }
      iVar8 = 0;
      iVar6 = 2000;
      if (0 < iVar7) {
        do {
          if (frame_20.aiStack_10[iVar8] < iVar6) {
            iVar6 = frame_20.aiStack_10[iVar8];
            local_2c = iVar8;
          }
          iVar8 = iVar8 + 1;
        } while (iVar8 < iVar7);
      }
      iVar5 = 0;
      iVar8 = (int)*(char *)(param_1 + 0x89);
      iVar6 = local_28;
      if (0 < iVar7) {
        do {
          iVar8 = iVar8 + 1;
          if (iVar7 <= iVar8) {
            iVar8 = 0;
          }
          iVar6 = iVar8;
        } while ((iVar8 == local_2c) && (iVar5 = iVar5 + 1, iVar6 = local_28, iVar5 < iVar7));
      }
      local_28 = iVar6;
      if ((-1 < local_28) && (-1 < local_2c)) {
        iVar6 = frame_20.local_20[local_2c];
        uVar4 = *(uint *)(iVar6 + 0x14);
        *(undefined4 *)creation_args_top = 0;
        *(uint *)&creation_args_top->field_0x4 = (uint)*(ushort *)(iVar6 + 0x24);
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        create_object(0xb,((uVar4 & 0x20000) == 0) + 2,*(byte *)(frame_20.local_20[local_28] + 0x2f),
                      (T_position *)(iVar6 + 0x3d));
      }
    }
  }
  return;
}

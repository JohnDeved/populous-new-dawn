#include "../original.h"

// 00478990
/* Replace all tribes by random armies; only when command 0x70 asks for it */

void create_test_armies(T_object *object)

{
  char cVar1;
  uint uVar2;
  uint uVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  byte tribe_index;
  int local_18;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar7 = 0x89d1c8;
  iVar8 = 0;
  if (game_state.tribe_count != 0) {
    do {
      cVar1 = is_tribe_out(iVar8);
      if (cVar1 == '\0') {
        for (iVar9 = *(int *)(iVar7 + 0x881); iVar9 != 0; iVar9 = *(int *)(iVar9 + 8)) {
          if (*(char *)(iVar9 + 0x2b) != '\a') {
            delete_object(iVar9);
          }
        }
      }
      iVar8 = iVar8 + 1;
      iVar7 = iVar7 + 0xc65;
    } while (iVar8 < (int)(uint)game_state.tribe_count);
  }
  local_18 = 0x89d1c8;
  iVar7 = 0;
  if (game_state.tribe_count != 0) {
    do {
      cVar1 = is_tribe_out(iVar7);
      if (cVar1 == '\0') {
        PART(frame_8.local_8,0,4) = *(undefined4 *)(local_18 + 0x911);
        frame_8.local_8.height = *(short *)(local_18 + 0x915);
        uVar2 = game_state.random * 0x24a1 + 0x24df;
        uVar2 = uVar2 >> 0xd | uVar2 * 0x80000;
        uVar3 = uVar2 * 0x24a1 + 0x24df;
        uVar3 = uVar3 >> 0xd | uVar3 * 0x80000;
        iVar5 = uVar3 % 10 + 10;
        uVar3 = uVar3 * 0x24a1 + 0x24df;
        uVar3 = uVar3 >> 0xd | uVar3 * 0x80000;
        iVar6 = uVar3 % 10 + 10;
        uVar3 = uVar3 * 0x24a1 + 0x24df;
        uVar3 = uVar3 >> 0xd | uVar3 * 0x80000;
        iVar8 = uVar3 % 10 + 10;
        uVar3 = uVar3 * 0x24a1 + 0x24df;
        game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
        iVar9 = game_state.random % 0x14 + 0x14;
        tribe_index = (byte)iVar7;
        for (iVar4 = uVar2 % 0x28 + 0x28; iVar4 != 0; iVar4 = iVar4 + -1) {
          create_object(1,2,tribe_index,&frame_8.local_8);
        }
        for (; iVar5 != 0; iVar5 = iVar5 + -1) {
          create_object(1,3,tribe_index,&frame_8.local_8);
        }
        for (; iVar6 != 0; iVar6 = iVar6 + -1) {
          create_object(1,5,tribe_index,&frame_8.local_8);
        }
        for (; iVar8 != 0; iVar8 = iVar8 + -1) {
          create_object(1,4,tribe_index,&frame_8.local_8);
        }
        for (; iVar9 != 0; iVar9 = iVar9 + -1) {
          create_object(1,6,tribe_index,&frame_8.local_8);
        }
      }
      iVar7 = iVar7 + 1;
      local_18 = local_18 + 0xc65;
    } while (iVar7 < (int)(uint)game_state.tribe_count);
  }
  recount_tribes();
  return;
}

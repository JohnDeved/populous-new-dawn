#include "../original.h"

// 005022d0
/* Random walkable cell anywhere on the map */

void random_walkable_place(ushort *param_1)

{
  uint uVar1;
  byte bVar2;
  char cVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  byte bVar7;
  bool bVar8;
  byte local_1a;
  char local_19;
  char local_18;
  byte local_17;
  char local_16;
  byte bStack_15;
  undefined2 local_14;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  bVar8 = false;
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar4 >> 0xd;
  local_17 = 0;
  uVar5 = (uVar1 | uVar4 * 0x80000) * 0x24a1 + 0x24df;
  uVar4 = uVar5 >> 0xd;
  game_state.random = uVar4 | uVar5 * 0x80000;
  local_1a = (byte)uVar4 & 3;
  do {
    if (bVar8) goto LAB_00502431;
    if (3 < local_1a) {
      local_1a = 0;
    }
    switch(local_1a) {
    case 0:
      local_18 = '\0';
      local_19 = '\x02';
      break;
    case 1:
      local_18 = '\x02';
      local_19 = '\x02';
      break;
    case 2:
      local_18 = '\x02';
      local_19 = '\0';
      break;
    case 3:
      local_18 = '\x02';
      local_19 = -2;
    }
    bVar7 = 0;
    local_14 = (ushort)uVar1;
    do {
      if (bVar8) break;
      local_16 = (char)local_14;
      bStack_15 = (byte)(local_14 >> 8);
      bVar2 = bStack_15;
      local_8 = ((local_14 & 0xfe) + 1) * 0x100;
      bStack_15 = bStack_15 & 0xfe;
      uStack_6 = (bStack_15 + 1) * 0x100;
      iVar6 = calc_point_height(local_8,uStack_6);
      local_4 = (undefined2)iVar6;
      cVar3 = standing_collision(&local_8,'\0');
      bVar8 = cVar3 == '\0';
      bVar7 = bVar7 + 1;
      local_14 = CONCAT11(bVar2 + local_19,local_16 + local_18);
    } while (bVar7 < 0x80);
    local_17 = local_17 + 1;
    local_1a = local_1a + 1;
  } while (local_17 < 4);
  if (bVar8) {
LAB_00502431:
    *param_1 = local_8;
    param_1[1] = uStack_6;
  }
  return;
}

#include "../original.h"

// 00438730
/* Write an order's command, target and flags; move coast and building targets where required */

uint32_t fill_order(short order_index,byte command,uint *target,byte flags)

{
  byte *pbVar1;
  int iVar2;
  T_order *poVar3;
  ushort uVar4;
  uint uVar5;
  undefined1 uVar6;
  int iVar7;
  uint uVar8;
  undefined1 uVar9;
  ushort local_10;
  ushort local_e;
  struct __attribute__((packed)) { ushort local_8; ushort local_6; int local_4; } frame_8;

  iVar7 = (int)order_index;
  poVar3 = game_state.orders + iVar7;
  frame_8.local_4 = 0;
  if ((poVar3->command != command) ||
     (PART(uVar8,0,2) = game_state.orders[iVar7].a, PART(uVar8,2,2) = game_state.orders[iVar7].b,
     uVar8 != *target)) {
    poVar3->command = command;
    pbVar1 = &game_state.orders[iVar7].flags;
    *pbVar1 = *pbVar1 | flags;
    uVar8 = *target;
    game_state.orders[iVar7].a = (short)uVar8;
    game_state.orders[iVar7].b = (short)(uVar8 >> 0x10);
    uVar5 = order_types[poVar3->command].flags;
    if ((uVar5 & 1) == 0) {
      if ((uVar5 & 4) == 0) {
        if ((uVar5 & 0x800) != 0) {
          local_10 = game_state.orders[iVar7].a;
        }
      }
      else {
        local_10 = game_state.orders[iVar7].b;
      }
    }
    else {
      local_10 = CONCAT11((char)(game_state.orders[iVar7].b >> 8),(char)(uVar8 >> 8)) & 0xfefe;
    }
    uVar4 = local_10;
    uVar8 = (local_10 & 0xfe) * 2 | local_10 & 0xfe00;
    iVar2 = uVar8 * 4;
    if (((uVar5 & 0x10000) == 0) &&
       ((terrain_categories[(&game_state.cells[0].category)[iVar2] & 0xf].kind & 0x3c) != 0)) {
      frame_8.local_4 = 1;
      local_10 = local_10 & 0xfefe;
      frame_8.local_8 = ((uVar4 & 0xfe) + 1) * 0x100;
      frame_8.local_6 = ((local_10 >> 8) + 1) * 0x100;
      move_point_inland(&frame_8.local_8,0x200);
      local_e = frame_8.local_6;
      local_10 = frame_8.local_8;
    }
    if (((uVar5 & 0x20000) != 0) &&
       ((*(byte *)((int)&game_state.cells[0].flags + iVar2 + 1) & 2) != 0)) {
      frame_8.local_4 = 1;
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar8 * 2] & 0x3ff],
                 (short *)&frame_8.local_8);
      local_e = frame_8.local_6;
      local_10 = frame_8.local_8;
    }
    if (frame_8.local_4 != 0) {
      if ((uVar5 & 1) == 0) {
        uVar6 = (undefined1)(local_10 >> 8);
        uVar9 = (undefined1)(local_e >> 8);
        if ((uVar5 & 4) == 0) {
          if ((uVar5 & 0x800) != 0) {
            local_10 = CONCAT11(uVar9,uVar6) & 0xfefe;
            game_state.orders[iVar7].a = local_10;
          }
        }
        else {
          local_10 = CONCAT11(uVar9,uVar6) & 0xfefe;
          game_state.orders[iVar7].b = local_10;
        }
      }
      else {
        game_state.orders[iVar7].a = local_10;
        game_state.orders[iVar7].b = local_e;
      }
    }
    if (((uVar5 & 0x80000) != 0) &&
       (uVar4 = game_state.orders[iVar7].a, (object_by_id[uVar4]->field_0x9d & 0x80) != 0)) {
      poVar3->command = 10;
      game_state.orders[iVar7].a = uVar4;
    }
  }
  return;
}

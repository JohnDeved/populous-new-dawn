#include "../original.h"

// 00502460
/* Start speed and spin of a flying building face */

uint init_building_debris(T_building *building)

{
  byte *pbVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;

  if ((building->flags2 & 0x100000) == 0) {
    empty_unit_function(building);
    building->state = 7;
    init_object_state((T_object *)building);
  }
  insert_object_in_cell((T_object *)building,&building->x);
  set_object_model(&building->sprite,0x19,0x18);
  pbVar1 = (byte *)((int)&building->render_flags + 1);
  *pbVar1 = *pbVar1 | 0x80;
  building->flags2 = building->flags2 | 0x80;
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  building->turn_y = 0x200;
  building->turn_x = (ushort)uVar3 & 0x7ff;
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  building->flooded_corners = ((ushort)uVar3 & 0xff) + 0x40;
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  *(undefined1 *)&building->smoke = 3;
  *(undefined1 *)((int)&building->smoke + 1) = 5;
  building->annex = 0xffff;
  uVar2 = ((ushort)uVar3 & 0x7f) + 0x80;
  building->push_height = uVar2;
  building->training_cost = uVar2;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
  building->stored_mana = (short)((ulonglong)game_state.random % 0xaa) + 0x16;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
  building->training_timer = (short)((ulonglong)game_state.random % 0xaa) + 0x16;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
  uVar3 = game_state.random / 0xaa;
  building->building_flags = (short)((ulonglong)game_state.random % 0xaa) + 0x16;
  return uVar3;
}

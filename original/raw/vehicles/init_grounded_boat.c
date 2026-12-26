#include "../original.h"

// 00464710
/* State 8: throw out the crew, 160 to 287 turns to live */

void init_grounded_boat(T_building *building)

{
  char cVar1;
  int iVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_12;
  struct __attribute__((packed)) { undefined4 local_10[3]; ushort local_4[2]; } frame_10;

  building->flooded_corners = 0;
  find_vehicle_exit((T_object *)building,frame_10.local_4);
  cVar1 = (char)building->damage;
  while (cVar1 != '\0') {
    iVar2 = launch_vehicle_person(building,0,frame_10.local_4);
    if (iVar2 != 0) {
      frame_10.local_10[0] = *(undefined4 *)(iVar2 + 0x3d);
      local_12 = CONCAT11((char)((uint)frame_10.local_10[0] >> 0x18),(char)((uint)frame_10.local_10[0] >> 8));
      uVar3 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar3 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar3 * 2] & 0x3ff],
                   (short *)frame_10.local_10);
      }
      *(undefined4 *)(iVar2 + 0x68) = frame_10.local_10[0];
      *(ushort *)(iVar2 + 0x68) = ((ushort)frame_10.local_10[0] & 0xfe00) + 0x100;
      *(ushort *)(iVar2 + 0x6a) = (*(ushort *)(iVar2 + 0x6a) & 0xfe00) + 0x100;
      *(byte *)(iVar2 + 0x82) = *(byte *)(iVar2 + 0x82) & 0xf0;
      *(undefined1 *)(iVar2 + 0x82) = 0;
      *(uint *)(iVar2 + 0xc) = *(uint *)(iVar2 + 0xc) | 0x10;
    }
    cVar1 = (char)building->damage;
  }
  PART(uVar3,0,2) = building->smoke;
  PART(uVar3,2,2) = building->annex;
  building->smoke = (short)(uVar3 | 0x10000);
  building->annex = (short)((uVar3 | 0x10000) >> 0x10);
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  building->stored_mana = ((ushort)uVar3 & 0x7f) + 0xa0;
  if (building->roll == 0) {
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar3 = uVar4 >> 0xd;
    game_state.random = uVar3 | uVar4 * 0x80000;
    building->roll = (-(ushort)((uVar3 & 1) == 0) & 0xfffe) + 1;
  }
  building->roll = building->roll & 0x7ff;
  return;
}

#include "../original.h"

// 004ebab0
/* Test whether the boat for the next leg is there */

undefined1 route_vehicle_available(T_object *param_1)

{
  byte bVar1;
  ushort uVar2;
  int iVar3;
  byte *pbVar4;
  uint uVar5;
  undefined1 uVar6;
  ushort *puVar7;
  int iVar8;

  iVar3 = (int)param_1->route;
  uVar6 = 1;
  bVar1 = game_state.routes[iVar3].flags;
  if ((bVar1 & 1) == 0) {
    if ((bVar1 & 2) != 0) {
      uVar5 = (uint)game_state.routes[iVar3].point_count;
      if (uVar5 == 0) {
        pbVar4 = &game_state.routes[iVar3].from_x;
      }
      else {
        pbVar4 = (byte *)(iVar3 * 0x6d + 0x955c31 + uVar5 * 4);
      }
      iVar3 = boarding_boat(param_1,((*(ushort *)pbVar4 & 0xfe) * 2 | *(ushort *)pbVar4 & 0xfe00) *
                                    4 + 0x8a03e4);
      if (iVar3 == 0) {
        uVar6 = 0;
      }
    }
  }
  else {
    uVar5 = (uint)game_state.routes[iVar3].point_count;
    if (uVar5 == 0) {
      if ((game_state.routes[iVar3].from_in_vehicle != 0) &&
         (PART(uVar2,0,1) = game_state.routes[iVar3].from_x,
         PART(uVar2,1,1) = game_state.routes[iVar3].from_y,
         iVar3 = boarding_boat(param_1,((uVar2 & 0xfe) * 2 | uVar2 & 0xfe00) * 4 + 0x8a03e4),
         iVar3 == 0)) {
        return 0;
      }
    }
    else {
      iVar8 = (int)(char)param_1->route_step;
      puVar7 = (ushort *)(iVar3 * 0x6d + 0x955c35 + iVar8 * 4);
      if (iVar8 < (int)uVar5) {
        while ((char)puVar7[1] == '\0') {
          iVar8 = iVar8 + 1;
          puVar7 = puVar7 + 2;
          if ((int)uVar5 <= iVar8) {
            return 1;
          }
        }
        iVar3 = boarding_boat(param_1,((*puVar7 & 0xfe) * 2 | *puVar7 & 0xfe00) * 4 + 0x8a03e4);
        if (iVar3 == 0) {
          return 0;
        }
      }
    }
  }
  return uVar6;
}

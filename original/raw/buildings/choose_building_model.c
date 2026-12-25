#include "../original.h"

// 0040b170
/* Choose the 3D object of a building by model and tribe; huts get a random look. */

void choose_building_model(T_building *building)

{
  byte bVar1;
  ushort uVar2;
  short sVar3;
  uint uVar4;
  short *psVar5;

  bVar1 = building->model;
  if ((unit_type_array_building[bVar1].flags & 0x2000) != 0) {
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
    if (game_state.random % 3 == 1) {
      sVar3 = unit_type_array_building[bVar1].socket + 0x77;
    }
    else if (game_state.random % 3 == 2) {
      sVar3 = unit_type_array_building[bVar1].socket + 0x83;
    }
    else {
      sVar3 = unit_type_array_building[bVar1].socket + 0x6b;
    }
    psVar5 = &building->finished_model;
    *psVar5 = sVar3;
    *psVar5 = *psVar5 + building->tribe * 3;
    return;
  }
  uVar2 = unit_type_array_building[bVar1].first_model;
  building->finished_model = uVar2;
  if ((unit_type_array_building[bVar1].flags & 0x4000) != 0) {
    building->finished_model = (short)building->tribe + uVar2;
  }
  return;
}

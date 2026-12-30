#include "../original.h"

// 004f55d0
/* Unassigned Preacher holding a sermon inside the base radius */

undefined4 is_preaching_in_base(T_building *building)

{
  sbyte sVar1;
  char cVar2;
  ushort uVar3;
  int iVar4;
  undefined4 uVar5;
  uint uVar6;
  undefined2 unaff_retaddr;
  undefined4 local_4;

  cVar2 = has_sermon_order((T_person *)building);
  if ((cVar2 == '\0') || (building->attacker != 0)) {
    uVar5 = 0;
  }
  else {
    sVar1 = building->tribe;
    if (game_state.tribes[sVar1].base_set == 0) {
      uVar3 = game_state.tribes[sVar1].shaman_start_cell;
    }
    else {
      uVar3 = game_state.tribes[sVar1].base_cell;
    }
    local_4 = (uint)uVar3 << 0x10;
    local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)(building->x >> 8)) & 0xfffffffe;
    uVar5 = CONCAT22(unaff_retaddr,PART(local_4,2,2));
    local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)(building->y >> 8),(undefined1)local_4)) &
              0xfffffeff;
    iVar4 = cell_distance_squared(uVar5,local_4);
    uVar6 = (uint)game_state.tribes[sVar1].base_radius;
    uVar5 = 1;
    if ((int)(uVar6 * uVar6) < iVar4) {
      return 0;
    }
  }
  return uVar5;
}
